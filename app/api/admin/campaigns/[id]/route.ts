import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { dispatchCampaignBatch } from "@/lib/campaignRunner";
import { getVapiConfigStatus } from "@/lib/vapi";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const campaignId = Number(context.params.id);
    if (!Number.isInteger(campaignId) || campaignId <= 0) {
      return NextResponse.json({ error: "Invalid campaign ID" }, { status: 400 });
    }

    const campRows = await sql`
      SELECT * FROM outbound_campaigns WHERE id = ${campaignId} LIMIT 1;
    `;
    if (!campRows[0]) {
      return NextResponse.json({ error: "Campaign not found" }, { status: 404 });
    }

    const contacts = await sql`
      SELECT
        cc.*,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.normalized_phone,
        l.lead_code,
        l.selected_button,
        l.interested_service,
        cr.provider_call_id AS vapi_call_id,
        cr.duration_seconds,
        cr.recording_url
      FROM campaign_contacts cc
      JOIN customers c ON c.id = cc.customer_id
      JOIN leads l ON l.id = cc.lead_id
      LEFT JOIN LATERAL (
        SELECT provider_call_id, duration_seconds, recording_url
        FROM call_records
        WHERE campaign_contact_id = cc.id
        ORDER BY created_at DESC
        LIMIT 1
      ) cr ON true
      WHERE cc.campaign_id = ${campaignId}
      ORDER BY cc.id ASC;
    `;

    return NextResponse.json({ campaign: campRows[0], contacts });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/campaigns/[id]");
  }
}

export async function POST(
  req: NextRequest,
  context: { params: { id: string } }
) {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const campaignId = Number(context.params.id);
    if (!Number.isInteger(campaignId) || campaignId <= 0) {
      return NextResponse.json({ error: "Invalid campaign ID" }, { status: 400 });
    }

    const body = await req.json();
    const action = String(body?.action || "tick");

    if (action === "pause") {
      await sql`
        UPDATE outbound_campaigns
        SET status = 'Paused'
        WHERE id = ${campaignId};
      `;
      return NextResponse.json({ success: true, status: "Paused" });
    }

    if (action === "start" || action === "resume") {
      const vapiCfg = getVapiConfigStatus();
      if (!vapiCfg.readyForOutbound) {
        return NextResponse.json(
          {
            error: `Cannot start calling. Missing env vars: ${vapiCfg.missingVars.join(", ")}`,
          },
          { status: 400 }
        );
      }

      await sql`
        UPDATE outbound_campaigns
        SET status = 'Running',
            started_at = COALESCE(started_at, CURRENT_TIMESTAMP)
        WHERE id = ${campaignId};
      `;
      const dispatchSummary = await dispatchCampaignBatch(campaignId);
      return NextResponse.json({ success: true, dispatchSummary });
    }

    if (action === "retry_failed") {
      const vapiCfg = getVapiConfigStatus();
      if (!vapiCfg.readyForOutbound) {
        return NextResponse.json(
          {
            error: `Cannot retry calls. Missing env vars: ${vapiCfg.missingVars.join(", ")}`,
          },
          { status: 400 }
        );
      }

      await sql`
        UPDATE outbound_campaigns
        SET status = 'Running', completed_at = NULL
        WHERE id = ${campaignId};
      `;
      await sql`
        UPDATE campaign_contacts
        SET status = 'Pending',
            next_retry_at = NULL,
            last_error = NULL,
            updated_at = CURRENT_TIMESTAMP
        WHERE campaign_id = ${campaignId}
          AND status IN ('Failed', 'No Answer');
      `;
      const dispatchSummary = await dispatchCampaignBatch(campaignId);
      return NextResponse.json({ success: true, dispatchSummary });
    }

    // Default: tick (advance pending / due retries for Running campaign)
    const dispatchSummary = await dispatchCampaignBatch(campaignId);
    return NextResponse.json({ success: true, dispatchSummary });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/campaigns/[id]");
  }
}
