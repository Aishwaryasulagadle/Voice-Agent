import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { clearDemoData, seedDemoData } from "@/lib/seedDemoData";
import { handleApiError } from "@/lib/apiHelper";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    await requireSession("admin");
    const result = await seedDemoData();
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/demo-seed");
  }
}

export async function DELETE() {
  try {
    await requireSession("admin");
    const result = await clearDemoData();
    return NextResponse.json({ success: true, ...result });
  } catch (err) {
    return handleApiError(err, "DELETE /api/admin/demo-seed");
  }
}
