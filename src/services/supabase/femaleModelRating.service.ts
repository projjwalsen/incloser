import { requireSupabase } from "../../lib/supabase";

export type FemaleModelRating = {
  ratingAvg: number;
  ratingCount: number;
};

/** Live average from `female_profiles` (updated when callers submit session ratings). */
export async function fetchFemaleModelRating(userId: string): Promise<FemaleModelRating> {
  const supabase = requireSupabase();

  const { data, error } = await supabase
    .from("female_profiles")
    .select("rating_avg,rating_count")
    .eq("user_id", userId)
    .maybeSingle<{ rating_avg: number | string | null; rating_count: number | null }>();

  if (error || !data) {
    return { ratingAvg: 0, ratingCount: 0 };
  }

  const ratingCount = Math.max(0, Number(data.rating_count ?? 0));
  const ratingAvg = Number(data.rating_avg ?? 0);

  return {
    ratingAvg: ratingCount > 0 && Number.isFinite(ratingAvg) ? ratingAvg : 0,
    ratingCount,
  };
}