import { getSupabase } from "../../lib/supabase";
import {
  endAllRingingCallsForReceiver,
  getLatestRingingCallForReceiver,
} from "./incomingSignaling.service";

export type CallSessionStatus =
  | "ringing"
  | "connecting"
  | "active"
  | "ended"
  | "cancelled"
  | "missed";

export type CallSessionRow = {
  id: string;
  channel_name: string;
  caller_user_id: string;
  receiver_user_id: string;
  call_type: "voice" | "video";
  status: CallSessionStatus;
  created_at: string;
  updated_at: string;
  connected_at: string | null;
  ended_at: string | null;
};

function randomChannelName(): string {
  const part = Math.random().toString(36).slice(2, 10);
  return `incloser_${Date.now()}_${part}`;
}

const OPEN_CALL_STATUSES: CallSessionStatus[] = ["ringing", "connecting", "active"];
const ONGOING_CALL_STATUSES: CallSessionStatus[] = ["connecting", "active"];

/** End stale call sessions between the same pair before placing a new call. */
export async function endOpenCallSessionsBetween(
  callerUserId: string,
  receiverUserId: string
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const endedAt = new Date().toISOString();
  const { error } = await supabase
    .from("call_sessions")
    .update({ status: "ended", ended_at: endedAt })
    .eq("caller_user_id", callerUserId)
    .eq("receiver_user_id", receiverUserId)
    .in("status", OPEN_CALL_STATUSES);

  if (error && __DEV__) {
    console.warn("[callSessions] endOpen:", error.message);
  }
}

/** Model is in call UI (connecting/active), not merely ringing. */
export async function getOngoingCallSessionForReceiver(
  receiverUserId: string
): Promise<CallSessionRow | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("call_sessions")
    .select("*")
    .eq("receiver_user_id", receiverUserId)
    .in("status", ONGOING_CALL_STATUSES)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<CallSessionRow>();

  if (error) {
    console.warn("[callSessions] ongoing:", error.message);
    return null;
  }

  return data;
}

export async function createCallSession(payload: {
  callerUserId: string;
  receiverUserId: string;
  callType: "voice" | "video";
}): Promise<CallSessionRow> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  await endOpenCallSessionsBetween(payload.callerUserId, payload.receiverUserId);
  await endAllRingingCallsForReceiver(payload.receiverUserId);

  const { data, error } = await supabase
    .from("call_sessions")
    .insert({
      channel_name: randomChannelName(),
      caller_user_id: payload.callerUserId,
      receiver_user_id: payload.receiverUserId,
      call_type: payload.callType,
      status: "ringing",
    })
    .select("*")
    .single<CallSessionRow>();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create call session.");
  }

  return data;
}

export async function getCallSession(sessionId: string): Promise<CallSessionRow | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("call_sessions")
    .select("*")
    .eq("id", sessionId)
    .maybeSingle<CallSessionRow>();

  if (error) {
    console.warn("[callSessions] get:", error.message);
    return null;
  }

  return data;
}

/** Upgrade an active voice session to video (same channel, reconnect after prep). */
export async function upgradeCallSessionToVideo(sessionId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const nowIso = new Date().toISOString();
  const { error } = await supabase
    .from("call_sessions")
    .update({
      call_type: "video",
      status: "connecting",
      ended_at: null,
      voice_to_video_at: nowIso,
    })
    .eq("id", sessionId);

  if (error) {
    throw new Error(error.message || "Failed to upgrade call to video.");
  }
}

export async function updateCallSessionStatus(
  sessionId: string,
  status: CallSessionStatus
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

  const { data, error } = await supabase
    .from("call_sessions")
    .update(patch)
    .eq("id", sessionId)
    .select("id,status,receiver_user_id")
    .maybeSingle<{
      id: string;
      status: CallSessionStatus;
      receiver_user_id: string;
    }>();

  if (error) {
    throw new Error(error.message || "Failed to update call session.");
  }

  if (!data && __DEV__) {
    console.warn("[callSessions] updateCallSessionStatus: no row updated for", sessionId);
  }
}

export async function getRingingCallForReceiver(
  receiverUserId: string
): Promise<CallSessionRow | null> {
  const row = await getLatestRingingCallForReceiver(receiverUserId);
  return row as CallSessionRow | null;
}

export async function getCallerProfileForSession(callerUserId: string): Promise<{
  nickname: string | null;
  avatar_url: string | null;
} | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data } = await supabase
    .from("profiles")
    .select("nickname,avatar_url")
    .eq("user_id", callerUserId)
    .maybeSingle<{ nickname: string | null; avatar_url: string | null }>();

  return data ?? null;
}
