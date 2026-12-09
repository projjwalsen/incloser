import { env } from "../config/env";

type JsonRecord = Record<string, unknown>;

export type CreateRazorpayPaymentResult = {
  ok: boolean;
  message?: string;
  merchantOrderId?: string;
  checkoutUrl?: string;
  paymentLinkId?: string;
  amountInr?: number;
  packageTitle?: string;
};

export type CheckRazorpayPaymentStatusResult = {
  ok: boolean;
  message?: string;
  state?: string;
  credited?: boolean;
  alreadyCredited?: boolean;
  balanceInr?: number;
  creditedInr?: number;
};

async function postEdge(
  functionSlug: "razorpay-create-payment" | "razorpay-check-status",
  accessToken: string,
  body: JsonRecord
): Promise<JsonRecord> {
  const base = env.supabaseUrl?.replace(/\/$/, "");
  const anonKey = env.supabaseAnonKey;

  if (!base || !anonKey) {
    return {
      ok: false,
      message:
        "Supabase is not configured. Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.",
    };
  }

  const res = await fetch(`${base}/functions/v1/${functionSlug}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      "x-app-access-token": accessToken,
    },
    body: JSON.stringify(body),
  });

  const data = (await res.json().catch(() => ({}))) as JsonRecord;
  if (!res.ok && data.ok !== true) {
    const message =
      typeof data.message === "string"
        ? data.message
        : typeof data.error === "string"
          ? data.error
          : `Request failed (${res.status})`;
    return {
      ok: false,
      message,
      ...data,
    };
  }
  return data;
}

export async function createRazorpayTopupPayment(
  accessToken: string,
  packageId: string
): Promise<CreateRazorpayPaymentResult> {
  const data = await postEdge("razorpay-create-payment", accessToken, { packageId });
  return {
    ok: Boolean(data.ok),
    message: typeof data.message === "string" ? data.message : undefined,
    merchantOrderId:
      typeof data.merchantOrderId === "string" ? data.merchantOrderId : undefined,
    checkoutUrl: typeof data.checkoutUrl === "string" ? data.checkoutUrl : undefined,
    paymentLinkId:
      typeof data.paymentLinkId === "string" ? data.paymentLinkId : undefined,
    amountInr: data.amountInr != null ? Number(data.amountInr) : undefined,
    packageTitle: typeof data.packageTitle === "string" ? data.packageTitle : undefined,
  };
}

export async function checkRazorpayTopupStatus(
  accessToken: string,
  merchantOrderId: string
): Promise<CheckRazorpayPaymentStatusResult> {
  const data = await postEdge("razorpay-check-status", accessToken, { merchantOrderId });
  return {
    ok: Boolean(data.ok),
    message: typeof data.message === "string" ? data.message : undefined,
    state: typeof data.state === "string" ? data.state : undefined,
    credited: Boolean(data.credited),
    alreadyCredited: Boolean(data.alreadyCredited),
    balanceInr: data.balanceInr != null ? Number(data.balanceInr) : undefined,
    creditedInr: data.creditedInr != null ? Number(data.creditedInr) : undefined,
  };
}
