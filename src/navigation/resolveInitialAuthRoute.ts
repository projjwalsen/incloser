import type { AuthSession } from "../store/authStore";
import { isSessionValid } from "../store/authStore";
import type { LocalUserSession } from "../services/supabase/session.service";
import type { AuthStackParamList } from "./types";

/**
 * Pick the first screen after cold start when a valid session exists.
 */
export function resolveInitialAuthRoute(
  local: LocalUserSession | null,
  session: AuthSession | null
): keyof AuthStackParamList {
  if (!isSessionValid(session)) {
    return "Welcome";
  }

  const role = local?.role ?? session?.role;
  const onboardingCompleted =
    local?.onboardingCompleted ?? session?.onboardingCompleted ?? false;
  const maleOnboardingCompleted =
    local?.maleOnboardingCompleted ?? session?.maleOnboardingCompleted ?? false;

  if (role === "model") {
    return onboardingCompleted ? "FemaleHome" : "FemaleCreateProfile";
  }

  if (role === "user") {
    if (maleOnboardingCompleted || onboardingCompleted) {
      return "MaleHome";
    }
    return "Gender";
  }

  return "Welcome";
}
