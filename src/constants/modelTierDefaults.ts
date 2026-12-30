import type { ModelTierDefinition, ModelTierProgress } from "@incloser/shared-types";

/** Mirrors supabase/model_tier_system.sql seed — used when tier RPC is unavailable. */
export const DEFAULT_MODEL_TIERS: ModelTierDefinition[] = [
  {
    id: "bronze",
    displayName: "Bronze",
    minLifetimeCalls: 0,
    sortOrder: 1,
    benefitsMarkdown: "Starting tier for all models.",
    cardGradient: ["#6B4423", "#A97142", "#CD9B5C"],
    barGradient: ["#F0D5B8", "#CD9B5C", "#A97142"],
    accent: "#A97142",
    trophyColor: "#E8C19A",
    shadowColor: "#6B4423",
  },
  {
    id: "silver",
    displayName: "Silver",
    minLifetimeCalls: 10,
    sortOrder: 2,
    benefitsMarkdown: null,
    cardGradient: ["#64748B", "#94A3B8", "#CBD5E1"],
    barGradient: ["#E2E8F0", "#94A3B8", "#64748B"],
    accent: "#64748B",
    trophyColor: "#E2E8F0",
    shadowColor: "#475569",
  },
  {
    id: "gold",
    displayName: "Gold",
    minLifetimeCalls: 100,
    sortOrder: 3,
    benefitsMarkdown: null,
    cardGradient: ["#B45309", "#D97706", "#FBBF24"],
    barGradient: ["#FDE68A", "#FBBF24", "#D97706"],
    accent: "#B45309",
    trophyColor: "#FDE68A",
    shadowColor: "#92400E",
  },
  {
    id: "platinum",
    displayName: "Platinum",
    minLifetimeCalls: 1000,
    sortOrder: 4,
    benefitsMarkdown: null,
    cardGradient: ["#0F172A", "#334155", "#94A3B8"],
    barGradient: ["#E2E8F0", "#CBD5E1", "#64748B"],
    accent: "#334155",
    trophyColor: "#F8FAFC",
    shadowColor: "#0F172A",
  },
  {
    id: "kohinoor",
    displayName: "Kohinoor",
    minLifetimeCalls: 100_000,
    sortOrder: 5,
    benefitsMarkdown: null,
    cardGradient: ["#2E1065", "#6D28D9", "#A855F7", "#E879F9"],
    barGradient: ["#C4B5FD", "#A855F7", "#6D28D9"],
    accent: "#6D28D9",
    trophyColor: "#F5D0FE",
    shadowColor: "#4C1D95",
  },
];

export function defaultTierProgress(): ModelTierProgress {
  return {
    lifetimeCalls: 0,
    currentTier: DEFAULT_MODEL_TIERS[0] ?? null,
    nextTier: DEFAULT_MODEL_TIERS[1] ?? null,
    progressCalls: 0,
    progressTargetCalls: 10,
    progressRatio: 0,
    tiers: DEFAULT_MODEL_TIERS,
  };
}