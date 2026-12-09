import { create } from "zustand";
import type { ModelOnlineStatus } from "../services/supabase/femaleOnlineStatus.service";
import type { ModelEarningsSummary } from "../components/billing/ModelSessionEarningsModal";

export type FemaleChatSessionPhase = "idle" | "setting_up" | "online" | "in_chat";

type FemaleChatState = {
  phase: FemaleChatSessionPhase;
  statusBeforeChat: ModelOnlineStatus | null;
  /** Earnings snapshot to show on the next screen after the chat ends. */
  pendingEarnings: ModelEarningsSummary | null;
  startChatSession: () => void;
  setChatPhase: (phase: FemaleChatSessionPhase) => void;
  setStatusBeforeChat: (status: ModelOnlineStatus | null) => void;
  setPendingEarnings: (earnings: ModelEarningsSummary | null) => void;
  endChatSession: () => void;
};

export const useFemaleChatStore = create<FemaleChatState>((set) => ({
  phase: "idle",
  statusBeforeChat: null,
  pendingEarnings: null,
  startChatSession: () => set({ phase: "setting_up" }),
  setChatPhase: (phase) => set({ phase }),
  setStatusBeforeChat: (statusBeforeChat) => set({ statusBeforeChat }),
  setPendingEarnings: (pendingEarnings) => set({ pendingEarnings }),
  endChatSession: () => set({ phase: "idle", statusBeforeChat: null }),
}));
