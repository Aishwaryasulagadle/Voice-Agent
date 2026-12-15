import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { hashPassword, requireSession } from "@/lib/auth";
import { normalizePhoneNumber } from "@/lib/phone";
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
        se.normalized_phone,
        se.role,
        se.is_active,
        se.auto_assign_enabled,
        se.last_assigned_at,
        se.created_at,
        COUNT(DISTINCT l.id)::int AS assigned_leads_count,
        COUNT(DISTINCT l.id) FILTER (WHERE l.lead_status = 'Converted')::int AS converted_leads_count,
        COUNT(DISTINCT cr.id)::int AS executive_calls_count
      FROM sales_executives se
      LEFT JOIN leads l ON l.assigned_executive_id = se.id
      LEFT JOIN call_records cr ON cr.sales_executive_id = se.id AND cr.call_type = 'executive_outbound'
      WHERE se.role = 'executive'
      GROUP BY se.id
      ORDER BY se.id ASC;
    `;

    return NextResponse.json({ executives });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/executives");
  }
}

export async function POST(req: NextRequest) {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const phone = String(body?.phone || "").trim();
    const password = String(body?.password || "");
    const autoAssignEnabled = body?.autoAssignEnabled !== false;

    if (!name || !email || !phone || password.length < 6) {
      return NextResponse.json(
        { error: "Name, email, phone number, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    const normalized = normalizePhoneNumber(phone);
    if (!normalized) {
      return NextResponse.json({ error: "Invalid executive phone number." }, { status: 400 });
    }

    const existing = await sql`
      SELECT id FROM sales_executives WHERE LOWER(email) = ${email} LIMIT 1;
    `;
    if (existing.length > 0) {
      return NextResponse.json(
        { error: "A user with this email already exists." },
        { status: 409 }
      );
    }

    const tempCode = `EXEC-${Date.now()}`;
    const passwordHash = hashPassword(password);

    const inserted = await sql`
      INSERT INTO sales_executives (
        executive_code, name, email, phone, normalized_phone, password_hash, role, is_active, auto_assign_enabled
      ) VALUES (
        ${tempCode}, ${name}, ${email}, ${phone}, ${normalized}, ${passwordHash}, 'executive', true, ${autoAssignEnabled}
      )
      RETURNING id;
    `;

    const execId = inserted[0].id;
    const execCode = `EXEC-${String(execId).padStart(3, "0")}`;
    const updated = await sql`
      UPDATE sales_executives
      SET executive_code = ${execCode}
      WHERE id = ${execId}
      RETURNING id, executive_code, name, email, phone, normalized_phone, role, is_active, auto_assign_enabled, created_at;
    `;

    return NextResponse.json({ executive: updated[0] }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/executives");
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const body = await req.json();
    const id = Number(body?.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: "Valid executive ID is required." }, { status: 400 });
    }

    const isActive = typeof body?.isActive === "boolean" ? body.isActive : null;
    const autoAssignEnabled =
      typeof body?.autoAssignEnabled === "boolean" ? body.autoAssignEnabled : null;
    const phone = body?.phone ? String(body.phone).trim() : null;
    const normalizedPhone = phone ? normalizePhoneNumber(phone) : null;
    if (phone && !normalizedPhone) {
      return NextResponse.json({ error: "Invalid phone number." }, { status: 400 });
    }

    const updated = await sql`
      UPDATE sales_executives
      SET is_active = COALESCE(${isActive}, is_active),
          auto_assign_enabled = COALESCE(${autoAssignEnabled}, auto_assign_enabled),
          phone = COALESCE(${phone}, phone),
          normalized_phone = COALESCE(${normalizedPhone}, normalized_phone),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${id} AND role = 'executive'
      RETURNING id, executive_code, name, email, phone, normalized_phone, is_active, auto_assign_enabled;
    `;

    if (!updated[0]) {
      return NextResponse.json({ error: "Executive not found." }, { status: 404 });
    }

    return NextResponse.json({ executive: updated[0] });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/executives");
  }
}
