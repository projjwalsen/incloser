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
    const payload = (await req.json()) as { packageId?: string };
    const packageId = String(payload?.packageId ?? "").trim();
    if (!packageId) return json({ ok: false, message: "packageId is required" }, 400);

    const { data: pkg, error: pkgError } = await supabase
      .from("wallet_topup_packages")
      .select("id,title,amount_inr,bonus_inr,is_active")
      .eq("id", packageId)
      .eq("is_active", true)
      .maybeSingle();
    if (pkgError || !pkg) return json({ ok: false, message: "Top-up package not found" }, 404);

    // Razorpay reference_id max length is 40 chars.
    const merchantOrderId = `ic${crypto.randomUUID().replace(/-/g, "")}`;
    const amountInr = Number(pkg.amount_inr ?? 0);
    const amountPaise = Math.round(amountInr * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      return json({ ok: false, message: "Invalid package amount" }, 400);
    }

    const { error: insertErr } = await supabase.from("razorpay_topup_orders").insert({
      user_id: auth.userId,
      package_id: pkg.id,
      merchant_order_id: merchantOrderId,
      amount_inr: amountInr,
      status: "CREATED",
    });
    if (insertErr) {
      return json({ ok: false, message: "Could not create top-up order" }, 500);
    }

    const expireBy = Math.floor(Date.now() / 1000) + 20 * 60;

    // Razorpay only accepts http/https callback URLs (not custom app schemes).
    // Deep-link callbacks are optional; the app already polls payment-link status.
    const callbackUrl = Deno.env.get("APP_RAZORPAY_CALLBACK_URL")?.trim() ?? "";
    const paymentLinkBody: Record<string, unknown> = {
      amount: amountPaise,
      currency: "INR",
      accept_partial: false,
      reference_id: merchantOrderId,
      description: `Wallet top-up ${pkg.title}`,
      expire_by: expireBy,
      notify: { sms: false, email: false },
      reminder_enable: false,
      notes: {
        user_id: auth.userId,
        package_id: String(pkg.id),
        purpose: "wallet_topup",
      },
    };
    if (/^https?:\/\//i.test(callbackUrl)) {
      paymentLinkBody.callback_url = callbackUrl.includes("?")
        ? `${callbackUrl}&merchantOrderId=${encodeURIComponent(merchantOrderId)}`
        : `${callbackUrl}?merchantOrderId=${encodeURIComponent(merchantOrderId)}`;
      paymentLinkBody.callback_method = "get";
    }

    const createRes = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: razorpayAuthHeader(),
      },
      body: JSON.stringify(paymentLinkBody),
    });

    const rawText = await createRes.text();
    let raw: Record<string, unknown> = {};
    try {
      raw = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      raw = { raw: rawText.slice(0, 500) };
    }

    if (!createRes.ok) {
      await supabase
        .from("razorpay_topup_orders")
        .update({
          status: "CREATE_FAILED",
          response_json: raw,
        })
        .eq("merchant_order_id", merchantOrderId);
      const detail =
        (typeof raw?.error === "object" &&
          raw.error &&
          typeof (raw.error as { description?: string }).description === "string" &&
          (raw.error as { description: string }).description) ||
        (typeof raw?.description === "string" && raw.description) ||
        "Razorpay create payment failed";
      return json({ ok: false, message: detail, raw }, 502);
    }

    const checkoutUrl =
      (typeof raw?.short_url === "string" && raw.short_url) ||
      (typeof (raw as { shortUrl?: string })?.shortUrl === "string" &&
        (raw as { shortUrl: string }).shortUrl) ||
      null;
    const paymentLinkId = typeof raw?.id === "string" ? raw.id : null;

    if (!checkoutUrl || !paymentLinkId) {
      await supabase
        .from("razorpay_topup_orders")
        .update({
          status: "CREATE_FAILED",
          response_json: raw,
        })
        .eq("merchant_order_id", merchantOrderId);
      return json({ ok: false, message: "Razorpay checkout URL missing", raw }, 502);
    }

    await supabase
      .from("razorpay_topup_orders")
      .update({
        status: "PAYMENT_LINK_CREATED",
        razorpay_payment_link_id: paymentLinkId,
        response_json: raw,
      })
      .eq("merchant_order_id", merchantOrderId);

    return json({
      ok: true,
      merchantOrderId,
      checkoutUrl,
      paymentLinkId,
      amountInr,
      packageTitle: pkg.title,
    });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    return json({ ok: false, message: detail, error: detail }, 500);
  }
});
