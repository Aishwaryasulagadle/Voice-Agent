import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHelper";

const VALID_LEAD_STATUSES = [
  "New Lead",
  "Assigned",
  "Contacted",
  "Interested",
  "Follow-up Pending",
  "Converted",
  "Not Interested",
  "Lost",
];

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession("executive");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const body = await req.json();
    const leadId = Number(body?.leadId);
    const note = String(body?.note || "").trim();
    const leadStatus = body?.leadStatus ? String(body.leadStatus).trim() : null;
    const callRecordId = body?.callRecordId ? Number(body.callRecordId) : null;
    const nextFollowUpAt = body?.nextFollowUpAt ? String(body.nextFollowUpAt).trim() : null;

    if (!Number.isInteger(leadId) || leadId <= 0) {
      return NextResponse.json({ error: "Valid Lead ID is required." }, { status: 400 });
    }

    if (leadStatus && !VALID_LEAD_STATUSES.includes(leadStatus)) {
      return NextResponse.json({ error: "Invalid lead status." }, { status: 400 });
    }

    if (!note && !leadStatus) {
      return NextResponse.json(
        { error: "Provide a follow-up note or a lead status update." },
        { status: 400 }
      );
    }

    const leadRows = await sql`
      SELECT id, customer_id, assigned_executive_id
      FROM leads
      WHERE id = ${leadId}
      LIMIT 1;
    `;
    const lead = leadRows[0];
    if (!lead || !lead.customer_id) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    if (user.role !== "admin" && lead.assigned_executive_id !== user.id) {
      return NextResponse.json(
        { error: "You can only update leads assigned to you." },
        { status: 403 }
      );
    }

    let createdNote = null;
    if (note) {
      const inserted = await sql`
        INSERT INTO follow_up_notes (
          lead_id, customer_id, executive_id, call_record_id, lead_status, note, next_follow_up_at
        ) VALUES (
          ${lead.id}, ${lead.customer_id}, ${user.id}, ${callRecordId}, ${leadStatus},
          ${note}, ${nextFollowUpAt ? new Date(nextFollowUpAt).toISOString() : null}::timestamptz
        )
        RETURNING *;
      `;
      createdNote = inserted[0];
    }

    if (leadStatus) {
      await sql`
        UPDATE leads
        SET lead_status = ${leadStatus}, updated_at = CURRENT_TIMESTAMP
        WHERE id = ${lead.id};
      `;
    }

    return NextResponse.json({ success: true, note: createdNote, leadStatus });
  } catch (err) {
    return handleApiError(err, "POST /api/executive/notes");
  }
}
