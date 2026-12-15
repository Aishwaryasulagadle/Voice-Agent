import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { ensureCustomerAndLead, ensureSchema } from "@/lib/db";
import { requireSession } from "@/lib/auth";
import { normalizePhoneNumber } from "@/lib/phone";
import { handleApiError } from "@/lib/apiHelper";

interface ParsedContactRow {
  name: string;
  phone: string;
  email?: string | null;
  company?: string | null;
  tags?: string | null;
}

function extractField(row: Record<string, any>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const matchedKey = keys.find(
      (k) => k.trim().toLowerCase().replace(/[\s_-]+/g, "") === cand
    );
    if (matchedKey && row[matchedKey] !== undefined && row[matchedKey] !== null) {
      const val = String(row[matchedKey]).trim();
      if (val) return val;
    }
  }
  return "";
}

export async function POST(req: NextRequest) {
  try {
    await requireSession("admin");
    const sql = await ensureSchema();
    if (!sql) {
      return NextResponse.json({ error: "Database unavailable" }, { status: 500 });
    }

    const contentType = req.headers.get("content-type") || "";
    let rawRows: Record<string, any>[] = [];
    let sourceLabel = "csv";
    let consentVerified = true;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      consentVerified = formData.get("consentVerified") !== "false";

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Please upload a CSV or Excel file." }, { status: 400 });
      }

      const fileName = file.name.toLowerCase();
      sourceLabel = fileName.endsWith(".xlsx") || fileName.endsWith(".xls") ? "excel" : "csv";

      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(Buffer.from(arrayBuffer), { type: "buffer", raw: false });
      const firstSheetName = workbook.SheetNames[0];
      if (!firstSheetName) {
        return NextResponse.json({ error: "Uploaded file contains no sheets." }, { status: 400 });
      }

      const sheet = workbook.Sheets[firstSheetName];
      rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: "" });
    } else {
      const body = await req.json();
      rawRows = Array.isArray(body?.rows) ? body.rows : [];
      sourceLabel = body?.source || "csv";
      consentVerified = body?.consentVerified !== false;
    }

    if (rawRows.length === 0) {
      return NextResponse.json(
        { error: "No customer rows found in the uploaded file." },
        { status: 400 }
      );
    }

    const parsed: ParsedContactRow[] = rawRows.map((r) => ({
      name: extractField(r, ["name", "customername", "fullname", "clientname", "contactname"]),
      phone: extractField(r, [
        "phone",
        "phonenumber",
        "mobile",
        "mobilenumber",
        "contact",
        "contactnumber",
        "number",
      ]),
      email: extractField(r, ["email", "emailaddress"]) || null,
      company: extractField(r, ["company", "business", "organization"]) || null,
      tags: extractField(r, ["tags", "tag", "notes", "segment"]) || null,
    }));

    const existingRows = await sql`SELECT normalized_phone FROM customers;`;
    const existingSet = new Set<string>(existingRows.map((r: any) => r.normalized_phone));
    const seenInFile = new Set<string>();

    const insertedCustomers: any[] = [];
    const duplicates: Array<{ name: string; phone: string; normalizedPhone: string }> = [];
    const invalidRows: Array<{ rowNumber: number; name: string; phone: string; reason: string }> = [];

    for (let i = 0; i < parsed.length; i++) {
      const item = parsed[i];
      const rowNumber = i + 2; // 1-based + header row

      if (!item.phone) {
        invalidRows.push({
          rowNumber,
          name: item.name || "(empty)",
          phone: "",
          reason: "Missing phone number",
        });
        continue;
      }

      const normalized = normalizePhoneNumber(item.phone);
      if (!normalized) {
        invalidRows.push({
          rowNumber,
          name: item.name || "(empty)",
          phone: item.phone,
          reason: "Invalid phone number format",
        });
        continue;
      }

      if (existingSet.has(normalized) || seenInFile.has(normalized)) {
        duplicates.push({
          name: item.name || "Customer",
          phone: item.phone,
          normalizedPhone: normalized,
        });
        continue;
      }

      seenInFile.add(normalized);
      existingSet.add(normalized);

      const { customer, lead } = await ensureCustomerAndLead({
        name: item.name || `Customer ${normalized.slice(-4)}`,
        phone: item.phone,
        email: item.email,
        company: item.company,
        tags: item.tags,
        source: sourceLabel,
        consentVerified,
      });

      insertedCustomers.push({ ...customer, lead_id: lead.id, lead_code: lead.lead_code });
    }

    return NextResponse.json({
      totalRows: parsed.length,
      insertedCount: insertedCustomers.length,
      duplicateCount: duplicates.length,
      invalidCount: invalidRows.length,
      insertedCustomers,
      duplicates,
      invalidRows,
    });
  } catch (err) {
    return handleApiError(err, "POST /api/admin/customers/upload");
  }
}
