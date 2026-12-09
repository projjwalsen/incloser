import Constants from "expo-constants";

type ExtraConfig = {
  supabaseUrl?: string;
  supabaseAnonKey?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExtraConfig;

export const supabaseConfig = {
  url: extra.supabaseUrl ?? "",
  anonKey: extra.supabaseAnonKey ?? "",
};

