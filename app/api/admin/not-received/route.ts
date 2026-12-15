import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getVapiConfigStatus } from "@/lib/vapi";
import { dispatchCampaignBatch } from "@/lib/campaignRunner";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const url = new URL(req.url);
    const campaignId = url.searchParams.get("campaignId") || "";
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();

    // Latest AI outbound call per customer where the customer did NOT receive the call (No Answer / Failed)
    const rows = await sql`
      SELECT
        c.id AS customer_id,
        c.name AS customer_name,
        c.phone AS phone_number,
        c.normalized_phone,
        l.id AS lead_id,
        l.lead_code,
        latest.id AS call_record_id,
        latest.campaign_id,
        oc.campaign_code,
        oc.name AS campaign_name,
        latest.call_status,
        latest.ended_reason,
        latest.created_at AS last_call_at,
        COALESCE(cc.attempt_count, 1) AS attempt_count,
        cc.last_error
      FROM customers c
      JOIN leads l ON l.customer_id = c.id
      JOIN LATERAL (
        SELECT cr.id, cr.campaign_id, cr.campaign_contact_id, cr.call_status, cr.ended_reason, cr.created_at
        FROM call_records cr
        WHERE cr.customer_id = c.id AND cr.call_type = 'ai_outbound'
        ORDER BY cr.created_at DESC
        LIMIT 1
      ) latest ON true
      LEFT JOIN outbound_campaigns oc ON oc.id = latest.campaign_id
      LEFT JOIN campaign_contacts cc ON cc.id = latest.campaign_contact_id
      WHERE latest.call_status IN ('No Answer', 'Failed')
      ORDER BY latest.created_at DESC
      LIMIT 500;
    `;

    const filtered = rows.filter((r: any) => {
      if (campaignId && String(r.campaign_id || "") !== campaignId) return false;
      if (q) {
        const hay = [
          r.customer_name,
          r.phone_number,
          r.normalized_phone,
          r.lead_code,
          r.campaign_code,
          r.call_status,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return NextResponse.json({
      notReceived: filtered,
      vapiConfig: getVapiConfigStatus(),
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/not-received");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const vapiCfg = getVapiConfigStatus();
    if (!vapiCfg.readyForOutbound) {
      return NextResponse.json(
        {
          error: `Cannot re-dial not-received numbers. Missing required environment variables: ${vapiCfg.missingVars.join(", ")}.`,
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const requestedCustomerIds: number[] = Array.isArray(body?.customerIds)
      ? body.customerIds.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];

    // Fetch target customers whose latest AI call is No Answer / Failed
    const rows = await sql`
      SELECT
        c.id AS customer_id,
        l.id AS lead_id
      FROM customers c
      JOIN leads l ON l.customer_id = c.id
      JOIN LATERAL (
        SELECT cr.call_status
        FROM call_records cr
        WHERE cr.customer_id = c.id AND cr.call_type = 'ai_outbound'
        ORDER BY cr.created_at DESC
        LIMIT 1
      ) latest ON true
      WHERE latest.call_status IN ('No Answer', 'Failed')
        ${requestedCustomerIds.length > 0 ? sql`AND c.id = ANY(${requestedCustomerIds})` : sql``};
    `;

    if (rows.length === 0) {
      return NextResponse.json(
        { error: "No unanswered/failed customer numbers found to call again." },
        { status: 400 }
      );
    }

    const concurrency = Math.min(20, Math.max(1, Number(body?.concurrency || 2)));
    const maxRetries = Math.min(5, Math.max(0, Number(body?.maxRetries ?? 1)));
    const assistantId = vapiCfg.assistantId!;
    const callerNumber = vapiCfg.callerNumber;
    const campaignName = `Not Received Callback (${new Date().toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    })})`;

    const inserted = await sql`
      INSERT INTO outbound_campaigns (
        campaign_code, name, assistant_id, caller_number, concurrency, max_retries, retry_delay_seconds,
        status, auto_assign_leads, created_by, started_at
      ) VALUES (
        ${`CMP-${Date.now()}`}, ${campaignName}, ${assistantId}, ${callerNumber}, ${concurrency}, ${maxRetries}, 30,
        'Running', true, ${admin.email}, CURRENT_TIMESTAMP
      )
      RETURNING *;
    `;
    const camp = inserted[0];
    const code = `CMP-${String(camp.id).padStart(3, "0")}`;
    await sql`UPDATE outbound_campaigns SET campaign_code = ${code} WHERE id = ${camp.id};`;

    for (const r of rows) {
      await sql`
        INSERT INTO campaign_contacts (campaign_id, customer_id, lead_id, status)
        VALUES (${camp.id}, ${r.customer_id}, ${r.lead_id}, 'Pending')
        ON CONFLICT (campaign_id, customer_id) DO NOTHING;
      `;
    }

    const dispatchSummary = await dispatchCampaignBatch(camp.id);

    return NextResponse.json({
      success: true,
      campaignCode: code,
      campaignId: camp.id,
      queuedCount: rows.length,
      dispatchSummary,
    });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/not-received");
  }
}
