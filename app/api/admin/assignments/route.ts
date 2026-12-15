import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { autoAssignLeadIfEnabled } from "@/lib/campaignRunner";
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
    const service = url.searchParams.get("service") || "";
    const executiveId = url.searchParams.get("executiveId") || "";
    const onlyInterested = url.searchParams.get("onlyInterested") !== "false";

    const leads = await sql`
      SELECT
        l.id AS lead_id,
        l.lead_code,
        l.customer_id,
        COALESCE(c.name, l.name) AS customer_name,
        COALESCE(c.phone, l.phone) AS customer_phone,
        COALESCE(c.normalized_phone, l.normalized_phone) AS normalized_phone,
        l.selected_button,
        l.interested_service,
        l.lead_status,
        l.assigned_executive_id,
        l.assigned_at,
        se.name AS assigned_executive_name,
        se.executive_code AS assigned_executive_code,
        ai_call.call_status AS ai_call_status,
        ai_call.recording_url AS ai_recording_url,
        ai_call.created_at AS ai_call_date
      FROM leads l
      LEFT JOIN customers c ON c.id = l.customer_id
      LEFT JOIN sales_executives se ON se.id = l.assigned_executive_id
      LEFT JOIN LATERAL (
        SELECT call_status, recording_url, created_at
        FROM call_records
        WHERE lead_id = l.id AND call_type = 'ai_outbound'
        ORDER BY created_at DESC
        LIMIT 1
      ) ai_call ON true
      WHERE l.customer_id IS NOT NULL
      ORDER BY l.updated_at DESC NULLS LAST, l.created_at DESC
      LIMIT 500;
    `;

    const filteredLeads = leads.filter((l: any) => {
      if (onlyInterested && !l.selected_button) {
        return false;
      }
      if (service && l.interested_service !== service) return false;
      if (executiveId === "unassigned" && l.assigned_executive_id) return false;
      if (executiveId && executiveId !== "unassigned" && String(l.assigned_executive_id || "") !== executiveId) {
        return false;
      }
      return true;
    });

    const executives = await sql`
      SELECT id, executive_code, name, email, phone, is_active, auto_assign_enabled
      FROM sales_executives
      WHERE role = 'executive' AND is_active = true
      ORDER BY name ASC;
    `;

    const settingRows = await sql`
      SELECT value FROM app_settings WHERE key = 'auto_assign_leads' LIMIT 1;
    `;
    const autoAssignEnabled = Boolean(settingRows[0]?.value?.enabled ?? true);

    return NextResponse.json({
      leads: filteredLeads,
      executives,
      autoAssignEnabled,
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/assignments");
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

    // Auto-assign all unassigned interested leads
    if (body?.action === "auto_assign_all") {
      const unassigned = await sql`
        SELECT id, customer_id
        FROM leads
        WHERE customer_id IS NOT NULL
          AND selected_button IN ('1', '2')
          AND assigned_executive_id IS NULL
        ORDER BY id ASC;
      `;

      // Temporarily force auto-assign even if global setting is off when admin explicitly triggers it
      let assignedCount = 0;
      for (const row of unassigned) {
        const execRows = await sql`
          SELECT id
          FROM sales_executives
          WHERE role = 'executive' AND is_active = true AND auto_assign_enabled = true
          ORDER BY last_assigned_at ASC NULLS FIRST, id ASC
          LIMIT 1;
        `;
        if (!execRows[0]) break;
        const execId = execRows[0].id;

        await sql`
          UPDATE leads
          SET assigned_executive_id = ${execId},
              assigned_at = CURRENT_TIMESTAMP,
              lead_status = CASE WHEN lead_status IN ('New Lead', 'Interested') OR lead_status IS NULL THEN 'Assigned' ELSE lead_status END,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${row.id};
        `;
        await sql`
          UPDATE sales_executives SET last_assigned_at = CURRENT_TIMESTAMP WHERE id = ${execId};
        `;
        await sql`
          INSERT INTO lead_assignments (lead_id, customer_id, executive_id, assignment_mode, assigned_by, notes)
          VALUES (${row.id}, ${row.customer_id}, ${execId}, 'auto', ${admin.email}, 'Bulk automatic lead assignment');
        `;
        assignedCount++;
      }

      return NextResponse.json({ assignedCount });
    }

    // Manual assign / reassign specific lead(s)
    const leadIds: number[] = Array.isArray(body?.leadIds)
      ? body.leadIds.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0)
      : body?.leadId
      ? [Number(body.leadId)]
      : [];
    const executiveId = Number(body?.executiveId);
    const notes = body?.notes ? String(body.notes).trim() : null;

    if (leadIds.length === 0 || !Number.isInteger(executiveId) || executiveId <= 0) {
      return NextResponse.json(
        { error: "Lead ID(s) and valid Sales Executive ID are required." },
        { status: 400 }
      );
    }

    const execRows = await sql`
      SELECT id, name FROM sales_executives WHERE id = ${executiveId} AND role = 'executive' LIMIT 1;
    `;
    if (!execRows[0]) {
      return NextResponse.json({ error: "Sales executive not found." }, { status: 404 });
    }

    let updatedCount = 0;
    for (const leadId of leadIds) {
      const leadRows = await sql`
        SELECT id, customer_id, assigned_executive_id FROM leads WHERE id = ${leadId} LIMIT 1;
      `;
      const lead = leadRows[0];
      if (!lead || !lead.customer_id) continue;

      const prevExecId = lead.assigned_executive_id || null;
      const mode = prevExecId ? "reassign" : "manual";

      await sql`
        UPDATE leads
        SET assigned_executive_id = ${executiveId},
            assigned_at = CURRENT_TIMESTAMP,
            lead_status = CASE
              WHEN lead_status IN ('New Lead', 'Interested') OR lead_status IS NULL THEN 'Assigned'
              ELSE lead_status
            END,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = ${leadId};
      `;

      await sql`
        UPDATE sales_executives
        SET last_assigned_at = CURRENT_TIMESTAMP
        WHERE id = ${executiveId};
      `;

      await sql`
        INSERT INTO lead_assignments (
          lead_id, customer_id, executive_id, previous_executive_id, assignment_mode, assigned_by, notes
        ) VALUES (
          ${leadId}, ${lead.customer_id}, ${executiveId}, ${prevExecId}, ${mode}, ${admin.email}, ${notes}
        );
      `;

      updatedCount++;
    }

    // Also keep helper imported cleanly for type safety
    void autoAssignLeadIfEnabled;

    return NextResponse.json({
      success: true,
      updatedCount,
      executiveName: execRows[0].name,
    });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/assignments");
  }
}
