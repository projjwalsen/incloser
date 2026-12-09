/**
 * Static phone + OTP pairs for Google Play / internal QA (no SMS).
 *
 * Enable in Supabase → Edge Functions → Secrets:
 *   GOOGLE_TEST_OTP_ENABLED=true
 *
 * Optional override (phone=otp, comma-separated):
 *   GOOGLE_TEST_OTP_MAP=+919999900001=112233,+919999900002=445566
 */

export const DEFAULT_GOOGLE_TEST_OTP: Record<string, string> = {
  "+919999900001": "112233",
  "+919999900002": "445566",
};

/** Male (caller) — use with OTP 112233 */
export const GOOGLE_TEST_PHONE_MALE = "+919999900001";

/** Model (host) — use with OTP 445566 */
export const GOOGLE_TEST_PHONE_MODEL = "+919999900002";

export function normalizeTestPhone(phone: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  if (trimmed.startsWith("+")) return trimmed;
  return trimmed;
}

function parseOverrideMap(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of raw.split(",")) {
    const piece = part.trim();
    if (!piece) continue;
    const eq = piece.indexOf("=");
    if (eq <= 0) continue;
    const p = normalizeTestPhone(piece.slice(0, eq));
    const otp = piece.slice(eq + 1).trim();
    if (p && otp.length === 6) out[p] = otp;
  }
  return out;
}

export function googleTestOtpEnabled(): boolean {
  return Deno.env.get("GOOGLE_TEST_OTP_ENABLED") === "true";
}

export function getGoogleTestOtpMap(): Record<string, string> {
  const override = Deno.env.get("GOOGLE_TEST_OTP_MAP")?.trim();
  if (override) {
    return { ...DEFAULT_GOOGLE_TEST_OTP, ...parseOverrideMap(override) };
  }
  return { ...DEFAULT_GOOGLE_TEST_OTP };
}

export function getGoogleTestOtpForPhone(phone: string): string | null {
  if (!googleTestOtpEnabled()) return null;
  const normalized = normalizeTestPhone(phone);
  return getGoogleTestOtpMap()[normalized] ?? null;
}

export function isGoogleTestPhone(phone: string): boolean {
  return getGoogleTestOtpForPhone(phone) !== null;
}
