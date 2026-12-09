import { getSupabase } from "../../lib/supabase";

/**
 * DB enum `model_online_status` on `female_profiles.online_status`.
 * UI labels: Offline | Voice call | Voice & video | Text | Blocked
 */
export const MODEL_ONLINE_STATUS = {
  OFFLINE: "offline",
  VOICE_CALL: "voice_call",
  VOICE_AND_VIDEO: "voice_and_video",
  TEXT: "text",
  BUSY: "busy",
  BLOCKED: "blocked",
} as const;

export type ModelOnlineStatus =
  (typeof MODEL_ONLINE_STATUS)[keyof typeof MODEL_ONLINE_STATUS];

/** @deprecated Legacy values still read from DB until migration completes */
const LEGACY_STATUS_MAP: Record<string, ModelOnlineStatus> = {
  call: MODEL_ONLINE_STATUS.VOICE_CALL,
  call_and_video: MODEL_ONLINE_STATUS.VOICE_AND_VIDEO,
  chat: MODEL_ONLINE_STATUS.TEXT,
};

export const MODEL_ONLINE_STATUS_LABELS: Record<ModelOnlineStatus, string> = {
  offline: "Offline",
  voice_call: "Voice call",
  voice_and_video: "Voice & video call",
  text: "Text",
  busy: "Busy",
  blocked: "Blocked",
};

export function normalizeModelOnlineStatus(
  raw: string | null | undefined
): ModelOnlineStatus | null {
  if (!raw) return null;
  if (raw in MODEL_ONLINE_STATUS_LABELS) {
    return raw as ModelOnlineStatus;
  }
  return LEGACY_STATUS_MAP[raw] ?? null;
}

export function isActiveOnlineStatus(status: ModelOnlineStatus): boolean {
  return (
    status === MODEL_ONLINE_STATUS.VOICE_CALL ||
    status === MODEL_ONLINE_STATUS.VOICE_AND_VIDEO ||
    status === MODEL_ONLINE_STATUS.TEXT
  );
}

/** Listed for male discovery (not offline, blocked, or on a call). */
export function isDiscoverableOnlineStatus(status: ModelOnlineStatus): boolean {
  return isActiveOnlineStatus(status);
}

export function isVoiceOnlineStatus(status: ModelOnlineStatus): boolean {
  return (
    status === MODEL_ONLINE_STATUS.VOICE_CALL ||
    status === MODEL_ONLINE_STATUS.VOICE_AND_VIDEO
  );
}

/** Writes for DBs that still use pre-migration enum labels. */
const LEGACY_WRITE_FALLBACK: Partial<Record<ModelOnlineStatus, string>> = {
  [MODEL_ONLINE_STATUS.TEXT]: "chat",
  [MODEL_ONLINE_STATUS.VOICE_CALL]: "call",
  [MODEL_ONLINE_STATUS.VOICE_AND_VIDEO]: "call_and_video",
};

async function writeOnlineStatus(
  userId: string,
  status: ModelOnlineStatus
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured.");
  }

  const legacy = LEGACY_WRITE_FALLBACK[status];
  // Prefer current enum labels (voice_call, voice_and_video); fall back to legacy (call, …).
  const candidates = [status, legacy].filter(
    (value, index, arr): value is string =>
      Boolean(value) && arr.indexOf(value) === index
  );

  let lastMessage = "Failed to update online status.";
  for (const onlineStatus of candidates) {
    const { error } = await supabase
      .from("female_profiles")
      .update({ online_status: onlineStatus })
      .eq("user_id", userId);

    if (!error) return;
    lastMessage = error.message || lastMessage;
  }

  throw new Error(lastMessage);
}

export async function updateFemaleOnlineStatus(
  userId: string,
  status: ModelOnlineStatus
): Promise<void> {
  await writeOnlineStatus(userId, status);
}

export async function getFemaleOnlineStatus(
  userId: string
): Promise<ModelOnlineStatus | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from("female_profiles")
    .select("online_status")
    .eq("user_id", userId)
    .maybeSingle<{ online_status: string | null }>();

  if (error || !data?.online_status) return null;
  return normalizeModelOnlineStatus(data.online_status);
}

/** Admin / moderation: set model to blocked (clears active availability). */
export async function setFemaleModelBlocked(
  userId: string,
  blocked: boolean
): Promise<void> {
  await updateFemaleOnlineStatus(
    userId,
    blocked ? MODEL_ONLINE_STATUS.BLOCKED : MODEL_ONLINE_STATUS.OFFLINE
  );
}
