import { env } from "../config/env";

export interface SendOtpResponse {
  success: boolean;
  message?: string;
  sessionId?: string;
}

export interface VerifyOtpResponse {
  success: boolean;
  message?: string;
  accessToken?: string;
  refreshToken?: string;
  userId?: string;
  role?: "model" | "user" | "host" | "admin";
  onboardingCompleted?: boolean;
  maleOnboardingCompleted?: boolean;
}

type JsonRecord = Record<string, unknown>;

async function postEdgeFunction(
  functionSlug: "send-otp" | "verify-otp",
  body: JsonRecord
): Promise<JsonRecord> {
  const base = env.supabaseUrl?.replace(/\/$/, "");
  const anonKey = env.supabaseAnonKey;

  if (!base || !anonKey) {
    return {
      success: false,
      message:
        "Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const res = await fetch(`${base}/functions/v1/${functionSlug}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${anonKey}`,
    },
    body: JSON.stringify(body),
  });

  let data: JsonRecord = {};
  try {
    data = (await res.json()) as JsonRecord;
  } catch {
    return {
      success: false,
      message: `Invalid response from server (${res.status})`,
    };
  }

  if (!res.ok && data.success !== true) {
    return {
      success: false,
      message:
        typeof data.message === "string"
          ? data.message
          : `Request failed (${res.status})`,
      ...data,
    };
  }

  return data;
}

/**
 * Send OTP via Supabase Edge Function `send-otp` (BhashSMS).
 * @param phone - E.164 style, e.g. "+919876543210"
 */
export async function sendOtp(phone: string): Promise<SendOtpResponse> {
  const trimmed = phone.trim();
  if (!trimmed || trimmed.replace(/\D/g, "").length < 10) {
    return { success: false, message: "Invalid phone number" };
  }

  const data = await postEdgeFunction("send-otp", { phone: trimmed });
  return {
    success: Boolean(data.success),
    message: typeof data.message === "string" ? data.message : undefined,
    sessionId: typeof data.sessionId === "string" ? data.sessionId : undefined,
  };
}

/**
 * Verify OTP via Supabase Edge Function `verify-otp`.
 */
export async function verifyOtp(
  phone: string,
  otp: string,
  sessionId?: string | null
): Promise<VerifyOtpResponse> {
  const trimmedPhone = phone.trim();
  const trimmedOtp = otp.trim();

  if (!trimmedPhone || trimmedOtp.length !== 6) {
    return { success: false, message: "Please enter a valid 6-digit OTP" };
  }

  const payload: JsonRecord = { phone: trimmedPhone, otp: trimmedOtp };
  if (sessionId) {
    payload.sessionId = sessionId;
  }

  const data = await postEdgeFunction("verify-otp", payload);

  return {
    success: Boolean(data.success),
    message: typeof data.message === "string" ? data.message : undefined,
    accessToken:
      typeof data.accessToken === "string" ? data.accessToken : undefined,
    refreshToken:
      typeof data.refreshToken === "string" ? data.refreshToken : undefined,
    userId: typeof data.userId === "string" ? data.userId : undefined,
    role:
      data.role === "model" ||
      data.role === "user" ||
      data.role === "host" ||
      data.role === "admin"
        ? data.role
        : undefined,
    onboardingCompleted:
      typeof data.onboardingCompleted === "boolean"
        ? data.onboardingCompleted
        : undefined,
    maleOnboardingCompleted:
      typeof data.maleOnboardingCompleted === "boolean"
        ? data.maleOnboardingCompleted
        : undefined,
  };
}
