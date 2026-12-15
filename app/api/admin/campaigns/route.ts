import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getVapiConfigStatus } from "@/lib/vapi";
import { dispatchCampaignBatch } from "@/lib/campaignRunner";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const campaigns = await sql`
      SELECT
        oc.*,
        COUNT(cc.id)::int AS total_contacts,
        COUNT(*) FILTER (WHERE cc.status = 'Pending')::int AS pending_count,
        COUNT(*) FILTER (WHERE cc.status = 'Initiating')::int AS initiating_count,
        COUNT(*) FILTER (WHERE cc.status = 'Ringing')::int AS ringing_count,
        COUNT(*) FILTER (WHERE cc.status = 'Answered')::int AS answered_count,
        COUNT(*) FILTER (WHERE cc.status = 'Completed')::int AS completed_count,
        COUNT(*) FILTER (WHERE cc.status = 'Failed')::int AS failed_count,
        COUNT(*) FILTER (WHERE cc.status = 'No Answer')::int AS no_answer_count,
        (
          SELECT COUNT(*)::int
          FROM call_responses cr
          WHERE cr.campaign_id = oc.id AND cr.selected_button = '1'
        ) AS press_1_count,
        (
          SELECT COUNT(*)::int
          FROM call_responses cr
          WHERE cr.campaign_id = oc.id AND cr.selected_button = '2'
        ) AS press_2_count
      FROM outbound_campaigns oc
      LEFT JOIN campaign_contacts cc ON cc.campaign_id = oc.id
      GROUP BY oc.id
      ORDER BY oc.created_at DESC
      LIMIT 100;
    `;

    return NextResponse.json({ campaigns, vapiConfig: getVapiConfigStatus() });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/campaigns");
  }
}

export async function POST(req: NextRequest) {
  try {
    const admin = await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const body = await req.json();
    const customerIds: number[] = Array.isArray(body?.customerIds)
      ? body.customerIds.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];

    if (customerIds.length === 0) {
      return NextResponse.json(
        { error: "Select at least one customer to start AI calling." },
        { status: 400 }
      );
    }

    const startImmediately = body?.startImmediately !== false;
    const vapiConfig = getVapiConfigStatus();
    if (startImmediately && !vapiConfig.readyForOutbound) {
      return NextResponse.json(
        {
          error: `Cannot initiate real AI outbound calls. Missing required environment variables: ${vapiConfig.missingVars.join(", ")}.`,
          missingVars: vapiConfig.missingVars,
        },
        { status: 400 }
      );
    }

    const campaignName =
      String(body?.name || "").trim() ||
      `Outbound Campaign ${new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short" })} ${new Date().toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}`;

    const concurrency = Math.min(20, Math.max(1, Number(body?.concurrency || 2)));
    const maxRetries = Math.min(5, Math.max(0, Number(body?.maxRetries ?? 2)));
    const retryDelaySeconds = Math.min(3600, Math.max(10, Number(body?.retryDelaySeconds || 60)));
    const autoAssignLeads = body?.autoAssignLeads !== false;
    const assistantId =
      vapiConfig.assistantId ||
      process.env.NEXT_PUBLIC_VAPI_ASSISTANT_ID ||
      "unconfigured";
    const callerNumber = vapiConfig.callerNumber;

    // Fetch customers with canonical lead IDs
    const customers = await sql`
      SELECT
        c.id AS customer_id,
        c.name,
        c.normalized_phone,
        c.consent_verified,
        c.dnd_status,
        l.id AS lead_id
      FROM customers c
      JOIN leads l ON l.customer_id = c.id
      WHERE c.id = ANY(${customerIds});
    `;

    if (customers.length === 0) {
      return NextResponse.json(
        { error: "Selected customers were not found in the database." },
        { status: 404 }
      );
    }

    const tempCode = `CMP-${Date.now()}`;
    const insertedCampaign = await sql`
      INSERT INTO outbound_campaigns (
        campaign_code, name, assistant_id, caller_number, concurrency, max_retries, retry_delay_seconds,
        status, auto_assign_leads, created_by, started_at
      ) VALUES (
        ${tempCode}, ${campaignName}, ${assistantId}, ${callerNumber}, ${concurrency}, ${maxRetries}, ${retryDelaySeconds},
        ${startImmediately ? "Running" : "Draft"}, ${autoAssignLeads}, ${admin.email},
        ${startImmediately ? new Date().toISOString() : null}
      )
      RETURNING *;
    `;

    const campaign = insertedCampaign[0];
    const finalCode = `CMP-${String(campaign.id).padStart(3, "0")}`;
    const updatedCampaignRows = await sql`
      UPDATE outbound_campaigns
      SET campaign_code = ${finalCode}
      WHERE id = ${campaign.id}
      RETURNING *;
    `;
    const finalCampaign = updatedCampaignRows[0];

    for (const cust of customers) {
      await sql`
        INSERT INTO campaign_contacts (campaign_id, customer_id, lead_id, status)
        VALUES (${finalCampaign.id}, ${cust.customer_id}, ${cust.lead_id}, 'Pending')
        ON CONFLICT (campaign_id, customer_id) DO NOTHING;
      `;
    }

    let dispatchSummary = null;
    if (startImmediately) {
      dispatchSummary = await dispatchCampaignBatch(finalCampaign.id);
    }

    return NextResponse.json(
      {
        campaign: finalCampaign,
        totalQueued: customers.length,
        dispatchSummary,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err, "POST /api/admin/campaigns");
  }
}
