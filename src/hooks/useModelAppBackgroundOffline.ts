import { useEffect, useRef } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { setModelOfflineFromApp } from "../services/supabase/femalePresence.service";

/**
 * When the model app goes to background/inactive, mark offline immediately.
 */
export function useModelAppBackgroundOffline(
  userId: string | null,
  isModelOnline: boolean,
  onOffline?: () => void,
  graceMs = 0
): void {
  const wasOnlineRef = useRef(false);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    wasOnlineRef.current = isModelOnline;
  }, [isModelOnline]);

  useEffect(() => {
    if (!userId) return;

    const handleChange = (next: AppStateStatus) => {
      if (next === "active") {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
          timeoutRef.current = null;
        }
        return;
      }
      if (!wasOnlineRef.current) return;
      // Ignore brief "inactive" during permission dialogs / transitions.
      if (next === "inactive") return;

      const applyOffline = () => {
        wasOnlineRef.current = false;
        void setModelOfflineFromApp(userId).finally(() => onOffline?.());
      };

      if (graceMs > 0) {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
        timeoutRef.current = setTimeout(() => {
          timeoutRef.current = null;
          if (!wasOnlineRef.current) return;
          applyOffline();
        }, graceMs);
        return;
      }

      applyOffline();
    };

    const sub = AppState.addEventListener("change", handleChange);
    return () => {
      sub.remove();
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [graceMs, userId, onOffline]);
}
