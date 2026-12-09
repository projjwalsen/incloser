import { getSupabase } from "../../lib/supabase";
import {
  getFemaleOnlineStatus,
  isDiscoverableOnlineStatus,
  MODEL_ONLINE_STATUS,
  normalizeModelOnlineStatus,
  updateFemaleOnlineStatus,
  type ModelOnlineStatus,
} from "./femaleOnlineStatus.service";
import {
  setModelOfflineFromApp,
  touchModelOnlineHeartbeat,
} from "./femalePresence.service";

type FemaleOnlineSnapshot = {
  online_status: string | null;
  online_status_before_busy: string | null;
};

async function getFemaleOnlineSnapshot(
  userId: string
): Promise<FemaleOnlineSnapshot | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("female_profiles")
    .select("online_status,online_status_before_busy")
    .eq("user_id", userId)
    .maybeSingle<FemaleOnlineSnapshot>();

  if (error) {
    if (__DEV__) {
      console.warn("[femaleCallBusy] snapshot read:", error.message);
    }
    return null;
  }

  return data;
}

function resolveRestoreTarget(
  snapshot: FemaleOnlineSnapshot | null,
  restoreTo: ModelOnlineStatus | null
): ModelOnlineStatus {
  const fromDb = normalizeModelOnlineStatus(snapshot?.online_status_before_busy);
  if (fromDb && isDiscoverableOnlineStatus(fromDb)) {
    return fromDb;
  }

  if (
    restoreTo &&
    restoreTo !== MODEL_ONLINE_STATUS.BUSY &&
    restoreTo !== MODEL_ONLINE_STATUS.OFFLINE &&
    restoreTo !== MODEL_ONLINE_STATUS.BLOCKED
  ) {
    return restoreTo;
  }

  return MODEL_ONLINE_STATUS.VOICE_CALL;
}

const LEGACY_STATUS_WRITE: Partial<Record<ModelOnlineStatus, string>> = {
  [MODEL_ONLINE_STATUS.VOICE_CALL]: "call",
  [MODEL_ONLINE_STATUS.VOICE_AND_VIDEO]: "call_and_video",
  [MODEL_ONLINE_STATUS.TEXT]: "chat",
};

async function writeDiscoverableStatus(
  userId: string,
  target: ModelOnlineStatus
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const heartbeatAt = new Date().toISOString();
  const legacy = LEGACY_STATUS_WRITE[target];
  const statusCandidates = [target, legacy].filter(
    (value, index, arr): value is string =>
      Boolean(value) && arr.indexOf(value) === index
  );

  let lastMessage = "Failed to restore model online status.";

  for (const onlineStatus of statusCandidates) {
    const patch: Record<string, unknown> = {
      online_status: onlineStatus,
      online_heartbeat_at: heartbeatAt,
      online_status_before_busy: null,
    };

    const { data, error } = await supabase
      .from("female_profiles")
      .update(patch)
      .eq("user_id", userId)
      .select("online_status")
      .maybeSingle<{ online_status: string }>();

    if (error) {
      if (error.message?.includes("online_status_before_busy")) {
        const { data: fallbackData, error: fallbackError } = await supabase
          .from("female_profiles")
          .update({
            online_status: onlineStatus,
            online_heartbeat_at: heartbeatAt,
          })
          .eq("user_id", userId)
          .select("online_status")
          .maybeSingle<{ online_status: string }>();

        if (!fallbackError && fallbackData) {
          const verified = normalizeModelOnlineStatus(fallbackData.online_status);
          if (verified && isDiscoverableOnlineStatus(verified)) {
            return;
          }
        }
      }
      lastMessage = error.message || lastMessage;
      continue;
    }

    if (!data) {
      lastMessage = "No female_profiles row matched user_id.";
      continue;
    }

    const verified = normalizeModelOnlineStatus(data.online_status);
    if (verified && isDiscoverableOnlineStatus(verified)) {
      return;
    }

    lastMessage = `Status after update: ${data.online_status ?? "null"}`;
  }

  await updateFemaleOnlineStatus(userId, target);
  await touchModelOnlineHeartbeat(userId);

  const verified = await getFemaleOnlineStatus(userId);
  if (!verified || !isDiscoverableOnlineStatus(verified)) {
    throw new Error(lastMessage);
  }
}

/** Mark model busy for an active call; returns status to restore when call ends. */
export async function setModelBusyForCall(
  userId: string
): Promise<ModelOnlineStatus | null> {
  const snapshot = await getFemaleOnlineSnapshot(userId);
  const current = normalizeModelOnlineStatus(snapshot?.online_status);
  if (!current) return null;

  if (current === MODEL_ONLINE_STATUS.BUSY) {
    return normalizeModelOnlineStatus(snapshot?.online_status_before_busy);
  }

  if (
    current === MODEL_ONLINE_STATUS.OFFLINE ||
    current === MODEL_ONLINE_STATUS.BLOCKED
  ) {
    return null;
  }

  const supabase = getSupabase();
  if (!supabase) {
    await updateFemaleOnlineStatus(userId, MODEL_ONLINE_STATUS.BUSY);
    return current;
  }

  const busyPatch: Record<string, unknown> = {
    online_status: MODEL_ONLINE_STATUS.BUSY,
    online_status_before_busy: current,
  };

  const { data: busyRow, error } = await supabase
    .from("female_profiles")
    .update(busyPatch)
    .eq("user_id", userId)
    .select("online_status,online_status_before_busy")
    .maybeSingle<FemaleOnlineSnapshot>();

  if (error?.message?.includes("online_status_before_busy")) {
    await updateFemaleOnlineStatus(userId, MODEL_ONLINE_STATUS.BUSY);
  } else if (error) {
    throw new Error(error.message || "Failed to set model busy.");
  } else if (__DEV__ && !busyRow) {
    console.warn("[femaleCallBusy] setModelBusyForCall: no row updated for", userId);
  }

  return current;
}

export async function restoreModelStatusAfterCall(
  userId: string,
  restoreTo: ModelOnlineStatus | null
): Promise<void> {
  const snapshot = await getFemaleOnlineSnapshot(userId);
  const target = resolveRestoreTarget(snapshot, restoreTo);
  await writeDiscoverableStatus(userId, target);
}

/** Safety net: waiting screen while DB still shows busy after remote hangup. */
export async function ensureModelDiscoverableAfterCall(
  userId: string,
  restoreTo: ModelOnlineStatus | null
): Promise<void> {
  const current = await getFemaleOnlineStatus(userId);
  if (current !== MODEL_ONLINE_STATUS.BUSY) return;
  await restoreModelStatusAfterCall(userId, restoreTo);
}

function resolveRestoreTargetAfterBusy(
  snapshot: FemaleOnlineSnapshot | null,
  fallback: ModelOnlineStatus
): ModelOnlineStatus {
  const fromDb = normalizeModelOnlineStatus(snapshot?.online_status_before_busy);
  if (
    fromDb &&
    fromDb !== MODEL_ONLINE_STATUS.BUSY &&
    fromDb !== MODEL_ONLINE_STATUS.OFFLINE &&
    fromDb !== MODEL_ONLINE_STATUS.BLOCKED &&
    isDiscoverableOnlineStatus(fromDb)
  ) {
    return fromDb;
  }
  return fallback;
}

/** Restore model after remote hangup + refresh heartbeat for male discovery lists. */
export async function restoreModelAfterRemoteSessionEnd(
  receiverUserId: string,
  fallback: ModelOnlineStatus
): Promise<void> {
  const snapshot = await getFemaleOnlineSnapshot(receiverUserId);
  const current = normalizeModelOnlineStatus(snapshot?.online_status);

  if (current === MODEL_ONLINE_STATUS.BUSY) {
    const target = resolveRestoreTargetAfterBusy(snapshot, fallback);
    await writeDiscoverableStatus(receiverUserId, target);
    return;
  }

  if (current && isDiscoverableOnlineStatus(current)) {
    await touchModelOnlineHeartbeat(receiverUserId);
  }
}

/** Restore model when a chat session ends remotely (default: text). */
export async function restoreModelAfterRemoteChatEnd(
  receiverUserId: string
): Promise<void> {
  await restoreModelAfterRemoteSessionEnd(receiverUserId, MODEL_ONLINE_STATUS.TEXT);
}

/** Restore model when a voice/video call ends remotely (default: voice_call). */
export async function restoreModelAfterRemoteCallEnd(
  receiverUserId: string
): Promise<void> {
  await restoreModelAfterRemoteSessionEnd(
    receiverUserId,
    MODEL_ONLINE_STATUS.VOICE_CALL
  );
}

/** Female ended the call — go offline until she toggles online again. */
export async function setModelOfflineAfterFemaleEndedCall(
  userId: string
): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    await supabase
      .from("female_profiles")
      .update({ online_status_before_busy: null })
      .eq("user_id", userId);
  }
  await setModelOfflineFromApp(userId);
}
