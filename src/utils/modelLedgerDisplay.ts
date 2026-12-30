import type { ModelLedgerItem } from "../services/supabase/walletHistory.service";

export function modelLedgerLineTitle(item: ModelLedgerItem): string {
  if (item.filterMode === "prize") {
    return item.title;
  }
  return `${item.title} with ${item.peerName}`;
}

export function modelLedgerLineMeta(item: ModelLedgerItem, formatTime: (iso: string) => string): string {
  if (item.filterMode === "prize") {
    const note = item.subtitle?.trim() || "Bonus credit";
    return `${note} · ${formatTime(item.occurredAt)}`;
  }
  const duration =
    item.durationMinutes > 0
      ? `${item.durationMinutes} min`
      : item.sessionId
        ? `Session ${item.sessionId.slice(0, 8)}`
        : "—";
  return `${duration} · ${formatTime(item.occurredAt)}`;
}