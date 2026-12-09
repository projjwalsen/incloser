import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { useOnboardingStore } from "../store/onboardingStore";
import { useAuthStore } from "../store/authStore";
import { getMaleProfileByUserId } from "../services/supabase/onboarding.service";
import { getLocalUserSession } from "../services/supabase/session.service";
import {
  getMaleDisplayNameCache,
  setMaleDisplayNameCache,
} from "../services/maleProfileCache.service";

export function useMaleDisplayName() {
  const nickname = useOnboardingStore((s) => s.nickname);
  const setNickname = useOnboardingStore((s) => s.setNickname);
  const sessionUserId = useAuthStore((s) => s.session?.userId);
  const sessionDisplayName = useAuthStore((s) => s.session?.displayName);
  const [resolvedName, setResolvedName] = useState("");

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;

      (async () => {
        const local = await getLocalUserSession();
        const userId = sessionUserId ?? local?.userId;
        if (!userId) return;

        const profile = await getMaleProfileByUserId(userId);
        const cached = await getMaleDisplayNameCache(userId);

        const best =
          profile?.nickname?.trim() ||
          cached ||
          local?.displayName?.trim() ||
          sessionDisplayName?.trim() ||
          nickname.trim() ||
          "";
        if (cancelled || !best) return;

        setResolvedName(best);
        setNickname(best);
        await setMaleDisplayNameCache(userId, best);

        const session = useAuthStore.getState().session;
        if (session && session.displayName !== best) {
          useAuthStore.getState().setSession({ ...session, displayName: best });
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [sessionUserId, sessionDisplayName, nickname, setNickname])
  );

  const displayName =
    resolvedName.trim() ||
    nickname.trim() ||
    sessionDisplayName?.trim() ||
    "Guest";

  return { displayName, setResolvedName };
}
