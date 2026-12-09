import { env } from "../../config/env";
import { AGORA_APP_ID } from "../../config/agoraConfig";

export type AgoraTokenResponse = {
  token: string | null;
  uid: number;
  appId: string;
};

/**
 * Fetches RTC token from Supabase Edge Function `generate-agora-token`.
 * Requires AGORA_APP_CERTIFICATE on the function. Returns null token if unavailable (dev).
 */
export async function fetchAgoraRtcToken(
  channelName: string,
  userId: string
): Promise<AgoraTokenResponse> {
  const base = env.supabaseUrl?.replace(/\/$/, "");
  if (!base) {
    return { token: null, uid: 0, appId: AGORA_APP_ID };
  }

  try {
    const res = await fetch(`${base}/functions/v1/generate-agora-token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${env.supabaseAnonKey}`,
      },
      body: JSON.stringify({ channelName, userId }),
    });

    if (!res.ok) {
      console.warn("[agora] token HTTP", res.status);
      return { token: null, uid: 0, appId: AGORA_APP_ID };
    }

    const json = (await res.json()) as AgoraTokenResponse;
    return {
      token: json.token ?? null,
      uid: json.uid ?? 0,
      appId: json.appId ?? AGORA_APP_ID,
    };
  } catch (e) {
    console.warn("[agora] token fetch failed", e);
    return { token: null, uid: 0, appId: AGORA_APP_ID };
  }
}
