import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  return handleExotelIncoming(req);
}

export async function POST(req: NextRequest) {
  return handleExotelIncoming(req);
}

async function handleExotelIncoming(req: NextRequest) {
  const url = new URL(req.url);
  const callFrom = url.searchParams.get("CallFrom") || url.searchParams.get("From") || "Caller";
  const callTo = url.searchParams.get("CallTo") || url.searchParams.get("To") || "09513886363";

  console.log(`[Exotel Webhook] Incoming call from ${callFrom} to ${callTo}`);

  const greeting = "Hello! I am Sara from JDS Solutions. We provide Web Applications, Mobile App Development, Meta Ads, and Video Production. How can I help you today?";

  return new NextResponse(greeting, {
    status: 200,
    headers: {
      "Content-Type": "text/plain",
    },
  });
}
