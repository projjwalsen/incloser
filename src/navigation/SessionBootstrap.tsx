import { useEffect, useRef } from "react";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { getLocalUserSession } from "../services/supabase/session.service";
import { useAuthStore } from "../store/authStore";
import type { AuthStackParamList } from "./types";

const SESSION_READ_MS = 1500;

type Nav = NativeStackNavigationProp<AuthStackParamList>;

function resolveRoute(
  local: Awaited<ReturnType<typeof getLocalUserSession>>
): keyof AuthStackParamList {
  if (local?.role === "model" && local.onboardingCompleted) {
    return "FemaleHome";
  }
  if (
    local?.role === "user" &&
    local.onboardingCompleted &&
    local.maleOnboardingCompleted
  ) {
    return "MaleHome";
  }
  if (useAuthStore.getState().isAuthenticated()) {
    return "MaleHome";
  }
  return "Welcome";
}

/**
 * Restores the last home screen after cold start without blocking app render.
 */
export function SessionBootstrap() {
  const navigation = useNavigation<Nav>();
  const startedRef = useRef(false);

  useEffect(() => {
    if (startedRef.current) return;
    startedRef.current = true;

    let cancelled = false;

    (async () => {
      try {
        const local = await Promise.race([
          getLocalUserSession(),
          new Promise<null>((resolve) => {
            setTimeout(() => resolve(null), SESSION_READ_MS);
          }),
        ]);
        if (cancelled) return;

        const route = resolveRoute(local);
        if (route === "Welcome") return;

        navigation.reset({
          index: 0,
          routes: [{ name: route }],
        });
      } catch {
        // Stay on Welcome when session read fails.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [navigation]);

  return null;
}
