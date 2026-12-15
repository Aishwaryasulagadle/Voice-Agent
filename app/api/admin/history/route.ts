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
    const q = (url.searchParams.get("q") || "").trim().toLowerCase();
    const leadIdParam = url.searchParams.get("leadId");

    const leads = await sql`
      SELECT
        l.id AS lead_id,
        l.lead_code,
        l.customer_id,
        COALESCE(c.name, l.name) AS customer_name,
        COALESCE(c.phone, l.phone) AS customer_phone,
        COALESCE(c.normalized_phone, l.normalized_phone) AS normalized_phone,
        c.email AS customer_email,
        l.selected_button,
        l.interested_service,
        l.lead_status,
        l.assigned_executive_id,
        l.assigned_at,
        se.name AS assigned_executive_name,
        se.executive_code AS assigned_executive_code,
        l.created_at,
        l.updated_at
      FROM leads l
      LEFT JOIN customers c ON c.id = l.customer_id
      LEFT JOIN sales_executives se ON se.id = l.assigned_executive_id
      WHERE l.customer_id IS NOT NULL
        ${leadIdParam ? sql`AND l.id = ${Number(leadIdParam)}` : sql``}
      ORDER BY l.updated_at DESC NULLS LAST, l.id DESC
      LIMIT 200;
    `;

    const filteredLeads = q
      ? leads.filter((l: any) =>
          [
            l.lead_code,
            l.customer_name,
            l.customer_phone,
            l.normalized_phone,
            l.interested_service,
            l.lead_status,
            l.assigned_executive_name,
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase()
            .includes(q)
        )
      : leads;

    const leadIds = filteredLeads.map((l: any) => l.lead_id);
    if (leadIds.length === 0) {
      return NextResponse.json({ histories: [] });
    }

    const [callRows, responseRows, assignmentRows, noteRows] = await Promise.all([
      sql`
        SELECT
          cr.*,
          se.name AS executive_name,
          se.executive_code,
          oc.name AS campaign_name,
          oc.campaign_code
        FROM call_records cr
        LEFT JOIN sales_executives se ON se.id = cr.sales_executive_id
        LEFT JOIN outbound_campaigns oc ON oc.id = cr.campaign_id
        WHERE cr.lead_id = ANY(${leadIds})
        ORDER BY cr.created_at ASC;
      `,
      sql`
        SELECT * FROM call_responses
        WHERE lead_id = ANY(${leadIds})
        ORDER BY created_at ASC;
      `,
      sql`
        SELECT
          la.*,
          se.name AS executive_name,
          se.executive_code,
          prev.name AS previous_executive_name
        FROM lead_assignments la
        JOIN sales_executives se ON se.id = la.executive_id
        LEFT JOIN sales_executives prev ON prev.id = la.previous_executive_id
        WHERE la.lead_id = ANY(${leadIds})
        ORDER BY la.created_at ASC;
      `,
      sql`
        SELECT
          fn.*,
          se.name AS executive_name,
          se.executive_code
        FROM follow_up_notes fn
        LEFT JOIN sales_executives se ON se.id = fn.executive_id
        WHERE fn.lead_id = ANY(${leadIds})
        ORDER BY fn.created_at ASC;
      `,
    ]);

    const histories = filteredLeads.map((lead: any) => {
      const timeline: Array<{
        id: string;
        type: string;
        title: string;
        subtitle: string;
        status?: string;
        durationSeconds?: number;
        recordingUrl?: string | null;
        timestamp: string;
        meta?: Record<string, any>;
      }> = [];

      for (const c of callRows.filter((x: any) => x.lead_id === lead.lead_id)) {
        const isAi = c.call_type === "ai_outbound";
        const isMemo = c.call_type === "executive_memo";
        timeline.push({
          id: `call-${c.id}`,
          type: isAi ? "ai_call" : "executive_call",
          title: isAi
            ? `AI Agent Outbound Call (${c.campaign_code || "Vapi"})`
            : isMemo
            ? `Sales Executive Voice Recording (${c.executive_name || "Executive"})`
            : `Sales Executive Outbound Call (${c.executive_name || "Executive"})`,
          subtitle: isAi
            ? `Status: ${c.call_status} • From ${c.from_number || "-"} to ${c.to_number || "-"}`
            : isMemo
            ? `${c.summary || "Recorded audio memo"} • Duration: ${c.duration_seconds || 0}s`
            : `Called by ${c.executive_name || "Executive"} • Status: ${c.call_status}`,
          status: c.call_status,
          durationSeconds: c.duration_seconds,
          recordingUrl: c.recording_url,
          timestamp: c.started_at || c.created_at,
          meta: {
            provider: c.provider,
            providerCallId: c.provider_call_id,
            assistantId: c.assistant_id,
            endedReason: c.ended_reason,
          },
        });
      }

      for (const r of responseRows.filter((x: any) => x.lead_id === lead.lead_id)) {
        timeline.push({
          id: `resp-${r.id}`,
          type: "customer_response",
          title: "Customer Response",
          subtitle: r.selected_button
            ? `Pressed ${r.selected_button} – ${r.interested_service}`
            : `No Response (${r.call_status})`,
          status: r.selected_button ? `Pressed ${r.selected_button}` : "No Response",
          timestamp: r.created_at,
          meta: {
            selectedButton: r.selected_button,
            interestedService: r.interested_service,
            vapiCallId: r.vapi_call_id,
          },
        });
      }

      for (const a of assignmentRows.filter((x: any) => x.lead_id === lead.lead_id)) {
        timeline.push({
          id: `assign-${a.id}`,
          type: "lead_assignment",
          title: a.previous_executive_name ? "Lead Reassigned" : "Lead Assignment",
          subtitle: `Assigned to ${a.executive_name} (${a.executive_code}) • Mode: ${a.assignment_mode}`,
          timestamp: a.created_at,
          meta: {
            assignedBy: a.assigned_by,
            notes: a.notes,
          },
        });
      }

      for (const n of noteRows.filter((x: any) => x.lead_id === lead.lead_id)) {
        timeline.push({
          id: `note-${n.id}`,
          type: "follow_up_note",
          title: `Follow-up Note${n.lead_status ? ` • ${n.lead_status}` : ""}`,
          subtitle: `${n.note}${n.executive_name ? ` — ${n.executive_name}` : ""}`,
          status: n.lead_status,
          timestamp: n.created_at,
        });
      }

      timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      return {
        ...lead,
        timeline,
      };
    });

    return NextResponse.json({ histories });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/history");
  }
}
