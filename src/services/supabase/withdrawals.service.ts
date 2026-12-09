import { requireSupabase } from "../../lib/supabase";

export type WithdrawalPreview = {
  ok: boolean;
  message?: string;
  amountInr: number;
  balanceInr: number;
  minAmountInr: number;
  hasUpi: boolean;
  agencyId: string | null;
  agencyCode: string | null;
  agencyCommissionPercent: number;
  agencyCommissionInr: number;
  platformChargePercent: number;
  platformChargeInr: number;
  tdsPercent: number;
  tdsThresholdInr: number;
  tdsInr: number;
  fyPaidGrossInr: number;
  netToModelInr: number;
};

export type WithdrawalRequestResult = {
  ok: boolean;
  message?: string;
  withdrawalId?: string;
  amountInr?: number;
  agencyCommissionInr?: number;
  platformChargeInr?: number;
  tdsInr?: number;
  netToModelInr?: number;
  balanceInr?: number;
};

export type ModelWithdrawalRow = {
  id: string;
  amountInr: number;
  agencyCommissionInr: number;
  platformChargeInr: number;
  tdsInr: number;
  netToModelInr: number;
  status: string;
  requestedAt: string;
  upiId: string | null;
};

function asNum(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function mapPreview(row: Record<string, unknown>): WithdrawalPreview {
  return {
    ok: Boolean(row.ok),
    message: typeof row.message === "string" ? row.message : undefined,
    amountInr: asNum(row.amountInr),
    balanceInr: asNum(row.balanceInr),
    minAmountInr: asNum(row.minAmountInr, 500),
    hasUpi: Boolean(row.hasUpi),
    agencyId: (row.agencyId as string | null) ?? null,
    agencyCode: (row.agencyCode as string | null) ?? null,
    agencyCommissionPercent: asNum(row.agencyCommissionPercent),
    agencyCommissionInr: asNum(row.agencyCommissionInr),
    platformChargePercent: asNum(row.platformChargePercent),
    platformChargeInr: asNum(row.platformChargeInr),
    tdsPercent: asNum(row.tdsPercent),
    tdsThresholdInr: asNum(row.tdsThresholdInr, 30000),
    tdsInr: asNum(row.tdsInr),
    fyPaidGrossInr: asNum(row.fyPaidGrossInr),
    netToModelInr: asNum(row.netToModelInr),
  };
}

export async function previewModelWithdrawal(
  userId: string,
  amountInr: number
): Promise<WithdrawalPreview> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("preview_model_withdrawal", {
    p_user_id: userId,
    p_amount_inr: amountInr,
  });
  if (error) {
    throw new Error(error.message || "Failed to preview withdrawal.");
  }
  return mapPreview((data ?? {}) as Record<string, unknown>);
}

export async function requestModelWithdrawal(
  userId: string,
  amountInr: number
): Promise<WithdrawalRequestResult> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("request_model_withdrawal", {
    p_user_id: userId,
    p_amount_inr: amountInr,
  });
  if (error) {
    throw new Error(error.message || "Failed to request withdrawal.");
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    ok: Boolean(row.ok),
    message: typeof row.message === "string" ? row.message : undefined,
    withdrawalId: typeof row.withdrawalId === "string" ? row.withdrawalId : undefined,
    amountInr: row.amountInr != null ? asNum(row.amountInr) : undefined,
    agencyCommissionInr: row.agencyCommissionInr != null ? asNum(row.agencyCommissionInr) : undefined,
    platformChargeInr: row.platformChargeInr != null ? asNum(row.platformChargeInr) : undefined,
    tdsInr: row.tdsInr != null ? asNum(row.tdsInr) : undefined,
    netToModelInr: row.netToModelInr != null ? asNum(row.netToModelInr) : undefined,
    balanceInr: row.balanceInr != null ? asNum(row.balanceInr) : undefined,
  };
}

export async function listModelWithdrawals(userId: string): Promise<ModelWithdrawalRow[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("list_model_withdrawals_public", {
    p_user_id: userId,
  });
  if (error) {
    throw new Error(error.message || "Failed to load withdrawals.");
  }
  const rows = Array.isArray(data) ? data : [];
  return rows.map((raw) => {
    const row = raw as Record<string, unknown>;
    return {
      id: String(row.id ?? ""),
      amountInr: asNum(row.amountInr),
      agencyCommissionInr: asNum(row.agencyCommissionInr),
      platformChargeInr: asNum(row.platformChargeInr),
      tdsInr: asNum(row.tdsInr),
      netToModelInr: asNum(row.netToModelInr),
      status: String(row.status ?? "pending"),
      requestedAt: String(row.requestedAt ?? ""),
      upiId: (row.upiId as string | null) ?? null,
    };
  });
}
