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

function randomOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000));
}

async function sha256(input: string) {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/** BhashSMS expects 10-digit Indian numbers in `phone=` (same as browser). App sends +91XXXXXXXXXX. */
function phoneForSmsGateway(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) {
    return digits.slice(2);
  }
  if (digits.length === 13 && digits.startsWith("091")) {
    return digits.slice(3);
  }
  if (digits.length === 10) {
    return digits;
  }
  return digits;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ success: false, message: "Method not allowed" }, 405);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const OTP_SECRET = Deno.env.get("OTP_SECRET") ?? "change-me";

  const SMS_USER = Deno.env.get("SMS_USER");
  const SMS_PASS = Deno.env.get("SMS_PASS");
  const SMS_SENDER = Deno.env.get("SMS_SENDER") ?? "UTSHAB";
  const SMS_PRIORITY = Deno.env.get("SMS_PRIORITY") ?? "ndnd";
  const SMS_STYPE = Deno.env.get("SMS_STYPE") ?? "normal";

  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ success: false, message: "Supabase env missing" }, 500);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const payload = (await req.json()) as { phone?: string };
    const phone = normalizeTestPhone(String(payload.phone ?? ""));

    if (!phone || phone.length < 10) {
      return json({ success: false, message: "Invalid phone number" }, 400);
    }

    const googleTestOtp = getGoogleTestOtpForPhone(phone);
    const otp = googleTestOtp ?? randomOtp();

    if (!googleTestOtp && (!SMS_USER || !SMS_PASS)) {
      return json({ success: false, message: "SMS env missing" }, 500);
    }
    const otpHash = await sha256(`${phone}:${otp}:${OTP_SECRET}`);
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const { data: otpRow, error: otpErr } = await supabase
      .from("otp_sessions")
      .insert({
        phone,
        otp_hash: otpHash,
        expires_at: expiresAt,
      })
      .select("id")
      .single();

    if (otpErr || !otpRow) {
      return json({ success: false, message: "Failed to create OTP session" }, 500);
    }

    if (googleTestOtp) {
      return json({
        success: true,
        message: "OTP sent successfully",
        sessionId: otpRow.id,
        testAccount: true,
      });
    }

    const text = `Your Incloser OTP for login is ${otp}. It is valid for 5 minutes. Do not share it with anyone. -BEGINGS UTSHAB`;

    // Vendor API path provided by user:
    // http://bhashsms.com/api/sendmsg.php?user=...&pass=...&sender=...&phone=...&text=...&priority=...&stype=...
    const smsPhone = phoneForSmsGateway(phone);
    const smsUrl = new URL("https://bhashsms.com/api/sendmsg.php");
    smsUrl.searchParams.set("user", SMS_USER);
    smsUrl.searchParams.set("pass", SMS_PASS);
    smsUrl.searchParams.set("sender", SMS_SENDER);
    smsUrl.searchParams.set("priority", SMS_PRIORITY);
    smsUrl.searchParams.set("stype", SMS_STYPE);
    smsUrl.searchParams.set("text", text);
    smsUrl.searchParams.set("phone", smsPhone);

    let smsResponse = await fetch(smsUrl.toString(), { method: "GET" });
    let smsBody = await smsResponse.text();

    // If HTTPS fails at edge, retry HTTP (some setups match browser behavior on http only).
    if (!smsResponse.ok) {
      const httpUrl = new URL(smsUrl.toString());
      httpUrl.protocol = "http:";
      smsResponse = await fetch(httpUrl.toString(), { method: "GET" });
      smsBody = await smsResponse.text();
    }

    if (!smsResponse.ok) {
      return json({ success: false, message: "SMS gateway request failed", smsBody }, 502);
    }

    const trimmed = smsBody.trim();
    // Bhash success responses often look like "S.881470"; failures often start with "E."
    const looksLikeBhashError = /^e[\.\d]/i.test(trimmed) || /^invalid/i.test(trimmed);

    if (looksLikeBhashError) {
      return json(
        { success: false, message: "SMS gateway rejected request", gatewayRaw: trimmed },
        502
      );
    }

    return json({
      success: true,
      message: "OTP sent successfully",
      sessionId: otpRow.id,
      gatewayRaw: trimmed,
      smsPhone,
    });
  } catch (e) {
    return json({ success: false, message: "Unexpected error", error: String(e) }, 500);
  }
});

