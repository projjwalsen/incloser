import { create } from "zustand";
import type { MaleSpendingSummary } from "../components/billing/MaleSessionSpendingModal";

type MaleSessionState = {
  pendingSpending: MaleSpendingSummary | null;
  setPendingSpending: (summary: MaleSpendingSummary | null) => void;
};

export const useMaleSessionStore = create<MaleSessionState>((set) => ({
  pendingSpending: null,
  setPendingSpending: (summary) => set({ pendingSpending: summary }),
}));

