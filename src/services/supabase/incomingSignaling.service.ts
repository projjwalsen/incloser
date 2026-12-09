import { getSupabase } from "../../lib/supabase";

export type RingingCallRow = {
  id: string;
  channel_name: string;
  caller_user_id: string;
  receiver_user_id: string;
  call_type: "voice" | "video";
  status: string;
  created_at: string;
};

export type RingingChatRow = {
  id: string;
  caller_user_id: string;
  receiver_user_id: string;
  status: string;
  created_at: string;
};

/**
 * Latest ringing row for a receiver. Uses limit(1) — NOT maybeSingle — so stale
 * duplicate ringing rows do not break signaling.
 */
export async function getLatestRingingCallForReceiver(
  receiverUserId: string
): Promise<RingingCallRow | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("call_sessions")
    .select("*")
    .eq("receiver_user_id", receiverUserId)
    .eq("status", "ringing")
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    if (__DEV__) {
      console.warn("[signaling] ringing call:", error.message);
    }
    return null;
  }

  const row = data?.[0] as RingingCallRow | undefined;
  return row ?? null;
}

export async function getLatestRingingChatForReceiver(
  receiverUserId: string
): Promise<RingingChatRow | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("chat_sessions")
    .select("*")
    .eq("receiver_user_id", receiverUserId)
    .eq("status", "ringing")
    .order("created_at", { ascending: false })
    .limit(1);

  if (error) {
    if (__DEV__) {
      console.warn("[signaling] ringing chat:", error.message);
    }
    return null;
  }

  const row = data?.[0] as RingingChatRow | undefined;
  return row ?? null;
}

/** Clear orphan ringing rows before creating a new session. */
export async function endAllRingingCallsForReceiver(
  receiverUserId: string
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const endedAt = new Date().toISOString();
  const { error } = await supabase
    .from("call_sessions")
    .update({ status: "ended", ended_at: endedAt })
    .eq("receiver_user_id", receiverUserId)
    .eq("status", "ringing");

  if (error && __DEV__) {
    console.warn("[signaling] end ringing calls:", error.message);
  }
}

export async function endAllRingingChatsForReceiver(
  receiverUserId: string
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const endedAt = new Date().toISOString();
  const { error } = await supabase
    .from("chat_sessions")
    .update({ status: "ended", ended_at: endedAt })
    .eq("receiver_user_id", receiverUserId)
    .eq("status", "ringing");

  if (error && __DEV__) {
    console.warn("[signaling] end ringing chats:", error.message);
  }
}
