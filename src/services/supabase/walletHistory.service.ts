import { requireSupabase } from "../../lib/supabase";

export type MaleTransactionItem = {
  id: string;
  occurredAt: string;
  kind: string;
  title: string;
  subtitle: string;
  amountInr: number;
  direction: "credit" | "debit";
};

export type ModelLedgerFilterMode = "all" | "video" | "voice" | "chat" | "prize";

export type ModelLedgerItem = {
  id: string;
  occurredAt: string;
  filterMode: ModelLedgerFilterMode;
  title: string;
  peerName: string;
  durationMinutes: number;
  sessionId: string | null;
  amountInr: number;
  /** Prize / bonus reason from admin credit. */
  subtitle?: string | null;
};

export type ModelLedgerSummary = {
  totalTalktimeMinutes: number;
  redeemableBalanceInr: number;
  /** Lifetime admin prize / bonus credits (INR). */
  totalPrizeMoneyInr: number;
};

function mapMaleTransaction(row: Record<string, unknown>): MaleTransactionItem {
  return {
    id: String(row.id),
    occurredAt: String(row.occurred_at ?? ""),
    kind: String(row.kind ?? ""),
    title: String(row.title ?? ""),
    subtitle: String(row.subtitle ?? ""),
    amountInr: Number(row.amount_inr ?? 0),
    direction: row.direction === "credit" ? "credit" : "debit",
  };
}

function mapModelLedgerRow(row: Record<string, unknown>): ModelLedgerItem {
  const filterRaw = String(row.filter_mode ?? "all");
  const filterMode: ModelLedgerFilterMode =
    filterRaw === "video" ||
    filterRaw === "voice" ||
    filterRaw === "chat" ||
    filterRaw === "prize" ||
    filterRaw === "all"
      ? filterRaw
      : "all";

  return {
    id: String(row.id),
    occurredAt: String(row.occurred_at ?? ""),
    filterMode,
    title: String(row.title ?? "Session earning"),
    peerName: String(row.peer_name ?? "User"),
    durationMinutes: Number(row.duration_minutes ?? 0),
    sessionId: row.session_id != null ? String(row.session_id) : null,
    amountInr: Number(row.amount_inr ?? 0),
    subtitle: row.subtitle != null ? String(row.subtitle) : null,
  };
}

export async function listMaleTransactions(
  userId: string,
  limit = 50,
  offset = 0
): Promise<MaleTransactionItem[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("list_male_transactions_public", {
    p_user_id: userId,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!Array.isArray(data)) return [];
  return data.map((row) => mapMaleTransaction(row as Record<string, unknown>));
}

async function sumPrizeMoneyFromLedger(userId: string): Promise<number> {
  const rows = await listModelLedger(userId, "prize", 500);
  return rows.reduce((sum, row) => sum + row.amountInr, 0);
}

export async function fetchModelLedgerSummary(
  userId: string
): Promise<ModelLedgerSummary> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_model_ledger_summary_public", {
    p_user_id: userId,
  });

  if (error) {
    throw new Error(error.message);
  }

  const row = (data ?? {}) as Record<string, unknown>;
  const talk = Number(row.totalTalktimeMinutes ?? row.total_talktime_minutes ?? 0);
  const balance = Number(row.redeemableBalanceInr ?? row.redeemable_balance_inr ?? 0);
  let prizeTotal = Number(row.totalPrizeMoneyInr ?? row.total_prize_money_inr ?? 0);

  const rpcHasPrizeField =
    row.totalPrizeMoneyInr != null || row.total_prize_money_inr != null;

  // Old DB functions omit totalPrizeMoneyInr; prize lines still appear via list_model_ledger_public.
  if (!rpcHasPrizeField || prizeTotal <= 0) {
    try {
      const fromLedger = await sumPrizeMoneyFromLedger(userId);
      prizeTotal = Math.max(prizeTotal, fromLedger);
    } catch {
      // keep RPC value
    }
  }

  return {
    totalTalktimeMinutes: talk,
    redeemableBalanceInr: balance,
    totalPrizeMoneyInr: prizeTotal,
  };
}

export async function listModelLedger(
  userId: string,
  filter: ModelLedgerFilterMode = "all",
  limit = 50,
  offset = 0
): Promise<ModelLedgerItem[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("list_model_ledger_public", {
    p_user_id: userId,
    p_filter: filter,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!Array.isArray(data)) return [];
  return data.map((row) => mapModelLedgerRow(row as Record<string, unknown>));
}
