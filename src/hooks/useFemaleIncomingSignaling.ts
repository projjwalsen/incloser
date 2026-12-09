import { useEffect, useRef } from "react";
import { getSupabase } from "../lib/supabase";
import {
  getLatestRingingCallForReceiver,
  getLatestRingingChatForReceiver,
} from "../services/supabase/incomingSignaling.service";
import type { CallSessionRow } from "../services/supabase/callSessions.service";
import type { ChatSessionRow } from "../services/supabase/chatSessions.service";

const POLL_MS = 800;

type SignalingMode = "call" | "chat";

/**
 * Reliable incoming call/chat detection while the model waiting screen is mounted.
 * Polls + Supabase Realtime (when enabled on the table).
 */
export function useFemaleIncomingSignaling(
  receiverUserId: string | null,
  mode: SignalingMode,
  enabled: boolean,
  onIncomingCall: (session: CallSessionRow) => void,
  onIncomingChat: (session: ChatSessionRow) => void,
  resetKey = 0
): void {
  const lastCallIdRef = useRef<string | null>(null);
  const lastChatIdRef = useRef<string | null>(null);

  useEffect(() => {
    lastCallIdRef.current = null;
    lastChatIdRef.current = null;
  }, [resetKey, receiverUserId, mode]);

  useEffect(() => {
    if (!receiverUserId || !enabled) return;

    let cancelled = false;

    const dispatchCall = (session: CallSessionRow) => {
      if (cancelled || lastCallIdRef.current === session.id) return;
      lastCallIdRef.current = session.id;
      onIncomingCall(session);
    };

    const dispatchChat = (session: ChatSessionRow) => {
      if (cancelled || lastChatIdRef.current === session.id) return;
      lastChatIdRef.current = session.id;
      onIncomingChat(session);
    };

    const poll = async () => {
      if (cancelled) return;
      if (mode === "call") {
        const session = await getLatestRingingCallForReceiver(receiverUserId);
        if (session) dispatchCall(session);
      } else {
        const session = await getLatestRingingChatForReceiver(receiverUserId);
        if (session) dispatchChat(session);
      }
    };

    void poll();
    const pollId = setInterval(() => void poll(), POLL_MS);

    const supabase = getSupabase();
    if (!supabase) {
      return () => {
        cancelled = true;
        clearInterval(pollId);
      };
    }

    const table = mode === "call" ? "call_sessions" : "chat_sessions";
    const channel = supabase
      .channel(`incoming-${mode}-${receiverUserId}-${Date.now()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table,
          filter: `receiver_user_id=eq.${receiverUserId}`,
        },
        (payload) => {
          const row = payload.new as CallSessionRow | ChatSessionRow;
          if (!row || row.status !== "ringing") return;
          if (mode === "call") {
            dispatchCall(row as CallSessionRow);
          } else {
            dispatchChat(row as ChatSessionRow);
          }
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table,
          filter: `receiver_user_id=eq.${receiverUserId}`,
        },
        (payload) => {
          const row = payload.new as CallSessionRow | ChatSessionRow;
          if (!row || row.status !== "ringing") return;
          if (mode === "call") {
            dispatchCall(row as CallSessionRow);
          } else {
            dispatchChat(row as ChatSessionRow);
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      clearInterval(pollId);
      void supabase.removeChannel(channel);
    };
  }, [
    enabled,
    mode,
    onIncomingCall,
    onIncomingChat,
    receiverUserId,
    resetKey,
  ]);
}
