/**
 * Central env access for Expo.
 *
 * Metro (babel-preset-expo) inlines `process.env.EXPO_PUBLIC_*` at build time,
 * but ONLY when written as a plain MemberExpression (no optional chaining,
 * no dynamic keys). Keep these two lines exactly as-is.
 */
import Constants from "expo-constants";

const RAW_PUBLIC_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const RAW_PUBLIC_ANON = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

type Extra = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

function getEmbeddedExtra(): Extra {
  const fromExpo = Constants.expoConfig?.extra;
  if (fromExpo && typeof fromExpo === "object" && !Array.isArray(fromExpo)) {
    return fromExpo as Extra;
  }
  const manifest = Constants.manifest as { extra?: Extra } | null;
  if (manifest?.extra && typeof manifest.extra === "object") {
    return manifest.extra;
  }
  const m2 = Constants.manifest2 as {
    extra?: { expoClient?: { extra?: Extra } };
  } | null;
  const clientExtra = m2?.extra?.expoClient?.extra;
  if (clientExtra && typeof clientExtra === "object") {
    return clientExtra;
  }
  return {};
}

const extra = getEmbeddedExtra();

const PUBLIC_SUPABASE_URL = typeof RAW_PUBLIC_URL === "string" ? RAW_PUBLIC_URL.trim() : "";
const PUBLIC_SUPABASE_ANON_KEY =
  typeof RAW_PUBLIC_ANON === "string" ? RAW_PUBLIC_ANON.trim() : "";

function resolveUrl(): string {
  if (PUBLIC_SUPABASE_URL) return PUBLIC_SUPABASE_URL;
  if (extra.supabaseUrl) return extra.supabaseUrl.trim();
  return "";
}

function resolveAnonKey(): string {
  if (PUBLIC_SUPABASE_ANON_KEY) return PUBLIC_SUPABASE_ANON_KEY;
  if (extra.supabaseAnonKey) return extra.supabaseAnonKey.trim();
  return "";
}

if (__DEV__) {
  if (!resolveUrl() || !resolveAnonKey()) {
    console.warn(
      "[env] Supabase config missing. " +
        "url=" +
        (resolveUrl() ? "set" : "MISSING") +
        " anon=" +
        (resolveAnonKey() ? "set" : "MISSING")
    );
  }
}

export const env = {
  get supabaseUrl(): string {
    return resolveUrl();
  },
  get supabaseAnonKey(): string {
    return resolveAnonKey();
  },
  get isSupabaseConfigured(): boolean {
    return Boolean(resolveUrl() && resolveAnonKey());
  },
};
