import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { ensureCustomerAndLead, ensureSchema } from "@/lib/db";
import {
  extractDtmfSelectionFromVapiPayload,
  mapVapiStatusToCallStatus,
} from "@/lib/vapi";
import { getActiveDtmfFlow } from "@/lib/dtmfFlow";
import { autoAssignLeadIfEnabled, dispatchCampaignBatch } from "@/lib/campaignRunner";

function buildEventKey(message: any, callId: string): string {
  const type = String(message?.type || "unknown");
  if (type === "end-of-call-report") {
    return `vapi:${callId}:end-of-call-report`;
  }
  if (type === "status-update") {
    return `vapi:${callId}:status:${message?.status || ""}:${message?.endedReason || ""}:${message?.timestamp || ""}`;
  }
  if (type === "dtmf") {
    return `vapi:${callId}:dtmf:${message?.digit || message?.digits || ""}:${message?.timestamp || ""}`;
  }
  const digest = crypto
    .createHash("sha1")
    .update(JSON.stringify(message || {}))
    .digest("hex")
    .slice(0, 16);
  return `vapi:${callId}:${type}:${digest}`;
}

export async function POST(req: NextRequest) {
  try {
    const expectedSecret = process.env.VAPI_WEBHOOK_SECRET?.trim();
    if (expectedSecret) {
      const provided = req.headers.get("x-vapi-secret") || "";
      if (provided !== expectedSecret) {
        return NextResponse.json({ error: "Unauthorized webhook secret" }, { status: 401 });
      }
    }

    const body = await req.json();
    const message = body?.message || body;
    const eventType = String(message?.type || "unknown");
    const callObj = message?.call || {};
    const vapiCallId = String(callObj?.id || message?.callId || "");

    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    // Duplicate webhook protection
    const eventKey = buildEventKey(message, vapiCallId || "nocall");
    const insertedEvent = await sql`
      INSERT INTO webhook_events (provider, event_key, event_type, provider_call_id, payload)
      VALUES ('vapi', ${eventKey}, ${eventType}, ${vapiCallId || null}, ${JSON.stringify(body)}::jsonb)
      ON CONFLICT (event_key) DO NOTHING
      RETURNING id;
    `;

    if (insertedEvent.length === 0) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const webhookEventId = insertedEvent[0].id;

    try {
      // Handle Vapi tool-calls cleanly if assistant invokes any function
      if (eventType === "tool-calls") {
        const toolCalls = Array.isArray(message?.toolCalls) ? message.toolCalls : [];
        const results = toolCalls.map((tc: any) => ({
          toolCallId: tc.id,
          result: "Recorded successfully.",
        }));
        await sql`UPDATE webhook_events SET processed = true WHERE id = ${webhookEventId};`;
        return NextResponse.json({ results });
      }

      if (!vapiCallId) {
        await sql`UPDATE webhook_events SET processed = true WHERE id = ${webhookEventId};`;
        return NextResponse.json({ received: true, skipped: "Missing call ID" });
      }

      // Locate existing call_record by Vapi call ID
      let callRecords = await sql`
        SELECT cr.*, c.name AS customer_name, c.normalized_phone AS customer_phone
        FROM call_records cr
        JOIN customers c ON c.id = cr.customer_id
        WHERE cr.provider_call_id = ${vapiCallId}
        LIMIT 1;
      `;

      let callRecord = callRecords[0];

      // Fallback: if call initiated externally on same assistant, match by customer phone
      if (!callRecord && callObj?.customer?.number) {
        const { customer, lead } = await ensureCustomerAndLead({
          name: callObj.customer.name || "Vapi Caller",
          phone: callObj.customer.number,
          source: "vapi_call",
        });

        const assistantId = String(
          callObj.assistantId ||
            process.env.VAPI_ASSISTANT_ID ||
            process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ||
            ""
        );

        const created = await sql`
          INSERT INTO call_records (
            call_type, customer_id, lead_id, campaign_id,
            provider, provider_call_id, assistant_id, from_number, to_number,
            call_status, started_at
          ) VALUES (
            'ai_outbound', ${customer.id}, ${lead.id}, ${callObj?.metadata?.campaignId ? Number(callObj.metadata.campaignId) : null},
            'vapi', ${vapiCallId}, ${assistantId}, ${process.env.EXOTEL_PHONE_NUMBER || "09513886363"},
            ${customer.normalized_phone}, 'Initiating', CURRENT_TIMESTAMP
          )
          ON CONFLICT (provider_call_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
          RETURNING *;
        `;
        callRecord = {
          ...created[0],
          customer_name: customer.name,
          customer_phone: customer.normalized_phone,
        };
      }

      if (!callRecord) {
        await sql`UPDATE webhook_events SET processed = true WHERE id = ${webhookEventId};`;
        return NextResponse.json({ received: true, note: "Call record not found" });
      }

      const startTime =
        callObj?.startedAt ||
        message?.startedAt ||
        callRecord.started_at ||
        new Date().toISOString();
      const endTime = callObj?.endedAt || message?.endedAt || null;
      const durationSeconds =
        typeof message?.durationSeconds === "number"
          ? Math.round(message.durationSeconds)
          : startTime && endTime
          ? Math.max(
              0,
              Math.round((new Date(endTime).getTime() - new Date(startTime).getTime()) / 1000)
            )
          : Number(callRecord.duration_seconds || 0);

      const recordingUrl =
        message?.recordingUrl ||
        message?.artifact?.recordingUrl ||
        message?.stereoRecordingUrl ||
        callRecord.recording_url ||
        null;
      const stereoRecordingUrl =
        message?.stereoRecordingUrl || message?.artifact?.stereoRecordingUrl || null;

      // 1. Update status from status-update or end-of-call-report
      let nextStatus = callRecord.call_status;
      if (eventType === "status-update") {
        nextStatus = mapVapiStatusToCallStatus(message?.status, message?.endedReason);
      } else if (eventType === "end-of-call-report") {
        nextStatus = mapVapiStatusToCallStatus("ended", message?.endedReason || callObj?.endedReason);
      }

      const isTerminal =
        nextStatus === "Completed" || nextStatus === "Failed" || nextStatus === "No Answer";

      await sql`
        UPDATE call_records
        SET call_status = ${nextStatus},
            ended_reason = COALESCE(${message?.endedReason || callObj?.endedReason || null}, ended_reason),
            started_at = COALESCE(${callObj?.startedAt || null}::timestamptz, started_at),
            answered_at = CASE WHEN ${nextStatus} = 'Answered' AND answered_at IS NULL THEN CURRENT_TIMESTAMP ELSE answered_at END,
            ended_at = CASE WHEN ${isTerminal} THEN COALESCE(${endTime}::timestamptz, CURRENT_TIMESTAMP) ELSE ended_at END,
            duration_seconds = GREATEST(duration_seconds, ${durationSeconds}),
            recording_url = COALESCE(${recordingUrl}, recording_url),
            transcript = COALESCE(${message?.transcript || message?.artifact?.transcript || null}, transcript),
            summary = COALESCE(${message?.summary || null}, summary),
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${callRecord.id};
      `;

      // Save recording metadata if available
      if (recordingUrl) {
        await sql`
          INSERT INTO call_recordings (
            call_record_id, lead_id, provider, provider_call_id, recording_url, stereo_recording_url, duration_seconds
          ) VALUES (
            ${callRecord.id}, ${callRecord.lead_id}, 'vapi', ${vapiCallId}, ${recordingUrl}, ${stereoRecordingUrl}, ${durationSeconds}
          )
          ON CONFLICT (call_record_id, recording_url) DO UPDATE
          SET duration_seconds = GREATEST(call_recordings.duration_seconds, EXCLUDED.duration_seconds),
              stereo_recording_url = COALESCE(EXCLUDED.stereo_recording_url, call_recordings.stereo_recording_url);
        `;
      }

      // 2. Capture genuine DTMF input — NEVER inferred from speech!
      const activeFlow = await getActiveDtmfFlow();
      const dtmf = extractDtmfSelectionFromVapiPayload(message, activeFlow.options);

      if (dtmf.selectedButton !== null) {
        await sql`
          INSERT INTO call_responses (
            customer_id, lead_id, campaign_id, call_record_id, vapi_call_id, assistant_id,
            customer_name, phone_number, selected_button, interested_service, input_source,
            call_status, call_start_time, call_end_time, call_duration, recording_url
          ) VALUES (
            ${callRecord.customer_id}, ${callRecord.lead_id}, ${callRecord.campaign_id}, ${callRecord.id},
            ${vapiCallId}, ${callRecord.assistant_id || ""},
            ${callRecord.customer_name}, ${callRecord.customer_phone},
            ${dtmf.selectedButton}, ${dtmf.interestedService}, 'dtmf',
            ${nextStatus}, ${startTime}::timestamptz, ${endTime ? new Date(endTime).toISOString() : null}::timestamptz,
            ${durationSeconds}, ${recordingUrl}
          )
          ON CONFLICT (call_record_id) DO UPDATE SET
            selected_button = EXCLUDED.selected_button,
            interested_service = EXCLUDED.interested_service,
            input_source = 'dtmf',
            call_status = EXCLUDED.call_status,
            call_start_time = COALESCE(EXCLUDED.call_start_time, call_responses.call_start_time),
            call_end_time = COALESCE(EXCLUDED.call_end_time, call_responses.call_end_time),
            call_duration = GREATEST(call_responses.call_duration, EXCLUDED.call_duration),
            recording_url = COALESCE(EXCLUDED.recording_url, call_responses.recording_url);
        `;

        // Update canonical Lead ID immediately so it is ready for Sales Assignment
        await sql`
          UPDATE leads
          SET selected_button = ${dtmf.selectedButton},
              interested_service = ${dtmf.interestedService},
              lead_status = CASE
                WHEN lead_status IS NULL OR lead_status = 'New Lead' THEN 'Interested'
                ELSE lead_status
              END,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${callRecord.lead_id};
        `;

        // Trigger auto-assignment if enabled
        await autoAssignLeadIfEnabled(
          callRecord.lead_id,
          callRecord.customer_id,
          callRecord.campaign_id
        );
      } else if (eventType === "end-of-call-report") {
        // Save No Response ONLY if no button (1 or 2) was already recorded for this call
        await sql`
          INSERT INTO call_responses (
            customer_id, lead_id, campaign_id, call_record_id, vapi_call_id, assistant_id,
            customer_name, phone_number, selected_button, interested_service, input_source,
            call_status, call_start_time, call_end_time, call_duration, recording_url
          ) VALUES (
            ${callRecord.customer_id}, ${callRecord.lead_id}, ${callRecord.campaign_id}, ${callRecord.id},
            ${vapiCallId}, ${callRecord.assistant_id || ""},
            ${callRecord.customer_name}, ${callRecord.customer_phone},
            NULL, 'No Response', 'none',
            ${nextStatus}, ${startTime}::timestamptz, ${endTime ? new Date(endTime).toISOString() : null}::timestamptz,
            ${durationSeconds}, ${recordingUrl}
          )
          ON CONFLICT (call_record_id) DO UPDATE SET
            call_status = EXCLUDED.call_status,
            call_start_time = COALESCE(EXCLUDED.call_start_time, call_responses.call_start_time),
            call_end_time = COALESCE(EXCLUDED.call_end_time, call_responses.call_end_time),
            call_duration = GREATEST(call_responses.call_duration, EXCLUDED.call_duration),
            recording_url = COALESCE(EXCLUDED.recording_url, call_responses.recording_url);
        `;

        await sql`
          UPDATE leads
          SET interested_service = COALESCE(interested_service, 'No Response'),
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${callRecord.lead_id};
        `;
      }

      // 3. Update campaign_contacts & schedule retry or dispatch next batch
      if (callRecord.campaign_contact_id) {
        if (isTerminal && (nextStatus === "Failed" || nextStatus === "No Answer") && callRecord.campaign_id) {
          const campRows = await sql`
            SELECT max_retries, retry_delay_seconds FROM outbound_campaigns WHERE id = ${callRecord.campaign_id} LIMIT 1;
          `;
          const ccRows = await sql`
            SELECT attempt_count FROM campaign_contacts WHERE id = ${callRecord.campaign_contact_id} LIMIT 1;
          `;
          const maxRetries = Number(campRows[0]?.max_retries ?? 0);
          const retryDelay = Number(campRows[0]?.retry_delay_seconds ?? 60);
          const attemptCount = Number(ccRows[0]?.attempt_count ?? 1);
          const nextRetry =
            attemptCount <= maxRetries ? new Date(Date.now() + retryDelay * 1000).toISOString() : null;

          await sql`
            UPDATE campaign_contacts
            SET status = ${nextStatus},
                next_retry_at = ${nextRetry},
                last_error = ${message?.endedReason || nextStatus},
                updated_at = CURRENT_TIMESTAMP
            WHERE id = ${callRecord.campaign_contact_id};
          `;
        } else {
          await sql`
            UPDATE campaign_contacts
            SET status = ${nextStatus}, updated_at = CURRENT_TIMESTAMP
            WHERE id = ${callRecord.campaign_contact_id};
          `;
        }
      }

      if (isTerminal && callRecord.campaign_id) {
        await dispatchCampaignBatch(callRecord.campaign_id).catch((e) =>
          console.warn("Background batch dispatch warning:", e)
        );
      }

      await sql`UPDATE webhook_events SET processed = true WHERE id = ${webhookEventId};`;
      return NextResponse.json({ received: true, callStatus: nextStatus, dtmf: dtmf.selectedButton });
    } catch (procErr: any) {
      await sql`
        UPDATE webhook_events
        SET processing_error = ${procErr?.message || "Processing failed"}
        WHERE id = ${webhookEventId};
      `;
      throw procErr;
    }
  } catch (err: any) {
    console.error("POST /api/webhooks/vapi error:", err);
    return NextResponse.json({ error: err?.message || "Webhook error" }, { status: 500 });
  }
}
