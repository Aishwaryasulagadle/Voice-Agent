import { neon } from "@neondatabase/serverless";

export interface LeadRecord {
  id?: number;
  name?: string;
  phone?: string;
  email?: string;
  address?: string;
  preferred_day?: string;
  preferred_time?: string;
  meeting_topic?: string;
  summary?: string;
  language?: string;
  created_at?: string;
}

/**
 * Gets active Neon Database connection client
 */
export function getDb() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes("your_neon_db_url")) {
    return null;
  }
  return neon(connectionString);
}

/**
 * Auto-creates the leads table in Neon PostgreSQL if it doesn't exist
 */
export async function initDb() {
  const sql = getDb();
  if (!sql) return;

  try {
    await sql`
      CREATE TABLE IF NOT EXISTS leads (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255),
        phone VARCHAR(50),
        email VARCHAR(255),
        address TEXT,
        preferred_day VARCHAR(50),
        preferred_time VARCHAR(50),
        meeting_topic TEXT,
        summary TEXT,
        language VARCHAR(50),
        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `;
  } catch (error) {
    console.error("Neon DB Table Init Warning:", error);
  }
}

/**
 * Saves a extracted lead & conversation appointment to Neon PostgreSQL
 */
export async function saveLeadToNeon(lead: LeadRecord) {
  const sql = getDb();
  if (!sql) return null;

  try {
    await initDb();

    const result = await sql`
      INSERT INTO leads (
        name, phone, email, address, preferred_day, preferred_time, meeting_topic, summary, language
      ) VALUES (
        ${lead.name || null},
        ${lead.phone || null},
        ${lead.email || null},
        ${lead.address || null},
        ${lead.preferred_day || null},
        ${lead.preferred_time || null},
        ${lead.meeting_topic || null},
        ${lead.summary || null},
        ${lead.language || "English"}
      )
      RETURNING *;
    `;

    return result[0];
  } catch (error) {
    console.error("Failed to save lead to Neon DB:", error);
    return null;
  }
}

/**
 * Fetches all recent leads & appointments from Neon PostgreSQL
 */
export async function getLeadsFromNeon() {
  const sql = getDb();
  if (!sql) return [];

  try {
    await initDb();
    const rows = await sql`
      SELECT * FROM leads ORDER BY created_at DESC LIMIT 50;
    `;
    return rows;
  } catch (error) {
    console.error("Failed to fetch leads from Neon DB:", error);
    return [];
  }
}
