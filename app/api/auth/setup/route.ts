import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  hasAnyAdmin,
  hashPassword,
} from "@/lib/auth";
import { normalizePhoneNumber } from "@/lib/phone";

/**
 * First-time Admin bootstrap endpoint. Only succeeds when zero active admins exist.
 */
export async function POST(req: NextRequest) {
  try {
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database not configured." }, { status: 500 });
    }

    if (await hasAnyAdmin()) {
      return NextResponse.json(
        { error: "An admin account already exists. Please log in." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const phone = String(body?.phone || process.env.EXOTEL_PHONE_NUMBER || "+919513886363").trim();
    const password = String(body?.password || "");

    if (!name || !email || password.length < 6) {
      return NextResponse.json(
        { error: "Name, valid email, and password (min 6 chars) are required." },
        { status: 400 }
      );
    }

    const normalized = normalizePhoneNumber(phone) || "+919513886363";
    const passwordHash = hashPassword(password);

    const inserted = await sql`
      INSERT INTO sales_executives (
        executive_code, name, email, phone, normalized_phone, password_hash, role, is_active, auto_assign_enabled
      ) VALUES (
        'ADMIN-001', ${name}, ${email}, ${phone}, ${normalized}, ${passwordHash}, 'admin', true, false
      )
      RETURNING id, executive_code, name, email, phone, role;
    `;

    const admin = inserted[0];
    const sessionUser = {
      id: admin.id,
      executiveCode: admin.executive_code,
      name: admin.name,
      email: admin.email,
      phone: admin.phone,
      role: "admin" as const,
    };

    const token = createSessionToken(sessionUser);
    const res = NextResponse.json({ user: sessionUser }, { status: 201 });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err: any) {
    console.error("POST /api/auth/setup error:", err);
    return NextResponse.json({ error: err?.message || "Admin setup failed" }, { status: 500 });
  }
}
