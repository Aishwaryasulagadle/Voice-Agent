import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { buildReceptionistSystemPrompt } from "@/lib/constants";
import { saveLeadToNeon, LeadRecord } from "@/lib/db";

export interface ChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

/**
 * Step 4/6 Chat API Route: Receptionist AI Engine bound strictly to Company Knowledge Base
 * Automatically extracts & saves caller lead/appointment info directly to Neon PostgreSQL DB
 */
export async function POST(req: NextRequest) {
  try {
    const rawGroqKey = process.env.GROQ_API_KEY;
    const groqApiKey = rawGroqKey ? rawGroqKey.replace(/^["']|["']$/g, "").trim() : "";

    const rawOpenAIKey = process.env.OPENAI_API_KEY;
    const openaiApiKey = rawOpenAIKey ? rawOpenAIKey.replace(/^["']|["']$/g, "").trim() : "";

    let client: OpenAI;
    let modelName: string;

    if (
      groqApiKey &&
      groqApiKey !== "your_groq_api_key_here" &&
      groqApiKey !== "your_api_key_here"
    ) {
      client = new OpenAI({
        apiKey: groqApiKey,
        baseURL: "https://api.groq.com/openai/v1",
      });
      modelName = "llama-3.3-70b-versatile";
    } else if (
      openaiApiKey &&
      openaiApiKey !== "your_openai_api_key_here" &&
      openaiApiKey !== "your_api_key_here"
    ) {
      client = new OpenAI({ apiKey: openaiApiKey });
      modelName = "gpt-4o";
    } else {
      return NextResponse.json(
        { error: "Neither GROQ_API_KEY nor OPENAI_API_KEY is configured in server .env.local" },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { message, history, companyKnowledge } = body as {
      message?: string;
      history?: ChatMessage[];
      companyKnowledge?: string;
    };

    if (!message || typeof message !== "string" || !message.trim()) {
      return NextResponse.json(
        { error: "A valid user message is required." },
        { status: 400 }
      );
    }

    const systemInstruction = buildReceptionistSystemPrompt(companyKnowledge);

    const formattedHistory: OpenAI.Chat.ChatCompletionMessageParam[] = (history || [])
      .filter((h) => h.role === "user" || h.role === "assistant")
      .map((h) => ({
        role: h.role,
        content: h.content,
      }));

    const messages: OpenAI.Chat.ChatCompletionMessageParam[] = [
      { role: "system", content: systemInstruction },
      ...formattedHistory,
      { role: "user", content: message },
    ];

    const completion = await client.chat.completions.create({
      model: modelName,
      messages,
      temperature: 0.3,
      max_tokens: 300,
    });

    const aiResponse = completion.choices[0]?.message?.content?.trim();

    if (!aiResponse) {
      return NextResponse.json(
        { error: "AI Receptionist failed to generate a response." },
        { status: 500 }
      );
    }

    // Direct Inline Extraction & Saving to Neon PostgreSQL DB
    if (process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("your_neon_db_url")) {
      try {
        const fullTranscript = [...(history || []), { role: "user", content: message }, { role: "assistant", content: aiResponse }];
        const fullText = fullTranscript.map(t => `${t.role}: ${t.content}`).join("\n");

        const extractionPrompt = `
Extract structured caller/lead appointment details from this conversation transcript.
If a field is not explicitly mentioned, return null.

Return JSON strictly in this format:
{
  "name": "string or null",
  "phone": "string or null",
  "email": "string or null",
  "address": "string or null",
  "preferred_day": "string or null",
  "preferred_time": "string or null",
  "meeting_topic": "string or null",
  "summary": "1 sentence summary of what caller asked",
  "language": "Marathi, Hindi, English, etc."
}

Transcript:
${fullText}
        `.trim();

        const extractRes = await client.chat.completions.create({
          model: modelName,
          messages: [{ role: "user", content: extractionPrompt }],
          temperature: 0.1,
          response_format: { type: "json_object" },
        });

        const extractedJsonStr = extractRes.choices[0]?.message?.content?.trim();
        if (extractedJsonStr) {
          const leadData: LeadRecord = JSON.parse(extractedJsonStr);
          await saveLeadToNeon(leadData);
        }
      } catch (dbErr) {
        console.warn("Direct Neon DB save error:", dbErr);
      }
    }

    return NextResponse.json({
      response: aiResponse,
      modelUsed: modelName,
    });
  } catch (error: any) {
    console.error("Receptionist Chat API Error:", error);

    const errorMessage =
      error?.status === 429
        ? "Rate limit exceeded. Please check your Groq/OpenAI account details."
        : error?.status === 401
        ? "Invalid Groq/OpenAI API key provided."
        : "Sorry, I couldn't process that request right now. Please try again.";

    return NextResponse.json({ error: errorMessage }, { status: error?.status || 500 });
  }
}
