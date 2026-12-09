import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-app-access-token",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function readAppAccessToken(req: Request): string | null {
  const headerToken = req.headers.get("x-app-access-token")?.trim();
  if (headerToken) return headerToken;

  const auth = req.headers.get("authorization") ?? req.headers.get("Authorization");
  if (!auth || !auth.startsWith("Bearer ")) return null;
  const token = auth.slice("Bearer ".length).trim();
  return token || null;
}

async function authenticateUser(
  supabase: ReturnType<typeof createClient>,
  accessToken: string
): Promise<{ userId: string } | null> {
  const nowIso = new Date().toISOString();
  const { data, error } = await supabase
    .from("app_sessions")
    .select("user_id")
    .eq("access_token", accessToken)
    .gt("expires_at", nowIso)
    .maybeSingle();
  if (error || !data?.user_id) return null;
  return { userId: String(data.user_id) };
}

function razorpayAuthHeader(): string {
  const keyId = Deno.env.get("RAZORPAY_KEY_ID");
  const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
  if (!keyId || !keySecret) {
    throw new Error("Razorpay credentials missing (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET)");
  }
  return `Basic ${btoa(`${keyId}:${keySecret}`)}`;
}

function extractPaymentId(raw: Record<string, unknown>): string | null {
  const payments = raw?.payments;
  if (Array.isArray(payments) && payments.length > 0) {
    const last = payments[payments.length - 1] as { payment_id?: string };
    if (typeof last?.payment_id === "string") return last.payment_id;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ ok: false, message: "Method not allowed" }, 405);

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return json({ ok: false, message: "Supabase env missing" }, 500);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
  const accessToken = readAppAccessToken(req);
  if (!accessToken) return json({ ok: false, message: "Missing bearer token" }, 401);

  const auth = await authenticateUser(supabase, accessToken);
  if (!auth) return json({ ok: false, message: "Invalid session" }, 401);

  try {
    const payload = (await req.json()) as { merchantOrderId?: string };
    const merchantOrderId = String(payload?.merchantOrderId ?? "").trim();
    if (!merchantOrderId) {
      return json({ ok: false, message: "merchantOrderId is required" }, 400);
    }

    const { data: ord, error: ordErr } = await supabase
      .from("razorpay_topup_orders")
      .select("id,user_id,merchant_order_id,razorpay_payment_link_id,status,credited_at")
      .eq("merchant_order_id", merchantOrderId)
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (ordErr || !ord) {
      return json({ ok: false, message: "Order not found" }, 404);
    }

    if (ord.credited_at) {
      return json({
        ok: true,
        state: "PAID",
        credited: true,
      });
    }

    if (!ord.razorpay_payment_link_id) {
      return json({ ok: false, message: "Payment link missing for order" }, 400);
    }

    const statusRes = await fetch(
      `https://api.razorpay.com/v1/payment_links/${encodeURIComponent(ord.razorpay_payment_link_id)}`,
      {
        method: "GET",
        headers: {
          Authorization: razorpayAuthHeader(),
        },
      }
    );

    const rawText = await statusRes.text();
    let raw: Record<string, unknown> = {};
    try {
      raw = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      raw = { raw: rawText.slice(0, 500) };
    }

    if (!statusRes.ok) {
      await supabase
        .from("razorpay_topup_orders")
        .update({ status: "STATUS_FAILED", response_json: raw })
        .eq("merchant_order_id", merchantOrderId);
      return json({ ok: false, message: "Razorpay status check failed", raw }, 502);
    }

    const state = String(raw?.status ?? "unknown").toUpperCase();
    const paymentId = extractPaymentId(raw);

    const { data: finalizeResult, error: finalizeErr } = await supabase.rpc(
      "finalize_razorpay_topup",
      {
        p_merchant_order_id: merchantOrderId,
        p_provider_state: String(raw?.status ?? "unknown"),
        p_response: raw,
        p_razorpay_payment_id: paymentId,
      }
    );

    if (finalizeErr) {
      return json({ ok: false, message: finalizeErr.message }, 500);
    }

    return json({
      ok: true,
      state,
      credited: Boolean((finalizeResult as { credited?: boolean })?.credited),
      alreadyCredited: Boolean((finalizeResult as { alreadyCredited?: boolean })?.alreadyCredited),
      balanceInr: (finalizeResult as { balanceInr?: number })?.balanceInr,
      creditedInr: (finalizeResult as { creditedInr?: number })?.creditedInr,
      raw,
    });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    return json({ ok: false, message: detail, error: detail }, 500);
  }
});
