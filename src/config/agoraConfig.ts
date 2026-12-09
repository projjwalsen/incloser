import Constants from "expo-constants";

type Extra = {
  agoraAppId?: string;
};

function getExtra(): Extra {
  const fromExpo = Constants.expoConfig?.extra;
  if (fromExpo && typeof fromExpo === "object" && !Array.isArray(fromExpo)) {
    return fromExpo as Extra;
  }
  return {};
}

const extra = getExtra();

/** Agora App ID (Incloser project). */
export const AGORA_APP_ID =
  (typeof process !== "undefined" && process.env?.EXPO_PUBLIC_AGORA_APP_ID?.trim()) ||
  extra.agoraAppId?.trim() ||
  "c6cfee00559d4debbe8cd5ad635441c8";

export const INCOMING_AUTO_ANSWER_MS = 3000;
/** Both sides show prep UI before video Agora join. */
export const VIDEO_CALL_PREP_MS = 5000;
export const PRESENCE_HEARTBEAT_INTERVAL_MS = 10_000;
export const PRESENCE_STALE_AFTER_MS = 15_000;
/** Text chat list tolerates longer gaps (e.g. during call reconnect). */
export const PRESENCE_STALE_TEXT_AFTER_MS = 90_000;
