import type { Ionicons } from "@expo/vector-icons";

const ALLOWED = new Set<string>([
  "bulb-outline",
  "trending-up",
  "logo-whatsapp",
  "people-outline",
  "megaphone-outline",
  "chatbubbles-outline",
  "shield-checkmark-outline",
  "star-outline",
  "cash-outline",
  "videocam-outline",
]);

export function resolveGrowthTipIcon(iconKey?: string | null): keyof typeof Ionicons.glyphMap {
  const key = iconKey?.trim();
  if (key && ALLOWED.has(key)) {
    return key as keyof typeof Ionicons.glyphMap;
  }
  return "bulb-outline";
}