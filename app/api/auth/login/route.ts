import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  ensureAdminFromEnvIfConfigured,
  ensureSeededDefaultLogins,
  verifyPassword,
} from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    await ensureAdminFromEnvIfConfigured();
    await ensureSeededDefaultLogins();
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database is not configured." }, { status: 500 });
    }

    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();
    const password = String(body?.password || "");

    if (!email || !password) {
      return NextResponse.json({ error: "Email and password are required." }, { status: 400 });
    }

    const rows = await sql`
      SELECT id, executive_code, name, email, phone, password_hash, role, is_active
      FROM sales_executives
      WHERE LOWER(email) = ${email}
      LIMIT 1;
    `;

    const user = rows[0];
    if (!user || !verifyPassword(password, user.password_hash)) {
      return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
    }

    if (!user.is_active) {
      return NextResponse.json({ error: "Your account is currently disabled." }, { status: 403 });
    }

    const sessionUser = {
      id: user.id,
      executiveCode: user.executive_code,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role as "admin" | "executive",
    };

    const token = createSessionToken(sessionUser);
    const res = NextResponse.json({ user: sessionUser });
    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.nextUrl.protocol === "https:",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
    return res;
  } catch (err: any) {
    console.error("POST /api/auth/login error:", err);
    return NextResponse.json({ error: err?.message || "Login failed" }, { status: 500 });
  }
}
