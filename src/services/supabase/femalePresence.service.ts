import { getSupabase } from "../../lib/supabase";
import { PRESENCE_STALE_AFTER_MS } from "../../config/agoraConfig";
import {
  MODEL_ONLINE_STATUS,
  updateFemaleOnlineStatus,
  type ModelOnlineStatus,
} from "./femaleOnlineStatus.service";

export async function touchModelOnlineHeartbeat(userId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  const { error } = await supabase
    .from("female_profiles")
    .update({ online_heartbeat_at: new Date().toISOString() })
    .eq("user_id", userId);

  if (error) {
    console.warn("[presence] heartbeat:", error.message);
  }
}

export async function setModelOfflineFromApp(userId: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  await supabase
    .from("female_profiles")
    .update({
      online_status: MODEL_ONLINE_STATUS.OFFLINE,
      online_heartbeat_at: null,
    })
    .eq("user_id", userId);

  try {
    await updateFemaleOnlineStatus(userId, MODEL_ONLINE_STATUS.OFFLINE);
  } catch {
    // Legacy enum write fallback already attempted in updateFemaleOnlineStatus.
  }
}

export function isHeartbeatFresh(
  heartbeatAt: string | null | undefined,
  nowMs: number = Date.now(),
  maxAgeMs: number = PRESENCE_STALE_AFTER_MS
): boolean {
  if (!heartbeatAt) return false;
  const ts = Date.parse(heartbeatAt);
  if (!Number.isFinite(ts)) return false;
  return nowMs - ts <= maxAgeMs;
}

export function isVoiceStatusWithFreshHeartbeat(
  status: ModelOnlineStatus | null,
  heartbeatAt: string | null | undefined
): boolean {
  if (!status) return false;
  if (
    status !== MODEL_ONLINE_STATUS.VOICE_CALL &&
    status !== MODEL_ONLINE_STATUS.VOICE_AND_VIDEO
  ) {
    return false;
  }
  return isHeartbeatFresh(heartbeatAt);
}
