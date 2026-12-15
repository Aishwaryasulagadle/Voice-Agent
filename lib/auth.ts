import crypto from "crypto";
import { cookies } from "next/headers";
import { ensureSchema } from "./db";
import { normalizePhoneNumber } from "./phone";

export const SESSION_COOKIE_NAME = "voice_crm_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: number;
  executiveCode: string;
  name: string;
  email: string;
  phone: string;
  role: "admin" | "executive";
  exp: number;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

function getSigningSecret(): string {
  const raw =
    process.env.AUTH_SECRET ||
    process.env.VAPI_PRIVATE_KEY ||
    process.env.OPENAI_API_KEY ||
    process.env.DATABASE_URL ||
    "voice-crm-fallback-dev-secret";
  return crypto.createHash("sha256").update(raw).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, "hex");
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

export function createSessionToken(user: Omit<SessionUser, "exp">): string {
  const payload: SessionUser = {
    ...user,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined | null): SessionUser | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionUser;
    if (!parsed || typeof parsed.id !== "number" || !parsed.exp) return null;
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function requireSession(requiredRole?: "admin" | "executive"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthError("Authentication required.", 401);
  }
  if (requiredRole === "admin" && user.role !== "admin") {
    throw new AuthError("Admin access required.", 403);
  }
  if (requiredRole === "executive" && user.role !== "executive" && user.role !== "admin") {
    throw new AuthError("Sales Executive access required.", 403);
  }
  return user;
}

export async function hasAnyAdmin(): Promise<boolean> {
  const sql = await ensureSchema();
  if (!sql) return false;
  const rows = await sql`
    SELECT id FROM sales_executives WHERE role = 'admin' AND is_active = true LIMIT 1;
  `;
  return rows.length > 0;
}

export async function ensureAdminFromEnvIfConfigured(): Promise<void> {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD?.trim();
  if (!email || !password) return;

  const sql = await ensureSchema();
  if (!sql) return;

  const existing = await sql`
    SELECT id FROM sales_executives WHERE LOWER(email) = ${email} LIMIT 1;
  `;
  if (existing.length > 0) return;

  const phone = process.env.EXOTEL_PHONE_NUMBER || "+919513886363";
  const normalized = normalizePhoneNumber(phone) || "+919513886363";
  const hash = hashPassword(password);

  await sql`
    INSERT INTO sales_executives (
      executive_code, name, email, phone, normalized_phone, password_hash, role, is_active, auto_assign_enabled
    ) VALUES (
      'ADMIN-001', 'System Admin', ${email}, ${phone}, ${normalized}, ${hash}, 'admin', true, false
    )
    ON CONFLICT (email) DO NOTHING;
  `;
}

let defaultLoginsSeeded = false;

/**
 * Ensures the primary Admin (adminivr@gamil.com) and Sales Executive (saleivr@gmail.com)
 * accounts exist in Neon PostgreSQL so login works immediately after setup.
 */
export async function ensureSeededDefaultLogins(): Promise<void> {
  if (defaultLoginsSeeded) return;
  const sql = await ensureSchema();
  if (!sql) return;

  const defaultAccounts = [
    {
      code: "ADMIN-IVR-1",
      name: "Admin IVR",
      email: "adminivr@gamil.com",
      phone: process.env.EXOTEL_PHONE_NUMBER || "09513886363",
      norm: "+919513886363",
      password: "123",
      role: "admin",
      autoAssign: false,
    },
    {
      code: "ADMIN-IVR-2",
      name: "Admin IVR",
      email: "adminivr@gmail.com",
      phone: process.env.EXOTEL_PHONE_NUMBER || "09513886363",
      norm: "+919513886363",
      password: "123",
      role: "admin",
      autoAssign: false,
    },
    {
      code: "EXEC-IVR-1",
      name: "Sales Executive IVR",
      email: "saleivr@gmail.com",
      phone: "+919820000103",
      norm: "+919820000103",
      password: "456",
      role: "executive",
      autoAssign: true,
    },
  ];

  for (const acc of defaultAccounts) {
    const existing = await sql`
      SELECT id FROM sales_executives WHERE LOWER(email) = ${acc.email} LIMIT 1;
    `;
    if (existing.length === 0) {
      const hash = hashPassword(acc.password);
      await sql`
        INSERT INTO sales_executives (
          executive_code, name, email, phone, normalized_phone, password_hash, role, is_active, auto_assign_enabled
        ) VALUES (
          ${acc.code}, ${acc.name}, ${acc.email}, ${acc.phone}, ${acc.norm}, ${hash}, ${acc.role}, true, ${acc.autoAssign}
        )
        ON CONFLICT (email) DO NOTHING;
      `;
    }
  }

  defaultLoginsSeeded = true;
}
