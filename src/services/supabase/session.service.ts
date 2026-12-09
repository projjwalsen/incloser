import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const STORAGE_KEY = "incloser_local_user_session_v1";

/** Minimal client-side session for routing (not Supabase Auth JWT). */
export type LocalUserSession = {
  userId: string;
  phone: string;
  role: "model" | "user";
  onboardingCompleted: boolean;
  /** When role is "user", set true after male onboarding so cold start can open MaleHome. */
  maleOnboardingCompleted?: boolean;
  /** Cached display name for male home greeting. */
  displayName?: string;
};

function parseSession(raw: string | null): LocalUserSession | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as LocalUserSession;
    if (
      typeof v?.userId === "string" &&
      typeof v?.phone === "string" &&
      (v.role === "model" || v.role === "user") &&
      typeof v.onboardingCompleted === "boolean"
    ) {
      return v;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function persistLocalUserSession(data: LocalUserSession): Promise<void> {
  const json = JSON.stringify(data);
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(STORAGE_KEY, json);
    return;
  }
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, json);
  } catch {
    await AsyncStorage.setItem(STORAGE_KEY, json);
  }
}

const SECURE_READ_TIMEOUT_MS = 8000;

async function readSecureStoreWithTimeout(key: string): Promise<string | null> {
  return Promise.race([
    SecureStore.getItemAsync(key),
    new Promise<null>((resolve) => {
      setTimeout(() => resolve(null), SECURE_READ_TIMEOUT_MS);
    }),
  ]);
}

export async function getLocalUserSession(): Promise<LocalUserSession | null> {
  if (Platform.OS === "web") {
    return parseSession(await AsyncStorage.getItem(STORAGE_KEY));
  }
  const [fromSecure, fromAsync] = await Promise.all([
    readSecureStoreWithTimeout(STORAGE_KEY).catch(() => null),
    AsyncStorage.getItem(STORAGE_KEY),
  ]);
  return parseSession(fromSecure) ?? parseSession(fromAsync);
}

export async function clearLocalUserSession(): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(STORAGE_KEY);
    return;
  }
  try {
    await SecureStore.deleteItemAsync(STORAGE_KEY);
  } catch {
    // ignore
  }
  await AsyncStorage.removeItem(STORAGE_KEY);
}
