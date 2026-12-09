// Dynamic app config: merges app.json with build-time env variables so the
// resulting Constants.expoConfig.extra always has the Supabase keys even when
// Metro's inlining of EXPO_PUBLIC_* fails for any reason.

const appJson = require("./app.json");

module.exports = () => {
  const base = appJson.expo;
  const supabaseUrl =
    process.env.EXPO_PUBLIC_SUPABASE_URL || base.extra?.supabaseUrl || "";
  const supabaseAnonKey =
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || base.extra?.supabaseAnonKey || "";

  return {
    ...base,
    extra: {
      ...(base.extra || {}),
      supabaseUrl,
      supabaseAnonKey,
    },
  };
};
