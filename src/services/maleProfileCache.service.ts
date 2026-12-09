import AsyncStorage from "@react-native-async-storage/async-storage";

const KEY_PREFIX = "incloser_male_display_name_v1_";

export async function getMaleDisplayNameCache(userId: string): Promise<string | null> {
  const raw = await AsyncStorage.getItem(`${KEY_PREFIX}${userId}`);
  const trimmed = raw?.trim();
  return trimmed || null;
}

export async function setMaleDisplayNameCache(
  userId: string,
  displayName: string
): Promise<void> {
  const trimmed = displayName.trim();
  if (!trimmed) return;
  await AsyncStorage.setItem(`${KEY_PREFIX}${userId}`, trimmed);
}

export async function clearMaleDisplayNameCache(userId: string): Promise<void> {
  await AsyncStorage.removeItem(`${KEY_PREFIX}${userId}`);
}
