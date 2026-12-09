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

async function getPhonePeAccessToken() {
  const authUrl =
    Deno.env.get("PHONEPE_AUTH_URL") ??
    "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token";
  const clientId = Deno.env.get("PHONEPE_CLIENT_ID");
  const clientSecret = Deno.env.get("PHONEPE_CLIENT_SECRET");
  const clientVersion = Deno.env.get("PHONEPE_CLIENT_VERSION") ?? "1";

  if (!clientId || !clientSecret) {
    throw new Error("PhonePe credentials missing");
  }

  const body = new URLSearchParams();
  body.set("client_id", clientId);
  body.set("client_secret", clientSecret);
  body.set("client_version", clientVersion);
  body.set("grant_type", "client_credentials");

  const res = await fetch(authUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const rawText = await res.text();
  let raw: Record<string, unknown> = {};
  try {
    raw = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    raw = {};
  }
  if (!res.ok) {
    const detail =
      (typeof raw?.message === "string" && raw.message) ||
      (typeof raw?.error === "string" && raw.error) ||
      rawText.slice(0, 200) ||
      "Unknown auth error";
    throw new Error(`PhonePe auth failed (${res.status}): ${detail}`);
  }

  const token =
    (typeof raw?.access_token === "string" && raw.access_token) ||
    (typeof raw?.data?.access_token === "string" && raw.data.access_token) ||
    (typeof raw?.token === "string" && raw.token) ||
    null;
  if (!token) throw new Error("PhonePe auth token missing in response");
  return token;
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

    const merchantOrderId = `INCLOSER-${crypto.randomUUID()}`;
    const amountInr = Number(pkg.amount_inr ?? 0);
    const amountPaise = Math.round(amountInr * 100);
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      return json({ ok: false, message: "Invalid package amount" }, 400);
    }

    const { error: insertErr } = await supabase.from("phonepe_topup_orders").insert({
      user_id: auth.userId,
      package_id: pkg.id,
      merchant_order_id: merchantOrderId,
      amount_inr: amountInr,
      status: "CREATED",
    });
    if (insertErr) {
      return json({ ok: false, message: "Could not create top-up order" }, 500);
    }

    const phonePeBase =
      Deno.env.get("PHONEPE_API_BASE") ?? "https://api-preprod.phonepe.com/apis/pg-sandbox";
    const redirectBase =
      Deno.env.get("APP_PHONEPE_REDIRECT_URL") ??
      "incloser://wallet/topup-result";
    const redirectUrl = `${redirectBase}?merchantOrderId=${encodeURIComponent(merchantOrderId)}`;

    const phonePeToken = await getPhonePeAccessToken();
    const createRes = await fetch(`${phonePeBase}/checkout/v2/pay`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `O-Bearer ${phonePeToken}`,
      },
      body: JSON.stringify({
        merchantOrderId,
        amount: amountPaise,
        expireAfter: 1200,
        metaInfo: { udf1: auth.userId, udf2: String(pkg.id), udf3: "wallet_topup" },
        paymentFlow: {
          type: "PG_CHECKOUT",
          message: `Wallet top-up ${pkg.title}`,
          merchantUrls: {
            redirectUrl,
          },
        },
      }),
    });

    const raw = await createRes.json().catch(() => ({}));
    if (!createRes.ok) {
      await supabase
        .from("phonepe_topup_orders")
        .update({
          status: "CREATE_FAILED",
          response_json: raw,
        })
        .eq("merchant_order_id", merchantOrderId);
      return json({ ok: false, message: "PhonePe create payment failed", raw }, 502);
    }

    const checkoutUrl =
      (typeof raw?.redirectUrl === "string" && raw.redirectUrl) ||
      (typeof raw?.data?.redirectUrl === "string" && raw.data.redirectUrl) ||
      (typeof raw?.data?.instrumentResponse?.redirectInfo?.url === "string" &&
        raw.data.instrumentResponse.redirectInfo.url) ||
      null;

    if (!checkoutUrl) {
      await supabase
        .from("phonepe_topup_orders")
        .update({
          status: "CREATE_FAILED",
          response_json: raw,
        })
        .eq("merchant_order_id", merchantOrderId);
      return json({ ok: false, message: "PhonePe checkout URL missing", raw }, 502);
    }

    await supabase
      .from("phonepe_topup_orders")
      .update({
        status: "PAYMENT_LINK_CREATED",
        phonepe_order_id:
          typeof raw?.orderId === "string" ? raw.orderId : raw?.data?.orderId ?? null,
        response_json: raw,
      })
      .eq("merchant_order_id", merchantOrderId);

    return json({
      ok: true,
      merchantOrderId,
      checkoutUrl,
      amountInr,
      packageTitle: pkg.title,
    });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    return json({ ok: false, message: detail, error: detail }, 500);
  }
});

