import { NextResponse } from "next/server";
import {
  ensureAdminFromEnvIfConfigured,
  ensureSeededDefaultLogins,
  getSessionUser,
  hasAnyAdmin,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureAdminFromEnvIfConfigured();
    await ensureSeededDefaultLogins();
    const [user, adminExists] = await Promise.all([getSessionUser(), hasAnyAdmin()]);
    return NextResponse.json({
      user,
      needsAdminSetup: !adminExists,
    });
  } catch (err: any) {
    console.error("GET /api/auth/me error:", err);
    return NextResponse.json({ user: null, needsAdminSetup: false }, { status: 500 });
  }
}
