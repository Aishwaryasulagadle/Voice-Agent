import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { mapExotelStatusToCallStatus } from "@/lib/exotel";

async function parseExotelParams(req: NextRequest): Promise<Record<string, string>> {
  const params: Record<string, string> = {};
  const url = new URL(req.url);
  url.searchParams.forEach((v, k) => {
    params[k] = v;
  });

  if (req.method === "POST") {
    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const json = await req.json().catch(() => ({}));
      for (const [k, v] of Object.entries(json || {})) {
        if (v !== undefined && v !== null) params[k] = String(v);
      }
    } else {
      const text = await req.text().catch(() => "");
      const form = new URLSearchParams(text);
      form.forEach((v, k) => {
        params[k] = v;
      });
    }
  }
  return params;
}

async function handleExotelWebhook(req: NextRequest) {
  try {
    const params = await parseExotelParams(req);
    const callSid = params.CallSid || params.Sid || "";
    const statusRaw = params.Status || params.CallStatus || "";
    const dateUpdated = params.DateUpdated || params.EndTime || "";

    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const eventKey = `exotel:${callSid || "none"}:${statusRaw}:${dateUpdated}`;
    const insertedEvent = await sql`
      INSERT INTO webhook_events (provider, event_key, event_type, provider_call_id, payload)
      VALUES ('exotel', ${eventKey}, ${statusRaw || "status-callback"}, ${callSid || null}, ${JSON.stringify(params)}::jsonb)
      ON CONFLICT (event_key) DO NOTHING
      RETURNING id;
    `;

    if (insertedEvent.length === 0) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const webhookEventId = insertedEvent[0].id;

    if (!callSid) {
      await sql`UPDATE webhook_events SET processed = true WHERE id = ${webhookEventId};`;
      return NextResponse.json({ received: true, note: "Missing CallSid" });
    }

    const callRows = await sql`
      SELECT * FROM call_records WHERE provider_call_id = ${callSid} LIMIT 1;
    `;
    const callRecord = callRows[0];

    if (!callRecord) {
      await sql`UPDATE webhook_events SET processed = true WHERE id = ${webhookEventId};`;
      return NextResponse.json({ received: true, note: "Call record not found" });
    }

    const mappedStatus = mapExotelStatusToCallStatus(statusRaw);
    const duration = Number(
      params.ConversationDuration || params.DialCallDuration || params.Duration || 0
    );
    const recordingUrl = params.RecordingUrl || null;
    const startTime = params.StartTime ? new Date(params.StartTime).toISOString() : null;
    const endTime = params.EndTime ? new Date(params.EndTime).toISOString() : null;
    const isTerminal =
      mappedStatus === "Completed" || mappedStatus === "Failed" || mappedStatus === "No Answer";

    await sql`
      UPDATE call_records
      SET call_status = ${mappedStatus},
          started_at = COALESCE(${startTime}::timestamptz, started_at),
          ended_at = CASE WHEN ${isTerminal} THEN COALESCE(${endTime}::timestamptz, CURRENT_TIMESTAMP) ELSE ended_at END,
          duration_seconds = GREATEST(duration_seconds, ${Number.isFinite(duration) ? duration : 0}),
          recording_url = COALESCE(${recordingUrl}, recording_url),
          raw_metadata = ${JSON.stringify(params)}::jsonb,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${callRecord.id};
    `;

    if (recordingUrl) {
      await sql`
        INSERT INTO call_recordings (
          call_record_id, lead_id, provider, provider_call_id, recording_url, duration_seconds
        ) VALUES (
          ${callRecord.id}, ${callRecord.lead_id}, 'exotel', ${callSid}, ${recordingUrl},
          ${Number.isFinite(duration) ? duration : 0}
        )
        ON CONFLICT (call_record_id, recording_url) DO UPDATE
        SET duration_seconds = GREATEST(call_recordings.duration_seconds, EXCLUDED.duration_seconds);
      `;
    }

    if (mappedStatus === "Completed") {
      await sql`
        UPDATE leads
        SET lead_status = CASE
          WHEN lead_status IN ('New Lead', 'Assigned', 'Interested') OR lead_status IS NULL THEN 'Contacted'
          ELSE lead_status
        END,
        updated_at = CURRENT_TIMESTAMP
        WHERE id = ${callRecord.lead_id};
      `;
    }

    await sql`UPDATE webhook_events SET processed = true WHERE id = ${webhookEventId};`;
    return NextResponse.json({ received: true, status: mappedStatus });
  } catch (err: any) {
    console.error("Webhook /api/webhooks/exotel error:", err);
    return NextResponse.json({ error: err?.message || "Exotel webhook error" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  return handleExotelWebhook(req);
}

export async function GET(req: NextRequest) {
  return handleExotelWebhook(req);
}
