import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { requireSession } from "@/lib/auth";
import { handleApiError } from "@/lib/apiHelper";

export async function POST(req: NextRequest) {
  try {
    await requireSession("admin");
    const body = await req.json();
    const imageDataUrl = String(body?.imageDataUrl || "").trim();

    if (!imageDataUrl.startsWith("data:image/")) {
      return NextResponse.json(
        { error: "Please upload a valid image file (PNG, JPG, WEBP)." },
        { status: 400 }
      );
    }

    const rawOpenAIKey = process.env.OPENAI_API_KEY;
    const openaiApiKey = rawOpenAIKey ? rawOpenAIKey.replace(/^["']|["']$/g, "").trim() : "";

    if (!openaiApiKey || openaiApiKey.includes("your_")) {
      return NextResponse.json(
        {
          error:
            "OPENAI_API_KEY is not configured. Image was attached, and you can edit the IVR text manually.",
        },
        { status: 400 }
      );
    }

    const client = new OpenAI({ apiKey: openaiApiKey });
    const prompt = `
You are an IVR content & DTMF flow extractor.
Read all text from this uploaded image (brochure, poster, service list, or handwritten IVR script) and convert it into an outbound IVR voice calling script with DTMF keypad options.

Return strictly valid JSON in this exact format:
{
  "extractedText": "Full clean text extracted from the image for AI voice context",
  "suggestedGreeting": "Spoken greeting the AI voice agent should speak when the customer answers, ending with Press 1 for ..., Press 2 for ...",
  "suggestedOptions": [
    {
      "digit": "1",
      "serviceName": "Service Name",
      "promptLabel": "Press 1 for Service Name",
      "replyMessage": "Polite thank you response after caller presses 1",
      "enabled": true
    }
  ]
}
    `.trim();

    const response = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            { type: "image_url", image_url: { url: imageDataUrl } },
          ],
        },
      ],
      response_format: { type: "json_object" },
      max_tokens: 900,
    });

    const content = response.choices[0]?.message?.content?.trim() || "";
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) {
      return NextResponse.json(
        { error: "Could not parse structured IVR content from image." },
        { status: 422 }
      );
    }

    const parsed = JSON.parse(match[0]);
    return NextResponse.json({
      success: true,
      extractedText: String(parsed.extractedText || "").trim(),
      suggestedGreeting: String(parsed.suggestedGreeting || "").trim(),
      suggestedOptions: Array.isArray(parsed.suggestedOptions) ? parsed.suggestedOptions : [],
      modelUsed: "gpt-4o-mini",
    });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/dtmf-flow/extract-image");
  }
}
