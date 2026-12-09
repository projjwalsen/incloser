import { requireSupabase } from "../../lib/supabase";

export type SessionHistoryItem = {
  id: string;
  sessionKind: "call" | "chat";
  mode: "voice" | "video" | "text";
  status: string;
  peerUserId: string;
  peerName: string;
  peerAvatarId: string | null;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  amountInr: number;
};

function mapSessionHistoryRow(row: Record<string, unknown>): SessionHistoryItem {
  const sessionKind = row.session_kind === "chat" ? "chat" : "call";
  const modeRaw = String(row.mode ?? "voice");
  const mode =
    modeRaw === "text" ? "text" : modeRaw === "video" ? "video" : "voice";

  return {
    id: String(row.id),
    sessionKind,
    mode,
    status: String(row.status ?? "ended"),
    peerUserId: String(row.peer_user_id ?? ""),
    peerName: String(row.peer_name ?? "User"),
    peerAvatarId:
      row.peer_avatar_id != null ? String(row.peer_avatar_id) : null,
    startedAt: String(row.started_at ?? ""),
    endedAt: String(row.ended_at ?? ""),
    durationSeconds: Number(row.duration_seconds ?? 0),
    amountInr: Number(row.amount_inr ?? 0),
  };
}

export async function listSessionHistory(
  userId: string,
  limit = 50,
  offset = 0
): Promise<SessionHistoryItem[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("list_session_history_public", {
    p_user_id: userId,
    p_limit: limit,
    p_offset: offset,
  });

  if (error) {
    throw new Error(error.message);
  }

  if (!Array.isArray(data)) return [];
  return data.map((row) => mapSessionHistoryRow(row as Record<string, unknown>));
}

export type SessionHistorySection = {
  dateLabel: string;
  data: SessionHistoryItem[];
};

export function groupSessionHistoryByDate(
  items: SessionHistoryItem[]
): SessionHistorySection[] {
  const sections = new Map<string, SessionHistoryItem[]>();

  for (const item of items) {
    const date = new Date(item.startedAt);
    const key = Number.isNaN(date.getTime())
      ? "Unknown"
      : date.toLocaleDateString([], {
          month: "short",
          day: "numeric",
          year: "numeric",
        });
    const bucket = sections.get(key) ?? [];
    bucket.push(item);
    sections.set(key, bucket);
  }

  return Array.from(sections.entries()).map(([dateLabel, data]) => ({
    dateLabel,
    data,
  }));
}
