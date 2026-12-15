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
    const button = url.searchParams.get("button") || "";
    const service = url.searchParams.get("service") || "";
    const campaignId = url.searchParams.get("campaignId") || "";
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();

    const rows = await sql`
      SELECT
        cr.*,
        l.lead_code,
        l.lead_status,
        l.assigned_executive_id,
        se.name AS assigned_executive_name,
        oc.campaign_code,
        oc.name AS campaign_name
      FROM call_responses cr
      JOIN leads l ON l.id = cr.lead_id
      LEFT JOIN sales_executives se ON se.id = l.assigned_executive_id
      LEFT JOIN outbound_campaigns oc ON oc.id = cr.campaign_id
      ORDER BY cr.created_at DESC
      LIMIT 500;
    `;

    const filtered = rows.filter((r: any) => {
      if (button && (r.selected_button || "none") !== button) return false;
      if (service && r.interested_service !== service) return false;
      if (campaignId && String(r.campaign_id || "") !== campaignId) return false;
      if (q) {
        const hay = [
          r.customer_name,
          r.phone_number,
          r.lead_code,
          r.vapi_call_id,
          r.interested_service,
          r.assigned_executive_name,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return NextResponse.json({ responses: filtered });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/responses");
  }
}
