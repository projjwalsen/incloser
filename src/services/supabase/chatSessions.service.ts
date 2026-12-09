import { getSupabase } from "../../lib/supabase";
import {
  endAllRingingChatsForReceiver,
  getLatestRingingChatForReceiver,
} from "./incomingSignaling.service";

export type ChatSessionStatus =
  | "ringing"
  | "connecting"
  | "active"
  | "ended"
  | "cancelled"
  | "missed";

export type ChatSessionRow = {
  id: string;
  caller_user_id: string;
  receiver_user_id: string;
  status: ChatSessionStatus;
  text_unlocked: boolean;
  timer_started_at: string | null;
  created_at: string;
  updated_at: string;
  connected_at: string | null;
  ended_at: string | null;
};

/** Sessions that should be closed before starting a new chat. */
const OPEN_CHAT_STATUSES: ChatSessionStatus[] = ["ringing", "connecting", "active"];

/** Sessions where the model is already in the chat UI (not merely ringing). */
const ONGOING_CHAT_STATUSES: ChatSessionStatus[] = ["connecting", "active"];

/** End any in-progress chat between the same pair so reconnect can start fresh. */
export async function endOpenChatSessionsBetween(
  callerUserId: string,
  receiverUserId: string
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const endedAt = new Date().toISOString();
  const { error } = await supabase
    .from("chat_sessions")
    .update({ status: "ended", ended_at: endedAt })
    .eq("caller_user_id", callerUserId)
    .eq("receiver_user_id", receiverUserId)
    .in("status", OPEN_CHAT_STATUSES);

  if (error && __DEV__) {
    console.warn("[chatSessions] endOpen:", error.message);
  }
}

/** Model is in an active chat screen (connecting/active), not just ringing. */
export async function getOngoingChatSessionForReceiver(
  receiverUserId: string
): Promise<ChatSessionRow | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("receiver_user_id", receiverUserId)
    .in("status", ONGOING_CHAT_STATUSES)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<ChatSessionRow>();

  if (error) {
    console.warn("[chatSessions] ongoing:", error.message);
    return null;
  }

  return data;
}

/** @deprecated Use getOngoingChatSessionForReceiver — ringing must not block reconnect. */
export async function getActiveChatSessionForReceiver(
  receiverUserId: string
): Promise<ChatSessionRow | null> {
  return getOngoingChatSessionForReceiver(receiverUserId);
}

export async function createChatSession(payload: {
  callerUserId: string;
  receiverUserId: string;
}): Promise<ChatSessionRow> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  await endOpenChatSessionsBetween(payload.callerUserId, payload.receiverUserId);
  await endAllRingingChatsForReceiver(payload.receiverUserId);

  const { data, error } = await supabase
    .from("chat_sessions")
    .insert({
      caller_user_id: payload.callerUserId,
      receiver_user_id: payload.receiverUserId,
      status: "ringing",
    })
    .select("*")
    .single<ChatSessionRow>();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create chat session.");
  }

  return data;
}

export async function getChatSession(sessionId: string): Promise<ChatSessionRow | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle<ChatSessionRow>();

  if (error) {
    console.warn("[chatSessions] get:", error.message);
    return null;
  }

  return data;
}

export async function updateChatSessionStatus(
  sessionId: string,
  status: ChatSessionStatus
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const patch: Record<string, unknown> = { status };
  if (status === "connecting" || status === "active") {
    patch.connected_at = new Date().toISOString();
  }
  if (status === "ended" || status === "cancelled" || status === "missed") {
    patch.ended_at = new Date().toISOString();
  }

  const { error } = await supabase
    .from("chat_sessions")
    .update(patch)
    .eq("id", sessionId);

  if (error) {
    throw new Error(error.message || "Failed to update chat session.");
  }
}

export async function unlockChatTextSession(
  sessionId: string
): Promise<ChatSessionRow | null> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from("chat_sessions")
    .update({
      text_unlocked: true,
      timer_started_at: now,
      status: "active",
      connected_at: now,
    })
    .eq("id", sessionId)
    .select("*")
    .maybeSingle<ChatSessionRow>();

  if (error) {
    throw new Error(error.message || "Failed to unlock chat.");
  }

  return data;
}

export async function getRingingChatForReceiver(
  receiverUserId: string
): Promise<ChatSessionRow | null> {
  const row = await getLatestRingingChatForReceiver(receiverUserId);
  return row as ChatSessionRow | null;
}
