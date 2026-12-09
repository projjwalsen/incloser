import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import {
  getGoogleTestOtpForPhone,
  normalizeTestPhone,
} from "../_shared/googleTestOtp.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

async function sha256(input: string) {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

function randomToken() {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
}

function normalizeDigits(input: string): string {
  return input.replace(/\D/g, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ success: false, message: "Method not allowed" }, 405);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const OTP_SECRET = Deno.env.get("OTP_SECRET") ?? "change-me";

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ success: false, message: "Supabase env missing" }, 500);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const payload = (await req.json()) as { phone?: string; otp?: string; sessionId?: string };
    const phone = normalizeTestPhone(String(payload.phone ?? ""));
    const otp = String(payload.otp ?? "").trim();
    const sessionId = payload.sessionId ?? null;

    if (!phone || otp.length !== 6) {
      return json({ success: false, message: "Invalid payload" }, 400);
    }

    const googleTestOtp = getGoogleTestOtpForPhone(phone);
    const isGoogleTestLogin = googleTestOtp !== null && otp === googleTestOtp;

    if (!isGoogleTestLogin) {
    let query = supabase
      .from("otp_sessions")
      .select("id, phone, otp_hash, expires_at, attempts, verified_at")
      .eq("phone", phone)
      .is("verified_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(1);

    if (sessionId) {
      query = supabase
        .from("otp_sessions")
        .select("id, phone, otp_hash, expires_at, attempts, verified_at")
        .eq("id", sessionId)
        .eq("phone", phone)
        .is("verified_at", null)
        .gt("expires_at", new Date().toISOString())
        .limit(1);
    }

    const { data: otpRows, error: otpFetchError } = await query;
    if (otpFetchError || !otpRows?.length) {
      return json({ success: false, message: "OTP expired or not found" }, 400);
    }

    const otpRow = otpRows[0];
    if ((otpRow.attempts ?? 0) >= 5) {
      return json({ success: false, message: "Too many attempts. Request new OTP." }, 429);
    }

    const hash = await sha256(`${phone}:${otp}:${OTP_SECRET}`);
    if (hash !== otpRow.otp_hash) {
      await supabase
        .from("otp_sessions")
        .update({ attempts: (otpRow.attempts ?? 0) + 1 })
        .eq("id", otpRow.id);
      return json({ success: false, message: "Invalid OTP. Please try again." }, 400);
    }

    await supabase
      .from("otp_sessions")
      .update({ verified_at: new Date().toISOString() })
      .eq("id", otpRow.id);
    }

    let { data: existingUser } = await supabase
      .from("users")
      .select("id, phone, role, is_onboarding_completed")
      .eq("phone", phone)
      .limit(1)
      .maybeSingle();

    // Backward-compat fallback: older records may have local 10-digit phone stored.
    if (!existingUser) {
      const digits = normalizeDigits(phone);
      const local10 = digits.length >= 10 ? digits.slice(-10) : digits;
      if (local10.length === 10) {
        const { data: fallbackUser } = await supabase
          .from("users")
          .select("id, phone, role, is_onboarding_completed")
          .eq("phone", local10)
          .limit(1)
          .maybeSingle();
        existingUser = fallbackUser ?? null;
      }
    }

    let userId = existingUser?.id;
    let role = (existingUser?.role as "model" | "user" | "host" | "admin" | undefined) ?? "user";
    let onboardingCompleted = Boolean(existingUser?.is_onboarding_completed);
    let maleOnboardingCompleted = false;
    if (!userId) {
      const countryCode = phone.startsWith("+91") ? "+91" : "+";
      const { data: newUser, error: userInsertError } = await supabase
        .from("users")
        .insert({
          phone,
          country_code: countryCode,
          role: "user",
        })
        .select("id")
        .single();

      if (userInsertError || !newUser) {
        return json({ success: false, message: "Failed to create user" }, 500);
      }
      userId = newUser.id;
      role = "user";
      onboardingCompleted = false;
      maleOnboardingCompleted = false;

      // Create wallet eagerly for new users
      await supabase.from("wallets").insert({ user_id: userId, token_balance: 0, rupee_balance: 0 });
    } else if (role === "user") {
      // Male/user onboarding completion can be inferred from profile presence.
      const { data: profile } = await supabase
        .from("profiles")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();
      maleOnboardingCompleted = Boolean(profile?.user_id);
      onboardingCompleted = maleOnboardingCompleted || onboardingCompleted;
    } else if (role === "model") {
      const { data: femaleProfile } = await supabase
        .from("female_profiles")
        .select("user_id")
        .eq("user_id", userId)
        .maybeSingle();
      onboardingCompleted = Boolean(femaleProfile?.user_id) || onboardingCompleted;
    }

    const accessToken = randomToken();
    const refreshToken = randomToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const { error: sessionInsertError } = await supabase.from("app_sessions").insert({
      user_id: userId,
      access_token: accessToken,
      refresh_token: refreshToken,
      expires_at: expiresAt,
    });

    if (sessionInsertError) {
      return json({ success: false, message: "Failed to create app session" }, 500);
    }

    return json({
      success: true,
      message: "OTP verified successfully",
      accessToken,
      refreshToken,
      userId,
      role,
      onboardingCompleted,
      maleOnboardingCompleted,
    });
  } catch (e) {
    return json({ success: false, message: "Unexpected error", error: String(e) }, 500);
  }
});

