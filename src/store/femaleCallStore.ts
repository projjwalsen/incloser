import { create } from "zustand";
import type { ModelOnlineStatus } from "../services/supabase/femaleOnlineStatus.service";
import type { ModelEarningsSummary } from "../components/billing/ModelSessionEarningsModal";

export type FemaleCallSessionPhase = "idle" | "setting_up" | "online" | "in_call";

type FemaleCallState = {
  phase: FemaleCallSessionPhase;
  statusBeforeCall: ModelOnlineStatus | null;
  /** True when model went online with voice + video switching enabled. */
  onlineAllowsVideo: boolean;
  /** Earnings snapshot to show after a call ends (popup picked up by the next screen). */
  pendingEarnings: ModelEarningsSummary | null;
  startCallSession: () => void;
  setCallPhase: (phase: FemaleCallSessionPhase) => void;
  setStatusBeforeCall: (status: ModelOnlineStatus | null) => void;
  setOnlineAllowsVideo: (onlineAllowsVideo: boolean) => void;
  setPendingEarnings: (earnings: ModelEarningsSummary | null) => void;
  endCallSession: () => void;
};

export const useFemaleCallStore = create<FemaleCallState>((set) => ({
  phase: "idle",
  statusBeforeCall: null,
  onlineAllowsVideo: false,
  pendingEarnings: null,
  startCallSession: () => set({ phase: "setting_up" }),
  setCallPhase: (phase) => set({ phase }),
  setStatusBeforeCall: (statusBeforeCall) => set({ statusBeforeCall }),
  setOnlineAllowsVideo: (onlineAllowsVideo) => set({ onlineAllowsVideo }),
  setPendingEarnings: (pendingEarnings) => set({ pendingEarnings }),
  endCallSession: () =>
    set({
      phase: "idle",
      statusBeforeCall: null,
      onlineAllowsVideo: false,
    }),
}));
