import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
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
    const status = url.searchParams.get("status") || "";
    const service = url.searchParams.get("service") || "";
    const dateFrom = url.searchParams.get("dateFrom") || "";
    const dateTo = url.searchParams.get("dateTo") || "";
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();

    const statsRows = await sql`
      SELECT
        (SELECT COUNT(*)::int FROM customers) AS total_customers,
        COUNT(*) FILTER (WHERE call_type = 'ai_outbound')::int AS total_calls,
        COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status IN ('Answered', 'Completed'))::int AS answered_calls,
        COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status = 'Completed')::int AS completed_calls,
        COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status = 'Failed')::int AS failed_calls,
        COUNT(*) FILTER (WHERE call_type = 'ai_outbound' AND call_status = 'No Answer')::int AS no_answer_calls
      FROM call_records;
    `;

    const respStatsRows = await sql`
      SELECT
        COUNT(*) FILTER (WHERE selected_button = '1')::int AS website_interested,
        COUNT(*) FILTER (WHERE selected_button = '2')::int AS mobile_app_interested
      FROM call_responses;
    `;

    const rows = await sql`
      SELECT
        cr.id AS call_record_id,
        cr.provider_call_id AS vapi_call_id,
        cr.campaign_id,
        oc.campaign_code,
        oc.name AS campaign_name,
        cr.customer_id,
        c.name AS customer_name,
        c.phone AS phone_number,
        c.normalized_phone,
        cr.lead_id,
        l.lead_code,
        cr.call_status,
        cr.duration_seconds,
        cr.recording_url,
        cr.started_at,
        cr.ended_at,
        cr.created_at,
        resp.selected_button,
        COALESCE(resp.interested_service,
          CASE
            WHEN cr.call_status IN ('Completed', 'No Answer', 'Failed') THEN 'No Response'
            ELSE '-'
          END
        ) AS interested_service
      FROM call_records cr
      JOIN customers c ON c.id = cr.customer_id
      JOIN leads l ON l.id = cr.lead_id
      LEFT JOIN outbound_campaigns oc ON oc.id = cr.campaign_id
      LEFT JOIN call_responses resp ON resp.call_record_id = cr.id
      WHERE cr.call_type = 'ai_outbound'
      ORDER BY cr.created_at DESC
      LIMIT 500;
    `;

    const filtered = rows.filter((r: any) => {
      if (campaignId && String(r.campaign_id || "") !== campaignId) return false;
      if (status && r.call_status !== status) return false;
      if (service && r.interested_service !== service) return false;
      if (dateFrom) {
        const d = new Date(r.created_at).toISOString().slice(0, 10);
        if (d < dateFrom) return false;
      }
      if (dateTo) {
        const d = new Date(r.created_at).toISOString().slice(0, 10);
        if (d > dateTo) return false;
      }
      if (q) {
        const hay = [
          r.customer_name,
          r.phone_number,
          r.normalized_phone,
          r.lead_code,
          r.campaign_name,
          r.interested_service,
          r.call_status,
          r.vapi_call_id,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const stats = {
      totalCustomers: statsRows[0]?.total_customers || 0,
      totalCalls: statsRows[0]?.total_calls || 0,
      answeredCalls: statsRows[0]?.answered_calls || 0,
      completedCalls: statsRows[0]?.completed_calls || 0,
      failedCalls: statsRows[0]?.failed_calls || 0,
      noAnswerCalls: statsRows[0]?.no_answer_calls || 0,
      websiteInterested: respStatsRows[0]?.website_interested || 0,
      mobileAppInterested: respStatsRows[0]?.mobile_app_interested || 0,
    };

    return NextResponse.json({ stats, calls: filtered });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/monitoring");
  }
}
