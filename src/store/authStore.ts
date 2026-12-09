import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AuthSession = {
  accessToken: string;
  refreshToken?: string;
  userId?: string;
  phone?: string;
  displayName?: string;
  role?: "model" | "user";
  onboardingCompleted?: boolean;
  maleOnboardingCompleted?: boolean;
  /** Epoch ms — client-side session TTL aligned with verify-otp app_sessions (7 days). */
  expiresAt?: number;
};

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function isSessionValid(session: AuthSession | null): boolean {
  if (!session?.accessToken) return false;
  if (session.expiresAt != null && Date.now() > session.expiresAt) return false;
  return true;
}

interface AuthState {
  session: AuthSession | null;
  pendingOtpSessionId: string | null;
  hydrated: boolean;
  isAuthenticated: () => boolean;
  setPendingOtpSessionId: (sessionId: string | null) => void;
  setSession: (session: AuthSession) => void;
  clearSession: () => void;
  setHydrated: (value: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      session: null,
      pendingOtpSessionId: null,
      hydrated: false,
      isAuthenticated: () => isSessionValid(get().session),
      setPendingOtpSessionId: (pendingOtpSessionId) => set({ pendingOtpSessionId }),
      setSession: (session) => set({ session }),
      clearSession: () => set({ session: null, pendingOtpSessionId: null }),
      setHydrated: (hydrated) => set({ hydrated }),
    }),
    {
      name: "auth-storage",
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({ session: state.session }),
      onRehydrateStorage: () => () => {
        useAuthStore.getState().setHydrated(true);
      },
    }
  )
);

