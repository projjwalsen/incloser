import { useEffect, useRef } from "react";
import {
  getRingingCallForReceiver,
  type CallSessionRow,
} from "../services/supabase/callSessions.service";

const POLL_MS = 1000;

export function useIncomingCallPoller(
  receiverUserId: string | null,
  enabled: boolean,
  onIncoming: (session: CallSessionRow) => void,
  /** Increment when call waiting screen regains focus (reconnect). */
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
      const session = await getRingingCallForReceiver(receiverUserId);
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
