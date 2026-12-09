import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchChatMessages,
  subscribeToChatMessages,
  type ChatMessageRow,
} from "../services/supabase/chatMessages.service";

const POLL_MS = 1500;

function mergeMessageList(rows: ChatMessageRow[]): ChatMessageRow[] {
  return [...rows].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at)
  );
}

export function useChatMessages(sessionId: string) {
  const [messages, setMessages] = useState<ChatMessageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const idsRef = useRef<Set<string>>(new Set());

  const applyRows = useCallback((rows: ChatMessageRow[]) => {
    const merged = mergeMessageList(rows);
    idsRef.current = new Set(merged.map((r) => r.id));
    setMessages(merged);
  }, []);

  const loadMessages = useCallback(async () => {
    const rows = await fetchChatMessages(sessionId);
    applyRows(rows);
    setLoading(false);
    return rows;
  }, [applyRows, sessionId]);

  const appendMessage = useCallback((msg: ChatMessageRow) => {
    if (idsRef.current.has(msg.id)) return;
    idsRef.current.add(msg.id);
    setMessages((prev) => mergeMessageList([...prev, msg]));
  }, []);

  useEffect(() => {
    idsRef.current.clear();
    setLoading(true);
    void loadMessages();

    const pollId = setInterval(() => {
      void loadMessages();
    }, POLL_MS);

    const unsubscribe = subscribeToChatMessages(sessionId, (msg) => {
      appendMessage(msg);
    });

    return () => {
      clearInterval(pollId);
      unsubscribe();
    };
  }, [appendMessage, loadMessages, sessionId]);

  return { messages, loading, loadMessages, appendMessage };
}
