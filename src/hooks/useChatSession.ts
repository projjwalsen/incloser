import { useCallback, useEffect, useState } from "react";
import {
  getChatSession,
  type ChatSessionRow,
} from "../services/supabase/chatSessions.service";

const POLL_MS = 1000;

export function useChatSession(sessionId: string) {
  const [session, setSession] = useState<ChatSessionRow | null>(null);

  const refresh = useCallback(async () => {
    const row = await getChatSession(sessionId);
    if (row) setSession(row);
    return row;
  }, [sessionId]);

  useEffect(() => {
    void refresh();
    const id = setInterval(() => void refresh(), POLL_MS);
    return () => clearInterval(id);
  }, [refresh]);

  return { session, refresh, setSession };
}
