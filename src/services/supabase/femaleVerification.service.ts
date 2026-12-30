import { getSupabase } from "../../lib/supabase";

export type FemaleVerificationSnapshot = {
  profileStatus: "pending" | "approved" | "rejected";
  audioStatus: "pending" | "approved" | "rejected" | null;
  hasAudioSubmission: boolean;
  isFullyVerified: boolean;
  isPendingReview: boolean;
  /** Profile or audio rejected by admin — show reverification messaging in app. */
  isRejected: boolean;
};

/**
 * Fully verified when profile + audio are approved (same as admin).
 * Falls back to users.is_active + is_onboarding_completed when audio row is not readable.
 */
export async function getFemaleVerificationStatus(
  userId: string
): Promise<FemaleVerificationSnapshot | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  const { data: profile, error: profileError } = await supabase
    .from("female_profiles")
    .select("id, verification_status, audio_verification_url")
    .eq("user_id", userId)
    .maybeSingle<{
      id: string;
      verification_status: "pending" | "approved" | "rejected" | null;
      audio_verification_url: string | null;
    }>();

  if (profileError || !profile) return null;

  const profileStatus = profile.verification_status ?? "pending";
  const hasAudioSubmission = Boolean(profile.audio_verification_url?.trim());

  let audioStatus: FemaleVerificationSnapshot["audioStatus"] = null;
  const { data: audioRows, error: audioError } = await supabase
    .from("audio_verifications")
    .select("status")
    .eq("model_id", profile.id)
    .order("updated_at", { ascending: false, nullsFirst: false })
    .limit(1);

  if (!audioError && audioRows?.[0]?.status) {
    const s = audioRows[0].status;
    if (s === "approved" || s === "rejected" || s === "pending") {
      audioStatus = s;
    }
  }

  let accountActivated = false;
  const { data: userRow, error: userError } = await supabase
    .from("users")
    .select("is_active, is_onboarding_completed")
    .eq("id", userId)
    .maybeSingle<{ is_active: boolean | null; is_onboarding_completed: boolean | null }>();

  if (!userError && userRow) {
    accountActivated = Boolean(userRow.is_active && userRow.is_onboarding_completed);
  }

  const audioApproved = audioStatus === "approved";
  const isFullyVerified =
    profileStatus === "approved" && (audioApproved || accountActivated);

  const isPendingReview =
    !isFullyVerified &&
    hasAudioSubmission &&
    profileStatus !== "rejected" &&
    audioStatus !== "rejected" &&
    !accountActivated &&
    (profileStatus === "pending" || audioStatus === "pending" || audioStatus === null);

  const isRejected = profileStatus === "rejected" || audioStatus === "rejected";

  return {
    profileStatus,
    audioStatus,
    hasAudioSubmission,
    isFullyVerified,
    isPendingReview,
    isRejected,
  };
}
