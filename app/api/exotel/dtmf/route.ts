import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  return handleExotelDtmf(req);
}

export async function POST(req: NextRequest) {
  return handleExotelDtmf(req);
}

async function handleExotelDtmf(req: NextRequest) {
  const url = new URL(req.url);
  const digits = url.searchParams.get("Digits") || "1";
  const callFrom = url.searchParams.get("CallFrom") || url.searchParams.get("From") || "Caller";

  let selected = "General Inquiry";
  if (digits === "1") selected = "Web Application Development starting from ₹50,000";
  else if (digits === "2") selected = "App Development starting from ₹60,000";
  else if (digits === "3") selected = "Meta Ads starting from ₹15,000 per month";
  else if (digits === "4") selected = "Video Production starting from ₹10,000";

  console.log(`[Exotel DTMF Webhook] ${callFrom} selected digit ${digits}: ${selected}`);

  const reply = `Thank you for selecting ${selected}. Our team at JDS Solutions is connecting with you now.`;

  return new NextResponse(reply, {
    status: 200,
    headers: {
      "Content-Type": "text/plain",
    },
  });
}
