import { NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const executives = await sql`
      SELECT
        se.id,
        se.executive_code,
        se.name,
        se.email,
        se.phone,
        se.is_active,
        COUNT(DISTINCT l.id)::int AS total_assigned,
        COUNT(DISTINCT l.id) FILTER (WHERE l.lead_status = 'Contacted')::int AS contacted_count,
        COUNT(DISTINCT l.id) FILTER (WHERE l.lead_status = 'Interested')::int AS interested_count,
        COUNT(DISTINCT l.id) FILTER (WHERE l.lead_status = 'Follow-up Pending')::int AS follow_up_count,
        COUNT(DISTINCT l.id) FILTER (WHERE l.lead_status = 'Converted')::int AS converted_count,
        COUNT(DISTINCT l.id) FILTER (WHERE l.lead_status IN ('Not Interested', 'Lost'))::int AS lost_count,
        COUNT(DISTINCT cr.id)::int AS total_calls_made,
        COUNT(DISTINCT cr.id) FILTER (WHERE cr.call_status = 'Completed')::int AS completed_calls,
        COALESCE(SUM(cr.duration_seconds), 0)::int AS total_call_duration_seconds,
        (SELECT COUNT(*)::int FROM follow_up_notes fn WHERE fn.executive_id = se.id) AS notes_count
      FROM sales_executives se
      LEFT JOIN leads l ON l.assigned_executive_id = se.id
      LEFT JOIN call_records cr ON cr.sales_executive_id = se.id AND cr.call_type = 'executive_outbound'
      WHERE se.role = 'executive'
      GROUP BY se.id
      ORDER BY converted_count DESC, total_assigned DESC, se.id ASC;
    `;

    const summary = {
      totalExecutives: executives.length,
      totalAssignedLeads: executives.reduce((acc: number, e: any) => acc + Number(e.total_assigned || 0), 0),
      totalConvertedLeads: executives.reduce((acc: number, e: any) => acc + Number(e.converted_count || 0), 0),
      totalExecutiveCalls: executives.reduce((acc: number, e: any) => acc + Number(e.total_calls_made || 0), 0),
      totalCallDurationSeconds: executives.reduce(
        (acc: number, e: any) => acc + Number(e.total_call_duration_seconds || 0),
        0
      ),
    };

    return NextResponse.json({ executives, summary });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/performance");
  }
}
