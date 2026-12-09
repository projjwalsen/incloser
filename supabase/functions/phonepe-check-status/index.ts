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

function extractState(raw: any): string {
  return (
    raw?.state ??
    raw?.status ??
    raw?.data?.state ??
    raw?.data?.status ??
    raw?.data?.paymentDetails?.[0]?.state ??
    "UNKNOWN"
  );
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
      .from("phonepe_topup_orders")
      .select("id,user_id,merchant_order_id,status,credited_at")
      .eq("merchant_order_id", merchantOrderId)
      .eq("user_id", auth.userId)
      .maybeSingle();
    if (ordErr || !ord) {
      return json({ ok: false, message: "Order not found" }, 404);
    }

    if (ord.credited_at) {
      return json({
        ok: true,
        state: "COMPLETED",
        credited: true,
      });
    }

    const phonePeBase =
      Deno.env.get("PHONEPE_API_BASE") ?? "https://api-preprod.phonepe.com/apis/pg-sandbox";
    const phonePeToken = await getPhonePeAccessToken();
    const statusRes = await fetch(
      `${phonePeBase}/checkout/v2/order/${encodeURIComponent(merchantOrderId)}/status`,
      {
        method: "GET",
        headers: {
          Authorization: `O-Bearer ${phonePeToken}`,
        },
      }
    );
    const raw = await statusRes.json().catch(() => ({}));

    if (!statusRes.ok) {
      await supabase
        .from("phonepe_topup_orders")
        .update({ status: "STATUS_FAILED", response_json: raw })
        .eq("merchant_order_id", merchantOrderId);
      return json({ ok: false, message: "PhonePe status check failed", raw }, 502);
    }

    const state = String(extractState(raw)).toUpperCase();
    const { data: finalizeResult, error: finalizeErr } = await supabase.rpc(
      "finalize_phonepe_topup",
      {
        p_merchant_order_id: merchantOrderId,
        p_provider_state: state,
        p_response: raw,
      }
    );

    if (finalizeErr) {
      return json({ ok: false, message: finalizeErr.message }, 500);
    }

    return json({
      ok: true,
      state,
      credited: Boolean((finalizeResult as any)?.credited),
      alreadyCredited: Boolean((finalizeResult as any)?.alreadyCredited),
      balanceInr: (finalizeResult as any)?.balanceInr,
      creditedInr: (finalizeResult as any)?.creditedInr,
      raw,
    });
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    return json({ ok: false, message: detail, error: detail }, 500);
  }
});

