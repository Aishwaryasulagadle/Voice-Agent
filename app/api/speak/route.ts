import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { TTS_MODEL, TTS_VOICE } from "@/lib/constants";

/**
 * Step 5 TTS Route: Generates audio speech.
 * If OpenAI returns 429 quota error, returns JSON fallback signal so browser WebSpeech engine plays text seamlessly!
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { text } = body as { text?: string };

    if (!text || typeof text !== "string" || !text.trim()) {
      return NextResponse.json(
        { error: "Valid text is required to generate speech." },
        { status: 400 }
      );
    }

    const rawOpenAIKey = process.env.OPENAI_API_KEY;
    const openaiApiKey = rawOpenAIKey ? rawOpenAIKey.replace(/^["']|["']$/g, "").trim() : "";
    const rawGroqKey = process.env.GROQ_API_KEY;
    const groqApiKey = rawGroqKey ? rawGroqKey.replace(/^["']|["']$/g, "").trim() : "";

    // If Groq key is used (no paid OpenAI key), return fallbackToWebSpeech flag directly to use free browser voice!
    if (groqApiKey && (!openaiApiKey || openaiApiKey.includes("your_"))) {
      return NextResponse.json({ fallbackToWebSpeech: true, text });
    }

    if (openaiApiKey && !openaiApiKey.includes("your_")) {
      try {
        const openai = new OpenAI({ apiKey: openaiApiKey });
        const mp3Response = await openai.audio.speech.create({
          model: TTS_MODEL,
          voice: TTS_VOICE,
          input: text,
          response_format: "mp3",
        });

        const buffer = Buffer.from(await mp3Response.arrayBuffer());

        return new NextResponse(buffer, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Content-Length": buffer.length.toString(),
            "Cache-Control": "no-cache",
          },
        });
      } catch (err: any) {
        console.warn("OpenAI TTS 429 Quota Exceeded. Returning Web Speech Fallback.");
        return NextResponse.json({ fallbackToWebSpeech: true, text });
      }
    }

    return NextResponse.json({ fallbackToWebSpeech: true, text });
  } catch (error: any) {
    console.error("Text-to-Speech API Error:", error);
    return NextResponse.json({ fallbackToWebSpeech: true });
  }
}
