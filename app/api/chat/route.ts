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
    let candidateModels: string[] = [];

    if (
      groqApiKey &&
      groqApiKey !== "your_groq_api_key_here" &&
      groqApiKey !== "your_api_key_here"
    ) {
      client = new OpenAI({
        apiKey: groqApiKey,
        baseURL: "https://api.groq.com/openai/v1",
      });
      candidateModels = [ "openai/gpt-oss-120b", "openai/gpt-oss-20b"];
    } else if (
      openaiApiKey &&
      openaiApiKey !== "your_openai_api_key_here" &&
      openaiApiKey !== "your_api_key_here"
    ) {
      client = new OpenAI({ apiKey: openaiApiKey });
      candidateModels = ["gpt-4o-mini", "gpt-4o"];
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

    let aiResponse = "";
    let modelUsed = "";

    for (const mName of candidateModels) {
      try {
        const completion = await client.chat.completions.create({
          model: mName,
          messages,
          temperature: 0.3,
          max_tokens: 300,
        });

        const rawContent = completion.choices[0]?.message?.content?.trim();
        if (rawContent) {
          aiResponse = rawContent.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
          modelUsed = mName;
          break;
        }
      } catch (err) {
        console.warn(`Chat model ${mName} failed, trying next:`, err);
      }
    }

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

        for (const mName of candidateModels) {
          try {
            const extractRes = await client.chat.completions.create({
              model: mName,
              messages: [{ role: "user", content: extractionPrompt }],
              temperature: 0.1,
              response_format: { type: "json_object" },
            });

            const extractedJsonStr = extractRes.choices[0]?.message?.content?.trim();
            if (extractedJsonStr) {
              const match = extractedJsonStr.match(/\{[\s\S]*\}/);
              if (match) {
                const leadData: LeadRecord = JSON.parse(match[0]);
                await saveLeadToNeon(leadData);
                break;
              }
            }
          } catch (e) {}
        }
      } catch (dbErr) {
        console.warn("Direct Neon DB save error:", dbErr);
      }
    }

    return NextResponse.json({
      response: aiResponse,
      modelUsed: modelUsed,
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
