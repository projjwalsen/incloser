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

export type ModelLedgerItem = {
  id: string;
  occurredAt: string;
  filterMode: "all" | "video" | "voice" | "chat";
  title: string;
  peerName: string;
  durationMinutes: number;
  sessionId: string | null;
  amountInr: number;
};

export type ModelLedgerSummary = {
  totalTalktimeMinutes: number;
  redeemableBalanceInr: number;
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
  const filterMode =
    filterRaw === "video" ||
    filterRaw === "voice" ||
    filterRaw === "chat" ||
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
  return {
    totalTalktimeMinutes: Number(row.totalTalktimeMinutes ?? 0),
    redeemableBalanceInr: Number(row.redeemableBalanceInr ?? 0),
  };
}

export async function listModelLedger(
  userId: string,
  filter: "all" | "video" | "voice" | "chat" = "all",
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
