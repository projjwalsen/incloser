import { env } from "../../config/env";
import { useAuthStore } from "../../store/authStore";
import type { Dob } from "../../store/onboardingStore";
import {
  completeFemaleOnboarding,
  enqueueAudioVerification,
  registerFemaleUser,
  upsertFemaleProfile,
} from "../supabase/onboarding.service";
import { persistLocalUserSession } from "../supabase/session.service";
import { uploadAudioVerification } from "../supabase/storage.service";
import { FEMALE_AVATARS } from "../../constants/avatarsFemale";

export type CompleteFemaleRegistrationInput = {
  phone: string;
  countryCode: string;
  gender: string | null;
  nickname: string;
  avatarId: string | null;
  dob: Dob;
  city: string;
  state: string;
  agencyCode?: string | null;
  language: string | null;
  secondaryLanguages: string[];
  isAdultConfirmed: boolean;
  audioVerificationUri: string | null;
  audioVerificationDurationSec: number;
};

export type CompleteFemaleRegistrationResult = {
  userId: string;
  audioVerificationUrl: string | null;
  mock: boolean;
};

function randomUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function validate(input: CompleteFemaleRegistrationInput): void {
  const errors: string[] = [];
  if (!input.phone?.trim()) errors.push("Phone is required.");
  if (!input.countryCode?.trim()) errors.push("Country code is required.");
  if (input.gender !== "female") errors.push("Gender must be female for this flow.");
  if (!input.nickname?.trim()) errors.push("Nickname is required.");
  if (!input.dob?.dd || !input.dob?.mm || !input.dob?.yyyy) errors.push("Date of birth is required.");
  if (!input.city?.trim()) errors.push("City is required.");
  if (!input.state?.trim()) errors.push("State is required.");
  if (!input.language) errors.push("Primary language is required.");
  if (!input.isAdultConfirmed) errors.push("Adult confirmation is required.");
  if (!input.audioVerificationUri?.trim()) errors.push("Audio verification is required.");
  if (input.audioVerificationDurationSec < 1) errors.push("Invalid audio duration.");

  if (errors.length) {
    throw new Error(errors.join(" "));
  }
}

function getRandomFemaleAvatarId(): string | null {
  if (!FEMALE_AVATARS.length) return null;
  const randomIndex = Math.floor(Math.random() * FEMALE_AVATARS.length);
  return FEMALE_AVATARS[randomIndex]?.id ?? null;
}

/**
 * Orchestrates Supabase user update, storage upload, female_profiles upsert, onboarding flag, and local session.
 * If Supabase env is missing, persists a mock session only (no remote writes).
 */
export async function completeFemaleRegistration(
  input: CompleteFemaleRegistrationInput
): Promise<CompleteFemaleRegistrationResult> {
  const resolvedAvatarId = input.avatarId?.trim() || getRandomFemaleAvatarId();
  validate({ ...input, avatarId: resolvedAvatarId });

  const sessionUserId = useAuthStore.getState().session?.userId;

  if (!env.isSupabaseConfigured) {
    const userId = sessionUserId ?? randomUuid();
    await persistLocalUserSession({
      userId,
      phone: input.phone.trim(),
      role: "model",
      onboardingCompleted: true,
    });
    return { userId, audioVerificationUrl: null, mock: true };
  }

  if (!sessionUserId) {
    throw new Error("Please verify your phone number before completing registration.");
  }

  const userId = sessionUserId;

  try {
    await registerFemaleUser({
      userId,
      phone: input.phone.trim(),
      countryCode: input.countryCode.trim(),
    });

    const audioVerificationUrl = await uploadAudioVerification(
      input.audioVerificationUri!,
      userId
    );

    await upsertFemaleProfile({
      userId,
      nickname: input.nickname.trim(),
      avatarId: resolvedAvatarId,
      dobDd: input.dob.dd,
      dobMm: input.dob.mm,
      dobYyyy: input.dob.yyyy,
      city: input.city.trim(),
      state: input.state.trim(),
      primaryLanguage: input.language!,
      secondaryLanguages: input.secondaryLanguages,
      isAdultConfirmed: input.isAdultConfirmed,
      audioVerificationUrl,
      audioVerificationDurationSec: input.audioVerificationDurationSec,
      agencyCode: input.agencyCode?.trim() || null,
    });

    await enqueueAudioVerification({
      userId,
      audioUrl: audioVerificationUrl,
      durationSec: input.audioVerificationDurationSec,
    });

    await completeFemaleOnboarding({ userId });

    await persistLocalUserSession({
      userId,
      phone: input.phone.trim(),
      role: "model",
      onboardingCompleted: true,
    });

    return { userId, audioVerificationUrl, mock: false };
  } catch (e) {
    const message = e instanceof Error ? e.message : "Registration failed.";
    throw new Error(message);
  }
}
