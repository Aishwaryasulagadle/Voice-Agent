import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { initiateExotelTwoLegCall } from "@/lib/exotel";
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
    const recordCall = body?.record !== false;
    if (!Number.isInteger(leadId) || leadId <= 0) {
      return NextResponse.json({ error: "Valid Lead ID is required." }, { status: 400 });
    }

    const leadRows = await sql`
      SELECT
        l.id AS lead_id,
        l.lead_code,
        l.customer_id,
        l.assigned_executive_id,
        c.name AS customer_name,
        c.phone AS customer_phone,
        c.normalized_phone AS customer_normalized_phone
      FROM leads l
      JOIN customers c ON c.id = l.customer_id
      WHERE l.id = ${leadId}
      LIMIT 1;
    `;

    const lead = leadRows[0];
    if (!lead) {
      return NextResponse.json({ error: "Lead not found." }, { status: 404 });
    }

    // Strict RBAC check: executive can only call their own assigned leads
    if (user.role !== "admin" && lead.assigned_executive_id !== user.id) {
      return NextResponse.json(
        { error: "You are not authorized to call a lead assigned to another executive." },
        { status: 403 }
      );
    }

    // Determine which executive's phone receives Leg A
    const targetExecutiveId =
      user.role === "admin" && lead.assigned_executive_id
        ? lead.assigned_executive_id
        : user.id;

    const execRows = await sql`
      SELECT id, name, phone, normalized_phone
      FROM sales_executives
      WHERE id = ${targetExecutiveId}
      LIMIT 1;
    `;
    const executive = execRows[0];
    if (!executive) {
      return NextResponse.json({ error: "Sales executive record not found." }, { status: 404 });
    }

    const customerPhone = lead.customer_normalized_phone || lead.customer_phone;
    const executivePhone = executive.normalized_phone || executive.phone;

    const callResult = await initiateExotelTwoLegCall({
      executivePhone,
      customerPhone,
      leadId: lead.lead_id,
      customerId: lead.customer_id,
      executiveId: executive.id,
      record: recordCall,
    });

    // Save real executive outbound call record under the EXACT SAME customer_id and lead_id
    const inserted = await sql`
      INSERT INTO call_records (
        call_type, customer_id, lead_id, sales_executive_id,
        provider, provider_call_id, from_number, to_number,
        call_status, started_at, raw_metadata
      ) VALUES (
        'executive_outbound', ${lead.customer_id}, ${lead.lead_id}, ${executive.id},
        'exotel', ${callResult.callSid}, ${callResult.callerId}, ${customerPhone},
        ${callResult.status}, CURRENT_TIMESTAMP, ${JSON.stringify(callResult.raw)}::jsonb
      )
      RETURNING *;
    `;

    await sql`
      UPDATE leads
      SET lead_status = CASE
            WHEN lead_status IN ('New Lead', 'Assigned', 'Interested') OR lead_status IS NULL THEN 'Contacted'
            ELSE lead_status
          END,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${lead.lead_id};
    `;

    return NextResponse.json({
      success: true,
      callSid: callResult.callSid,
      callRecord: inserted[0],
      message: `Dialing ${executive.name} (${executivePhone}) first, then bridging to ${lead.customer_name} (${customerPhone}) via ${callResult.callerId}.`,
    });
  } catch (err) {
    return handleApiError(err, "POST /api/executive/call-now");
  }
}
