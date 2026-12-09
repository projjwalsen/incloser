import { useEffect, useRef } from "react";
import {
  getRingingChatForReceiver,
  type ChatSessionRow,
} from "../services/supabase/chatSessions.service";

const POLL_MS = 1000;

export function useIncomingChatPoller(
  receiverUserId: string | null,
  enabled: boolean,
  onIncoming: (session: ChatSessionRow) => void,
  /** Increment when waiting screen regains focus so a new ring can be handled. */
  resetKey = 0
): void {
  const handledRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    handledRef.current.clear();
  }, [resetKey]);

  useEffect(() => {
    if (!receiverUserId || !enabled) return;

    let cancelled = false;

    const tick = async () => {
      const session = await getRingingChatForReceiver(receiverUserId);
      if (cancelled || !session) return;
      if (handledRef.current.has(session.id)) return;
      handledRef.current.add(session.id);
      onIncoming(session);
    };

    void tick();
    const id = setInterval(() => void tick(), POLL_MS);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [receiverUserId, enabled, onIncoming, resetKey]);
}
