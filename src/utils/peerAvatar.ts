import { AVATARS } from "../constants/avatars";
import { FEMALE_AVATARS } from "../constants/avatarsFemale";
import type { ImageSourcePropType } from "react-native";

const DEFAULT_MALE_AVATAR = AVATARS[0]?.source;
const DEFAULT_FEMALE_AVATAR = FEMALE_AVATARS[0]?.source;

export function resolvePeerAvatarSource(
  avatarId: string | null | undefined,
  peerRole: "male" | "female"
): ImageSourcePropType {
  const catalog = peerRole === "female" ? FEMALE_AVATARS : AVATARS;
  const fallback =
    peerRole === "female" ? DEFAULT_FEMALE_AVATAR : DEFAULT_MALE_AVATAR;
  if (!avatarId) return fallback;
  return catalog.find((item) => item.id === avatarId)?.source ?? fallback;
}

export function inferPeerRoleForViewer(
  viewerRole: "male" | "female"
): "male" | "female" {
  return viewerRole === "male" ? "female" : "male";
}
