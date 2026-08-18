import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";

/**
 * Step 3 STT Route: Uses Groq API (whisper-large-v3-turbo) for 100% Free & Fast Speech-to-Text
 */
export async function POST(req: NextRequest) {
  try {
    const rawGroqKey = process.env.GROQ_API_KEY;
    const groqApiKey = rawGroqKey ? rawGroqKey.replace(/^["']|["']$/g, "").trim() : "";

    const rawOpenAIKey = process.env.OPENAI_API_KEY;
    const openaiApiKey = rawOpenAIKey ? rawOpenAIKey.replace(/^["']|["']$/g, "").trim() : "";

    let client: OpenAI;
    let modelName: string;

    // 1. Prefer Groq API Key (whisper-large-v3-turbo on Groq)
    if (
      groqApiKey &&
      groqApiKey !== "your_groq_api_key_here" &&
      groqApiKey !== "your_api_key_here"
    ) {
      client = new OpenAI({
        apiKey: groqApiKey,
        baseURL: "https://api.groq.com/openai/v1",
      });
      modelName = "whisper-large-v3-turbo";
    }
    // 2. Fallback to OpenAI API Key if Groq key is absent
    else if (
      openaiApiKey &&
      openaiApiKey !== "your_openai_api_key_here" &&
      openaiApiKey !== "your_api_key_here"
    ) {
      client = new OpenAI({ apiKey: openaiApiKey });
      modelName = "whisper-1";
    } else {
      return NextResponse.json(
        { error: "GROQ_API_KEY is not configured in server .env.local" },
        { status: 500 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file || file.size === 0) {
      return NextResponse.json(
        { error: "No valid audio file uploaded." },
        { status: 400 }
      );
    }

    // Call Groq / OpenAI Speech-to-Text API
    const transcription = await client.audio.transcriptions.create({
      file: file,
      model: modelName,
    });

    return NextResponse.json({
      text: transcription.text,
      modelUsed: modelName,
    });
  } catch (error: any) {
    console.error("Transcribe API Error:", error);
    return NextResponse.json(
      { error: error?.message || "Failed to process speech-to-text request." },
      { status: 500 }
    );
  }
}
