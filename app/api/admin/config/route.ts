import { NextRequest, NextResponse } from "next/server";
import { ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { getVapiConfigStatus } from "@/lib/vapi";
import { getExotelConfigStatus } from "@/lib/exotel";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const settingsRows = await sql`SELECT key, value FROM app_settings;`;
    const settingsMap: Record<string, any> = {};
    for (const row of settingsRows) {
      settingsMap[row.key] = row.value;
    }

    return NextResponse.json({
      vapi: getVapiConfigStatus(),
      exotel: getExotelConfigStatus(),
      settings: {
        autoAssignEnabled: Boolean(settingsMap.auto_assign_leads?.enabled ?? true),
        defaultConcurrency: Number(settingsMap.campaign_defaults?.concurrency ?? 2),
        defaultMaxRetries: Number(settingsMap.campaign_defaults?.maxRetries ?? 2),
        defaultRetryDelaySeconds: Number(settingsMap.campaign_defaults?.retryDelaySeconds ?? 60),
      },
    });
  } catch (err) {
    return handleApiError(err, "GET /api/admin/config");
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
    if (typeof body.autoAssignEnabled === "boolean") {
      await sql`
        INSERT INTO app_settings (key, value, updated_at)
        VALUES ('auto_assign_leads', ${JSON.stringify({ enabled: body.autoAssignEnabled })}::jsonb, CURRENT_TIMESTAMP)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP;
      `;
    }

    if (
      body.defaultConcurrency !== undefined ||
      body.defaultMaxRetries !== undefined ||
      body.defaultRetryDelaySeconds !== undefined
    ) {
      const defaults = {
        concurrency: Math.min(20, Math.max(1, Number(body.defaultConcurrency || 2))),
        maxRetries: Math.min(5, Math.max(0, Number(body.defaultMaxRetries ?? 2))),
        retryDelaySeconds: Math.min(3600, Math.max(10, Number(body.defaultRetryDelaySeconds || 60))),
      };
      await sql`
        INSERT INTO app_settings (key, value, updated_at)
        VALUES ('campaign_defaults', ${JSON.stringify(defaults)}::jsonb, CURRENT_TIMESTAMP)
        ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = CURRENT_TIMESTAMP;
      `;
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err, "PATCH /api/admin/config");
  }
}
