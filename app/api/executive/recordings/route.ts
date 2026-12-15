import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHelper";

export async function POST(req: NextRequest) {
  try {
    const user = await requireSession("executive");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const body = await req.json();
    const leadId = Number(body?.leadId);
    const audioDataUrl = String(body?.audioDataUrl || "").trim();
    const durationSeconds = Math.max(0, Math.round(Number(body?.durationSeconds || 0)));
    const note = body?.note ? String(body.note).trim() : "";

    if (!Number.isInteger(leadId) || leadId <= 0) {
      return NextResponse.json({ error: "Valid Lead ID is required." }, { status: 400 });
    }

    if (!audioDataUrl.startsWith("data:audio/") && !audioDataUrl.startsWith("https://")) {
      return NextResponse.json(
        { error: "Valid audio recording data or URL is required." },
        { status: 400 }
      );
    }

    if (audioDataUrl.length > 4_000_000) {
      return NextResponse.json(
        { error: "Recording exceeds 3MB limit. Keep voice memos concise." },
        { status: 400 }
      );
    }

    const leadRows = await sql`
      SELECT l.id, l.customer_id, l.assigned_executive_id, c.normalized_phone
      FROM leads l
      JOIN customers c ON c.id = l.customer_id
      WHERE l.id = ${leadId}
      LIMIT 1;
    `;
    const lead = leadRows[0];
    if (!lead || !lead.customer_id) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    if (user.role !== "admin" && lead.assigned_executive_id !== user.id) {
      return NextResponse.json(
        { error: "You can only attach recordings to leads assigned to you." },
        { status: 403 }
      );
    }

    const callRecRows = await sql`
      INSERT INTO call_records (
        call_type, customer_id, lead_id, sales_executive_id,
        provider, provider_call_id, from_number, to_number,
        call_status, started_at, ended_at, duration_seconds, recording_url, summary
      ) VALUES (
        'executive_memo', ${lead.customer_id}, ${lead.id}, ${user.id},
        'browser_mic', ${`memo-${lead.id}-${Date.now()}`}, ${user.phone}, ${lead.normalized_phone},
        'Completed', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ${durationSeconds}, ${audioDataUrl},
        ${note || "Sales executive recorded audio note"}
      )
      RETURNING *;
    `;

    const callRecord = callRecRows[0];

    const recRows = await sql`
      INSERT INTO call_recordings (
        call_record_id, lead_id, provider, provider_call_id, recording_url, duration_seconds, is_permitted
      ) VALUES (
        ${callRecord.id}, ${lead.id}, 'browser_mic', ${callRecord.provider_call_id}, ${audioDataUrl},
        ${durationSeconds}, true
      )
      RETURNING *;
    `;

    if (note) {
      await sql`
        INSERT INTO follow_up_notes (
          lead_id, customer_id, executive_id, call_record_id, note
        ) VALUES (
          ${lead.id}, ${lead.customer_id}, ${user.id}, ${callRecord.id}, ${note}
        );
      `;
    }

    return NextResponse.json({
      success: true,
      callRecord,
      recording: recRows[0],
    });
  } catch (err) {
    return handleApiError(err, "POST /api/executive/recordings");
  }
}
