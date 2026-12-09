import { requireSupabase } from "../../lib/supabase";

export type AppFeatureSettings = {
  afterCallRatingEnabled: boolean;
};

const DEFAULT_FEATURES: AppFeatureSettings = {
  afterCallRatingEnabled: true,
};

export async function fetchAppFeatureSettings(): Promise<AppFeatureSettings> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_app_feature_settings_public");
  if (error || !data) {
    if (__DEV__) console.warn("[appSettings] features:", error?.message);
    return { ...DEFAULT_FEATURES };
  }
  const row = data as Record<string, unknown>;
  return {
    afterCallRatingEnabled: Boolean(
      row.afterCallRatingEnabled ?? DEFAULT_FEATURES.afterCallRatingEnabled
    ),
  };
}

export async function submitSessionRating(
  callerUserId: string,
  sessionKind: "call" | "chat",
  sessionId: string,
  stars: number
): Promise<{ ok: boolean; message?: string }> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("submit_session_rating", {
    p_caller_user_id: callerUserId,
    p_session_kind: sessionKind,
    p_session_id: sessionId,
    p_stars: stars,
  });
  if (error) {
    return { ok: false, message: error.message };
  }
  const row = (data ?? {}) as Record<string, unknown>;
  return {
    ok: Boolean(row.ok),
    message: typeof row.message === "string" ? row.message : undefined,
  };
}

/** @deprecated Use submitSessionRating */
export async function submitCallSessionRating(
  callerUserId: string,
  callSessionId: string,
  stars: number
): Promise<{ ok: boolean; message?: string }> {
  return submitSessionRating(callerUserId, "call", callSessionId, stars);
}
