import { NextRequest, NextResponse } from "next/server";
import { ensureCustomerAndLead, ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { normalizePhoneNumber } from "@/lib/phone";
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
    const source = (url.searchParams.get("source") || "").trim();
    const service = (url.searchParams.get("service") || "").trim();
    const callStatus = (url.searchParams.get("callStatus") || "").trim();

    const rows = await sql`
      SELECT
        c.*,
        l.id AS lead_id,
        l.lead_code,
        l.lead_status,
        l.selected_button,
        l.interested_service,
        l.assigned_executive_id,
        se.name AS assigned_executive_name,
        latest_call.call_status AS latest_call_status,
        latest_call.duration_seconds AS latest_call_duration,
        latest_call.created_at AS latest_call_at
      FROM customers c
      LEFT JOIN leads l ON l.customer_id = c.id
      LEFT JOIN sales_executives se ON se.id = l.assigned_executive_id
      LEFT JOIN LATERAL (
        SELECT cr.call_status, cr.duration_seconds, cr.created_at
        FROM call_records cr
        WHERE cr.customer_id = c.id
        ORDER BY cr.created_at DESC
        LIMIT 1
      ) latest_call ON true
      ORDER BY c.created_at DESC
      LIMIT 1000;
    `;

    const filtered = rows.filter((r: any) => {
      if (source && r.source !== source) return false;
      if (service && r.interested_service !== service) return false;
      if (callStatus && (r.latest_call_status || "Pending") !== callStatus) return false;
      if (q) {
        const hay = [
          r.name,
          r.phone,
          r.normalized_phone,
          r.email,
          r.company,
          r.lead_code,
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

    return NextResponse.json({ customers: filtered });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/customers");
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
    const phone = String(body?.phone || "").trim();
    const email = body?.email ? String(body.email).trim() : null;
    const company = body?.company ? String(body.company).trim() : null;
    const tags = body?.tags ? String(body.tags).trim() : null;
    const consentVerified = body?.consentVerified !== false;

    if (!name || !phone) {
      return NextResponse.json(
        { error: "Customer name and phone number are required." },
        { status: 400 }
      );
    }

    const normalized = normalizePhoneNumber(phone);
    if (!normalized) {
      return NextResponse.json(
        { error: "Please enter a valid 10-15 digit phone number." },
        { status: 400 }
      );
    }

    const existing = await sql`
      SELECT id, name, normalized_phone FROM customers WHERE normalized_phone = ${normalized} LIMIT 1;
    `;
    if (existing.length > 0) {
      return NextResponse.json(
        {
          error: `Duplicate customer prevented: ${existing[0].name} (${existing[0].normalized_phone}) already exists.`,
          duplicate: true,
        },
        { status: 409 }
      );
    }

    const { customer, lead } = await ensureCustomerAndLead({
      name,
      phone,
      email,
      company,
      tags,
      source: "manual",
      consentVerified,
    });

    return NextResponse.json({ customer, lead }, { status: 201 });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/customers");
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const body = await req.json();
    const ids: number[] = Array.isArray(body?.ids)
      ? body.ids.map((n: any) => Number(n)).filter((n: number) => Number.isInteger(n) && n > 0)
      : [];

    if (ids.length === 0) {
      return NextResponse.json({ error: "No customer IDs provided." }, { status: 400 });
    }

    await sql`DELETE FROM customers WHERE id = ANY(${ids});`;
    return NextResponse.json({ deletedCount: ids.length });
  } catch (err) {
    return handleApiError(err, "DELETE /api/admin/customers");
  }
}
