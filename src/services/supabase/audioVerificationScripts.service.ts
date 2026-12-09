import { requireSupabase } from "../../lib/supabase";

/** Offline fallback if CMS RPC is unavailable */
export const DEFAULT_AUDIO_VERIFICATION_SCRIPTS: Record<string, string> = {
  bengali:
    "Nomaskar, Bondhutto khub e special hoi. Ami amar priyo son bondhuder sathe Friends app e porichoi korte esechi. Ami khub e utsuk",
  hindi:
    "Namaste, Dosti bahut khaas hoti hai. Main apne priye doston se milne Friends app par aayi hoon. Main bahut utsuk hoon",
  gujarati:
    "Namaste, Mitrata khas chhe. Hu mara priya mitro ne milva Friends app par aavi chhu. Hu bahut utsuk chhu",
  kannada:
    "Namaskara, Sneha vishēṣavāgide. Nanu nanna priya snēhitaranna Friends app nalli bēṭeyāḍalu bandidde. Nanu tumba utsukavāgi iddēne",
  tamil:
    "Vanakkam, Natpu romba vishesham. Naan en anbudana nanbarkalai Friends app-il santikka vanthullen. Naan romba aarvamaa irukken",
  malayalam:
    "Namaskaram, Snēhaṁ viśēṣamāṇ. Ñān ente iṣṭa snēhitarēyuṁ Friends app-il kaṇṭumuṭṭānāyi vannirikkunnu. Ñān valarey utsukanayi",
};

export type AudioVerificationScriptMap = Record<string, string>;

export async function fetchAudioVerificationScripts(): Promise<AudioVerificationScriptMap> {
  try {
    const supabase = requireSupabase();
    const { data, error } = await supabase.rpc("get_audio_verification_scripts_public");
    if (error || !data) {
      if (__DEV__) console.warn("[audioVerificationScripts]", error?.message);
      return { ...DEFAULT_AUDIO_VERIFICATION_SCRIPTS };
    }
    const rows = Array.isArray(data) ? data : [];
    const map: AudioVerificationScriptMap = { ...DEFAULT_AUDIO_VERIFICATION_SCRIPTS };
    for (const raw of rows) {
      const row = raw as Record<string, unknown>;
      const code = String(row.languageCode ?? "").trim();
      const text = String(row.scriptText ?? "").trim();
      if (code && text) map[code] = text;
    }
    return map;
  } catch (e) {
    if (__DEV__) {
      console.warn(
        "[audioVerificationScripts]",
        e instanceof Error ? e.message : "Failed to load scripts",
      );
    }
    return { ...DEFAULT_AUDIO_VERIFICATION_SCRIPTS };
  }
}

export function scriptForLanguage(
  scripts: AudioVerificationScriptMap,
  language: string | null | undefined,
): string {
  const key = language || "bengali";
  return scripts[key] || scripts.bengali || DEFAULT_AUDIO_VERIFICATION_SCRIPTS.bengali;
}
