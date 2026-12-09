import { getSupabase } from "../../lib/supabase";
import type { ChatSessionRow } from "./chatSessions.service";
import { unlockChatTextSession } from "./chatSessions.service";

export type ChatMessageRow = {
  id: string;
  session_id: string;
  sender_user_id: string;
  message_type: "text" | "voice";
  body: string | null;
  audio_url: string | null;
  created_at: string;
};

export async function fetchChatMessages(sessionId: string): Promise<ChatMessageRow[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from("chat_messages")
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: true });

  if (error) {
    console.warn("[chatMessages] fetch:", error.message);
    return [];
  }

  return (data ?? []) as ChatMessageRow[];
}

export async function sendChatTextMessage(payload: {
  sessionId: string;
  senderUserId: string;
  body: string;
}): Promise<ChatMessageRow> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const trimmed = payload.body.trim();
  if (!trimmed) {
    throw new Error("Message cannot be empty.");
  }

  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      session_id: payload.sessionId,
      sender_user_id: payload.senderUserId,
      message_type: "text",
      body: trimmed,
    })
    .select("*")
    .single<ChatMessageRow>();

  if (error || !data) {
    throw new Error(error?.message || "Failed to send message.");
  }

  return data;
}

export async function sendChatVoiceMessage(payload: {
  sessionId: string;
  senderUserId: string;
  audioUrl: string;
  session: ChatSessionRow;
  isReceiver: boolean;
}): Promise<ChatMessageRow> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const { data, error } = await supabase
    .from("chat_messages")
    .insert({
      session_id: payload.sessionId,
      sender_user_id: payload.senderUserId,
      message_type: "voice",
      audio_url: payload.audioUrl,
    })
    .select("*")
    .single<ChatMessageRow>();

  if (error || !data) {
    throw new Error(error?.message || "Failed to send voice message.");
  }

  if (payload.isReceiver && !payload.session.text_unlocked) {
    await unlockChatTextSession(payload.sessionId);
  }

  return data;
}

export function subscribeToChatMessages(
  sessionId: string,
  onMessage: (message: ChatMessageRow) => void
): () => void {
  const supabase = getSupabase();
  if (!supabase) {
    return () => undefined;
  }

  const channel = supabase
    .channel(`chat-messages:${sessionId}:${Date.now()}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "chat_messages",
        filter: `session_id=eq.${sessionId}`,
      },
      (payload) => {
        const row = payload.new as ChatMessageRow;
        if (row?.id) {
          onMessage(row);
        }
      }
    )
    .subscribe((status) => {
      if (__DEV__ && status === "CHANNEL_ERROR") {
        console.warn(
          "[chatMessages] Realtime unavailable — polling will sync messages."
        );
      }
    });

  return () => {
    void supabase.removeChannel(channel);
  };
}
