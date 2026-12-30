import type { ModelTierDefinition, ModelTierProgress } from "@incloser/shared-types";
import { defaultTierProgress } from "../../constants/modelTierDefaults";
import { requireSupabase } from "../../lib/supabase";

type TierRpc = {
  id?: string;
  displayName?: string;
  minLifetimeCalls?: number;
  sortOrder?: number;
  benefitsMarkdown?: string | null;
  cardGradient?: string[];
  barGradient?: string[];
  accent?: string;
  trophyColor?: string;
  shadowColor?: string;
};

function parseTier(raw: TierRpc | null | undefined): ModelTierDefinition | null {
  if (!raw?.id) return null;
  const cardGradient =
    Array.isArray(raw.cardGradient) && raw.cardGradient.length >= 2
      ? raw.cardGradient.filter((c): c is string => typeof c === "string")
      : ["#6B4423", "#A97142", "#CD9B5C"];
  const barGradient =
    Array.isArray(raw.barGradient) && raw.barGradient.length >= 2
      ? raw.barGradient.filter((c): c is string => typeof c === "string")
      : ["#F0D5B8", "#CD9B5C", "#A97142"];

  return {
    id: raw.id,
    displayName: raw.displayName ?? raw.id,
    minLifetimeCalls: Number(raw.minLifetimeCalls ?? 0),
    sortOrder: Number(raw.sortOrder ?? 0),
    benefitsMarkdown: raw.benefitsMarkdown ?? null,
    cardGradient,
    barGradient,
    accent: raw.accent ?? "#A97142",
    trophyColor: raw.trophyColor ?? "#E8C19A",
    shadowColor: raw.shadowColor ?? "#6B4423",
  };
}

const EMPTY_PROGRESS: ModelTierProgress = defaultTierProgress();

export async function fetchFemaleModelTierProgress(userId: string): Promise<ModelTierProgress> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_model_tier_progress_public", {
    p_model_user_id: userId,
  });

  if (error || !data || typeof data !== "object") {
    if (__DEV__) {
      console.warn("[femaleModelTier] RPC failed (run supabase/model_tier_system.sql?):", error?.message);
    }
    return EMPTY_PROGRESS;
  }

  const row = data as Record<string, unknown>;
  const tiersRaw = Array.isArray(row.tiers) ? (row.tiers as TierRpc[]) : [];
  const tiers = tiersRaw.map((t) => parseTier(t)).filter((t): t is ModelTierDefinition => t != null);

  return {
    lifetimeCalls: Number(row.lifetimeCalls ?? 0),
    currentTier: parseTier(row.currentTier as TierRpc),
    nextTier: parseTier(row.nextTier as TierRpc),
    progressCalls: Number(row.progressCalls ?? 0),
    progressTargetCalls: Math.max(1, Number(row.progressTargetCalls ?? 1)),
    progressRatio: Math.min(1, Math.max(0, Number(row.progressRatio ?? 0))),
    tiers,
  };
}