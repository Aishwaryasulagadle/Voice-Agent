import { NextResponse } from "next/server";
import { AuthError } from "./auth";

export function handleApiError(err: unknown, context: string) {
  if (err instanceof AuthError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  console.error(`${context}:`, err);
  return NextResponse.json({ error: message }, { status: 500 });
}
