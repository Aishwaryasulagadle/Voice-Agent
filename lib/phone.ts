/**
 * Phone number normalization & validation utilities.
 * Normalizes numbers to E.164 format (defaulting 10-digit Indian numbers to +91)
 * to prevent duplicate customer records and satisfy Vapi/Exotel E.164 requirements.
 */

export function normalizePhoneNumber(raw: string, defaultCountryCode = "+91"): string | null {
  if (!raw || typeof raw !== "string") return null;
  let cleaned = raw.trim().replace(/[\s\-().]/g, "");
  if (!cleaned) return null;

  // Convert 00 prefix to +
  if (cleaned.startsWith("00")) {
    cleaned = "+" + cleaned.slice(2);
  }

  if (cleaned.startsWith("+")) {
    const digits = cleaned.slice(1).replace(/\D/g, "");
    if (digits.length < 10 || digits.length > 15) return null;
    return `+${digits}`;
  }

  const digitsOnly = cleaned.replace(/\D/g, "");
  if (!digitsOnly) return null;

  // Strip leading 0 from 11-digit local numbers like 09876543210
  if (digitsOnly.length === 11 && digitsOnly.startsWith("0")) {
    return `${defaultCountryCode}${digitsOnly.slice(1)}`;
  }

  // 10-digit local number (e.g. 9876543210)
  if (digitsOnly.length === 10) {
    return `${defaultCountryCode}${digitsOnly}`;
  }

  // 12-digit India number without + (e.g. 919876543210)
  if (digitsOnly.length === 12 && digitsOnly.startsWith("91")) {
    return `+${digitsOnly}`;
  }

  if (digitsOnly.length >= 11 && digitsOnly.length <= 15) {
    return `+${digitsOnly}`;
  }

  return null;
}

export function formatPhoneForExotel(e164OrRaw: string): string {
  const normalized = normalizePhoneNumber(e164OrRaw);
  if (!normalized) return e164OrRaw.trim();
  return normalized;
}
