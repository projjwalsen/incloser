import { useEffect } from "react";
import { PRESENCE_HEARTBEAT_INTERVAL_MS } from "../config/agoraConfig";
import { touchModelOnlineHeartbeat } from "../services/supabase/femalePresence.service";

/**
 * While model is on the waiting screen (online), ping DB every 10s.
 */
export function useModelPresenceHeartbeat(
  userId: string | null,
  enabled: boolean
): void {
  useEffect(() => {
    if (!userId || !enabled) return;

    void touchModelOnlineHeartbeat(userId);

    const id = setInterval(() => {
      void touchModelOnlineHeartbeat(userId);
    }, PRESENCE_HEARTBEAT_INTERVAL_MS);

    return () => clearInterval(id);
  }, [userId, enabled]);
}
