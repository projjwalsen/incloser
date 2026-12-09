import { FEMALE_AVATARS } from "../../constants/avatarsFemale";
import type { FriendItem } from "../../constants/mockFriends";
import { getSupabase } from "../../lib/supabase";
import { fetchBillingSettings, rateForMode } from "./billing.service";
import {
  MODEL_ONLINE_STATUS,
  isVoiceOnlineStatus,
  normalizeModelOnlineStatus,
  type ModelOnlineStatus,
} from "./femaleOnlineStatus.service";
import { PRESENCE_STALE_TEXT_AFTER_MS } from "../../config/agoraConfig";
import { isHeartbeatFresh } from "./femalePresence.service";

export type OnlineModelsMode = "voice" | "text";

type UserEligibilityRow = {
  is_active: boolean | null;
  is_onboarding_completed: boolean | null;
};

type FemaleProfileRow = {
  id: string;
  user_id: string;
  nickname: string | null;
  avatar_id: string | null;
  city: string | null;
  state: string | null;
  dob_dd: string | null;
  dob_mm: string | null;
  dob_yyyy: string | null;
  primary_language: string | null;
  secondary_languages: string[] | null;
  interests: string[] | null;
  verification_status: string | null;
  online_status: string | null;
  online_heartbeat_at?: string | null;
  rating_avg?: number | null;
  rating_count?: number | null;
  users?: UserEligibilityRow | UserEligibilityRow[] | null;
};

const DEFAULT_AVATAR = require("../../../assets/images/female_profile.png");

const PROFILE_SELECT =
  "id,user_id,nickname,avatar_id,city,state,dob_dd,dob_mm,dob_yyyy,primary_language,secondary_languages,interests,verification_status,online_status,online_heartbeat_at,rating_avg,rating_count,users(is_active,is_onboarding_completed)";

function resolveUserEligibility(
  users: FemaleProfileRow["users"]
): UserEligibilityRow | null {
  if (!users) return null;
  if (Array.isArray(users)) return users[0] ?? null;
  return users;
}

/** Same bar as female home: approved profile, or activated account in users. */
export function isModelEligibleForMaleDiscovery(row: FemaleProfileRow): boolean {
  if (row.verification_status === "approved") return true;
  const user = resolveUserEligibility(row.users);
  return Boolean(user?.is_active && user?.is_onboarding_completed);
}

function matchesOnlineMode(
  normalized: ModelOnlineStatus | null,
  mode: OnlineModelsMode
): boolean {
  if (!normalized) return false;
  if (
    normalized === MODEL_ONLINE_STATUS.OFFLINE ||
    normalized === MODEL_ONLINE_STATUS.BLOCKED ||
    normalized === MODEL_ONLINE_STATUS.BUSY
  ) {
    return false;
  }
  if (mode === "text") {
    return normalized === MODEL_ONLINE_STATUS.TEXT;
  }
  return isVoiceOnlineStatus(normalized);
}

function calcAge(
  dobYyyy: string | null | undefined,
  dobMm: string | null | undefined,
  dobDd: string | null | undefined
): number {
  const year = Number.parseInt(dobYyyy ?? "", 10);
  if (!Number.isFinite(year) || year < 1900) return 25;

  const month = Math.max(1, Number.parseInt(dobMm ?? "1", 10)) - 1;
  const day = Math.max(1, Number.parseInt(dobDd ?? "1", 10));
  const today = new Date();
  const birthday = new Date(year, month, day);
  let age = today.getFullYear() - birthday.getFullYear();
  const hadBirthday =
    today.getMonth() > birthday.getMonth() ||
    (today.getMonth() === birthday.getMonth() && today.getDate() >= birthday.getDate());
  if (!hadBirthday) age -= 1;
  return Math.max(age, 18);
}

function formatLanguageLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase();
}

function mapInterestsToTags(interests: string[] | null | undefined): string[] {
  if (!interests?.length) return ["Friendship"];
  return interests
    .map((item) => {
      const t = item.trim();
      if (!t) return "";
      return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase();
    })
    .filter(Boolean);
}

function resolveAvatarSource(avatarId: string | null | undefined) {
  const match = FEMALE_AVATARS.find((a) => a.id === avatarId);
  return match?.source ?? DEFAULT_AVATAR;
}

function mapRowToFriendItem(
  row: FemaleProfileRow,
  pricePerMin: number
): FriendItem | null {
  const normalized = normalizeModelOnlineStatus(row.online_status);
  if (!normalized) return null;

  const languages = [
    row.primary_language,
    ...(Array.isArray(row.secondary_languages) ? row.secondary_languages : []),
  ]
    .map((lang) => formatLanguageLabel(lang ?? ""))
    .filter(Boolean);

  const supportsVideo =
    normalized === MODEL_ONLINE_STATUS.VOICE_AND_VIDEO ||
    row.online_status === "call_and_video";

  const ratingCount = Math.max(0, Number(row.rating_count ?? 0));
  const ratingAvg = Number(row.rating_avg ?? 0);

  return {
    id: row.id,
    userId: row.user_id,
    name: row.nickname?.trim() || "Model",
    age: calcAge(row.dob_yyyy, row.dob_mm, row.dob_dd),
    city: row.city?.trim() || "—",
    state: row.state?.trim() || "—",
    tags: mapInterestsToTags(row.interests),
    languages: languages.length ? languages : ["—"],
    rating: ratingCount > 0 ? ratingAvg : 0,
    ratingCount,
    verified: row.verification_status === "approved",
    status: normalized === MODEL_ONLINE_STATUS.BUSY ? "busy" : "online",
    pricePerMin,
    avatar: resolveAvatarSource(row.avatar_id),
    supportsVideo,
    onlineStatus: normalized,
  };
}

function sortOnlineModels(items: FriendItem[]): FriendItem[] {
  return [...items].sort((a, b) => {
    if (a.supportsVideo !== b.supportsVideo) {
      return a.supportsVideo ? -1 : 1;
    }
    return a.name.localeCompare(b.name);
  });
}

function isModelPresentlyOnline(row: FemaleProfileRow, mode: OnlineModelsMode): boolean {
  const normalized = normalizeModelOnlineStatus(row.online_status);
  if (!matchesOnlineMode(normalized, mode)) return false;

  // Fallback query omits heartbeat — trust voice/text status for discovery.
  if (row.online_heartbeat_at === undefined) {
    return true;
  }

  if (mode === "text") {
    // Text availability is explicit (online_status=text). Heartbeat can lapse while
    // in a call; still list if status is text and heartbeat is missing or recent.
    if (!row.online_heartbeat_at) {
      return true;
    }
    return isHeartbeatFresh(
      row.online_heartbeat_at,
      Date.now(),
      PRESENCE_STALE_TEXT_AFTER_MS
    );
  }

  return isHeartbeatFresh(row.online_heartbeat_at);
}

function rowsToFriendItems(
  rows: FemaleProfileRow[],
  mode: OnlineModelsMode,
  pricePerMin: number
): FriendItem[] {
  return rows
    .filter((row) => isModelEligibleForMaleDiscovery(row))
    .filter((row) => isModelPresentlyOnline(row, mode))
    .map((row) => mapRowToFriendItem(row, pricePerMin))
    .filter((item): item is FriendItem => item !== null);
}

async function resolveDiscoveryRateInr(mode: OnlineModelsMode): Promise<number> {
  if (!getSupabase()) {
    return mode === "text" ? 2 : 5;
  }
  try {
    const settings = await fetchBillingSettings();
    return rateForMode(settings, mode === "text" ? "text" : "voice");
  } catch {
    return mode === "text" ? 2 : 5;
  }
}

async function fetchDiscoverableProfiles(): Promise<FemaleProfileRow[]> {
  const supabase = getSupabase();
  if (!supabase) {
    return [];
  }

  const { data, error } = await supabase
    .from("female_profiles")
    .select(PROFILE_SELECT)
    .order("updated_at", { ascending: false });

  if (error) {
    if (__DEV__) {
      console.warn("[onlineModels] fetchDiscoverableProfiles:", error.message);
    }

    const { data: fallbackData, error: fallbackError } = await supabase
      .from("female_profiles")
      .select(
        "id,user_id,nickname,avatar_id,city,state,dob_dd,dob_mm,dob_yyyy,primary_language,secondary_languages,interests,verification_status,online_status,online_heartbeat_at"
      )
      .eq("verification_status", "approved")
      .order("updated_at", { ascending: false });

    if (fallbackError) {
      if (__DEV__) {
        console.warn("[onlineModels] fallback:", fallbackError.message);
      }
      return [];
    }
    return (fallbackData ?? []) as FemaleProfileRow[];
  }

  return (data ?? []) as FemaleProfileRow[];
}

export async function fetchOnlineModels(mode: OnlineModelsMode): Promise<FriendItem[]> {
  const [rows, pricePerMin] = await Promise.all([
    fetchDiscoverableProfiles(),
    resolveDiscoveryRateInr(mode),
  ]);
  return sortOnlineModels(rowsToFriendItems(rows, mode, pricePerMin));
}
