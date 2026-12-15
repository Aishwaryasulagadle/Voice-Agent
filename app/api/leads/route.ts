import { NextRequest, NextResponse } from "next/server";
import { getLeadsFromNeon, saveLeadToNeon, LeadRecord } from "@/lib/db";
import OpenAI from "openai";

/**
 * GET /api/leads - Fetch all customer appointment leads from Neon PostgreSQL
 */
export async function GET() {
  try {
    const leads = await getLeadsFromNeon();
    return NextResponse.json({ leads });
  } catch (error: any) {
    console.error("GET /api/leads error:", error);
    return NextResponse.json({ error: "Failed to fetch leads" }, { status: 500 });
  }
}

/**
 * POST /api/leads - Extract conversation details (Name, Phone, Email, Address, Day, Time, Topic)
 * and save automatically to Neon PostgreSQL
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { message, history } = body as { message?: string; history?: any[] };

    if (!message && (!history || history.length === 0)) {
      return NextResponse.json({ error: "No conversation provided to extract" }, { status: 400 });
    }

    const rawGroqKey = process.env.GROQ_API_KEY;
    const groqApiKey = rawGroqKey ? rawGroqKey.replace(/^["']|["']$/g, "").trim() : "";
    const rawOpenAIKey = process.env.OPENAI_API_KEY;
    const openaiApiKey = rawOpenAIKey ? rawOpenAIKey.replace(/^["']|["']$/g, "").trim() : "";

    let client: OpenAI | null = null;
    let candidateModels: string[] = [];

    if (groqApiKey && !groqApiKey.includes("your_")) {
      client = new OpenAI({ apiKey: groqApiKey, baseURL: "https://api.groq.com/openai/v1" });
      candidateModels = ["openai/gpt-oss-120b", "openai/gpt-oss-20b"];
    } else if (openaiApiKey && !openaiApiKey.includes("your_")) {
      client = new OpenAI({ apiKey: openaiApiKey });
      candidateModels = ["gpt-4o-mini", "gpt-4o"];
    }

    let extractedData: LeadRecord = {
      summary: message || "Caller inquiry",
    };

    if (client && candidateModels.length > 0) {
      const historyText = (history || [])
        .map((h: any) => `${h.role}: ${h.content}`)
        .join("\n");
      const fullTranscriptText = message && message !== "End of Call Transcript Save"
        ? `${historyText}\nuser: ${message}`
        : historyText;

      const extractionPrompt = `
Extract structured caller/lead appointment details from this voice conversation transcript.
If a detail is not mentioned, set it to null.

Return strictly valid JSON in this structure:
{
  "name": "string or null",
  "phone": "string or null",
  "email": "string or null",
  "address": "string or null",
  "preferred_day": "string or null",
  "preferred_time": "string or null",
  "meeting_topic": "string or null",
  "summary": "short 1-sentence summary of what the caller asked",
  "language": "language name e.g. Marathi, Hindi, English"
}

Transcript:
${fullTranscriptText}
      `.trim();

      for (const mName of candidateModels) {
        try {
          const response = await client.chat.completions.create({
            model: mName,
            messages: [{ role: "user", content: extractionPrompt }],
            temperature: 0.1,
            response_format: { type: "json_object" },
          });

          const jsonStr = response.choices[0]?.message?.content?.trim();
          if (jsonStr) {
            const match = jsonStr.match(/\{[\s\S]*\}/);
            if (match) {
              extractedData = JSON.parse(match[0]);
              break;
            }
          }
        } catch (err) {
          console.warn(`Lead extraction model ${mName} failed, retrying next:`, err);
        }
      }
    }

    // Save extracted lead to Neon DB
    const savedRecord = await saveLeadToNeon(extractedData);

    return NextResponse.json({
      success: true,
      lead: savedRecord || extractedData,
    });
  } catch (error: any) {
    console.error("POST /api/leads error:", error);
    return NextResponse.json({ error: error?.message || "Failed to process lead" }, { status: 500 });
  }
}
