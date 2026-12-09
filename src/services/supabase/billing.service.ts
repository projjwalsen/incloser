import { requireSupabase } from "../../lib/supabase";

export type BillingSettings = {
  textRateInrPerMin: number;
  voiceRateInrPerMin: number;
  videoRateInrPerMin: number;
  modelSharePercent: number;
  platformCommissionPercent: number;
  fixedChargeInr: number;
  reserveMinutes: number;
  disconnectMinutes: number;
};

export type WalletTopupPackage = {
  id: string;
  title: string;
  amountInr: number;
  bonusInr: number;
};

const DEFAULT_BILLING: BillingSettings = {
  textRateInrPerMin: 2,
  voiceRateInrPerMin: 5,
  videoRateInrPerMin: 10,
  modelSharePercent: 85,
  platformCommissionPercent: 10,
  fixedChargeInr: 0.5,
  reserveMinutes: 3,
  disconnectMinutes: 1,
};

export type WalletCanStartResult = {
  ok: boolean;
  balanceInr: number;
  rateInrPerMin: number;
  requiredInr: number;
  reserveMinutes: number;
};

export type ChargeMinuteResult = {
  ok: boolean;
  balanceInr?: number;
  rateInrPerMin?: number;
  insufficient?: boolean;
  alreadyCharged?: boolean;
  message?: string;
};

export async function fetchBillingSettings(): Promise<BillingSettings> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_billing_settings_public");
  if (error || !data) {
    if (__DEV__) console.warn("[billing] settings:", error?.message);
    return { ...DEFAULT_BILLING };
  }
  const row = data as Record<string, unknown>;
  return {
    textRateInrPerMin: Number(row.textRateInrPerMin ?? DEFAULT_BILLING.textRateInrPerMin),
    voiceRateInrPerMin: Number(row.voiceRateInrPerMin ?? DEFAULT_BILLING.voiceRateInrPerMin),
    videoRateInrPerMin: Number(row.videoRateInrPerMin ?? DEFAULT_BILLING.videoRateInrPerMin),
    modelSharePercent: Number(row.modelSharePercent ?? DEFAULT_BILLING.modelSharePercent),
    platformCommissionPercent: Number(
      row.platformCommissionPercent ?? DEFAULT_BILLING.platformCommissionPercent
    ),
    fixedChargeInr: Number(row.fixedChargeInr ?? DEFAULT_BILLING.fixedChargeInr),
    reserveMinutes: Number(row.reserveMinutes ?? DEFAULT_BILLING.reserveMinutes),
    disconnectMinutes: Number(row.disconnectMinutes ?? DEFAULT_BILLING.disconnectMinutes),
  };
}

export function formatRateInr(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

export function rateForMode(
  settings: BillingSettings,
  mode: "text" | "voice" | "video"
): number {
  if (mode === "text") return settings.textRateInrPerMin;
  if (mode === "video") return settings.videoRateInrPerMin;
  return settings.voiceRateInrPerMin;
}

export async function fetchWalletBalanceInr(userId: string): Promise<number> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_wallet_balance_public", {
    p_user_id: userId,
  });
  if (error) {
    throw new Error(error.message);
  }
  const row = data as { balanceInr?: number };
  return Number(row?.balanceInr ?? 0);
}

export async function checkWalletCanStartSession(
  userId: string,
  mode: "text" | "voice" | "video"
): Promise<WalletCanStartResult> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("check_wallet_can_start_session", {
    p_user_id: userId,
    p_mode: mode,
  });
  if (error) {
    throw new Error(error.message);
  }
  const row = data as Record<string, unknown>;
  return {
    ok: Boolean(row.ok),
    balanceInr: Number(row.balanceInr ?? 0),
    rateInrPerMin: Number(row.rateInrPerMin ?? 0),
    requiredInr: Number(row.requiredInr ?? 0),
    reserveMinutes: Number(row.reserveMinutes ?? 3),
  };
}

export async function listTopupPackages(): Promise<WalletTopupPackage[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("list_topup_packages_public");
  if (error) {
    throw new Error(error.message);
  }
  const list = (data ?? []) as WalletTopupPackage[];
  return Array.isArray(list) ? list : [];
}

export async function purchaseTopupMock(
  userId: string,
  packageId: string
): Promise<{ ok: boolean; balanceInr?: number; message?: string }> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("purchase_wallet_topup_mock", {
    p_user_id: userId,
    p_package_id: packageId,
  });
  if (error) {
    throw new Error(error.message);
  }
  const row = data as Record<string, unknown>;
  return {
    ok: Boolean(row.ok),
    balanceInr: row.balanceInr != null ? Number(row.balanceInr) : undefined,
    message: typeof row.message === "string" ? row.message : undefined,
  };
}

export async function chargeSessionMinute(
  sessionKind: "call" | "chat",
  sessionId: string,
  callerUserId: string,
  minuteIndex: number
): Promise<ChargeMinuteResult> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("charge_session_minute", {
    p_session_kind: sessionKind,
    p_session_id: sessionId,
    p_caller_user_id: callerUserId,
    p_minute_index: minuteIndex,
  });
  if (error) {
    throw new Error(error.message);
  }
  const row = data as Record<string, unknown>;
  return {
    ok: Boolean(row.ok),
    balanceInr: row.balanceInr != null ? Number(row.balanceInr) : undefined,
    rateInrPerMin: row.rateInrPerMin != null ? Number(row.rateInrPerMin) : undefined,
    insufficient: Boolean(row.insufficient),
    alreadyCharged: Boolean(row.alreadyCharged),
    message: typeof row.message === "string" ? row.message : undefined,
  };
}

export type FinalizeBillingResult = {
  ok: boolean;
  alreadyFinalized?: boolean;
  mode?: string;
  /** True if a voice call was upgraded to video. */
  upgraded?: boolean;
  durationSeconds?: number;
  voiceSeconds?: number;
  videoSeconds?: number;

  // Model (floor minutes — what the receiver actually earned)
  modelMinutes?: number;
  modelEarningInr?: number;
  modelVoiceMinutes?: number;
  modelVideoMinutes?: number;
  modelVoiceInr?: number;
  modelVideoInr?: number;
  sharePercent?: number;
  rateInrPerMin?: number;
  voiceRateInrPerMin?: number;
  videoRateInrPerMin?: number;

  // Caller (ceiling minutes — what the male was actually debited)
  callerChargedMinutes?: number;
  callerTotalDebitedInr?: number;
  callerVoiceMinutes?: number;
  callerVideoMinutes?: number;
  callerVoiceInr?: number;
  callerVideoInr?: number;

  message?: string;
};

function numOrUndef(v: unknown): number | undefined {
  return v != null ? Number(v) : undefined;
}

export async function finalizeSessionBilling(
  sessionKind: "call" | "chat",
  sessionId: string
): Promise<FinalizeBillingResult> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("finalize_session_billing", {
    p_session_kind: sessionKind,
    p_session_id: sessionId,
  });
  if (error) {
    if (__DEV__) console.warn("[billing] finalize:", error.message);
    return { ok: false, message: error.message };
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    ok: Boolean(row.ok),
    alreadyFinalized: Boolean(row.alreadyFinalized),
    mode: typeof row.mode === "string" ? row.mode : undefined,
    upgraded: Boolean(row.upgraded),
    durationSeconds: numOrUndef(row.durationSeconds),
    voiceSeconds: numOrUndef(row.voiceSeconds),
    videoSeconds: numOrUndef(row.videoSeconds),

    modelMinutes: numOrUndef(row.modelMinutes),
    modelEarningInr: numOrUndef(row.modelEarningInr),
    modelVoiceMinutes: numOrUndef(row.modelVoiceMinutes),
    modelVideoMinutes: numOrUndef(row.modelVideoMinutes),
    modelVoiceInr: numOrUndef(row.modelVoiceInr),
    modelVideoInr: numOrUndef(row.modelVideoInr),
    sharePercent: numOrUndef(row.sharePercent),
    rateInrPerMin: numOrUndef(row.rateInrPerMin),
    voiceRateInrPerMin: numOrUndef(row.voiceRateInrPerMin),
    videoRateInrPerMin: numOrUndef(row.videoRateInrPerMin),

    callerChargedMinutes: numOrUndef(row.callerChargedMinutes),
    callerTotalDebitedInr: numOrUndef(row.callerTotalDebitedInr),
    callerVoiceMinutes: numOrUndef(row.callerVoiceMinutes),
    callerVideoMinutes: numOrUndef(row.callerVideoMinutes),
    callerVoiceInr: numOrUndef(row.callerVoiceInr),
    callerVideoInr: numOrUndef(row.callerVideoInr),

    message: typeof row.message === "string" ? row.message : undefined,
  };
}

export const INSUFFICIENT_BALANCE_MESSAGE =
  "You have not enough balance please add fund";
