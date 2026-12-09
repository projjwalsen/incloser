-- Audio verification speak-out scripts (language-wise CMS).
-- Admin edits text; mobile shows it on AudioVerificationRecordScreen.

CREATE TABLE IF NOT EXISTS public.audio_verification_scripts (
  language_code text PRIMARY KEY
    CHECK (language_code IN ('bengali', 'hindi', 'gujarati', 'kannada', 'tamil', 'malayalam')),
  language_label text NOT NULL,
  script_text text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audio_verification_scripts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS audio_verification_scripts_select_active ON public.audio_verification_scripts;
CREATE POLICY audio_verification_scripts_select_active
  ON public.audio_verification_scripts FOR SELECT
  TO anon, authenticated
  USING (is_active = true);

-- Seed defaults (safe to re-run)
INSERT INTO public.audio_verification_scripts (language_code, language_label, script_text)
VALUES
  (
    'bengali',
    'Bengali',
    'Nomaskar, Bondhutto khub e special hoi. Ami amar priyo son bondhuder sathe Friends app e porichoi korte esechi. Ami khub e utsuk'
  ),
  (
    'hindi',
    'Hindi',
    'Namaste, Dosti bahut khaas hoti hai. Main apne priye doston se milne Friends app par aayi hoon. Main bahut utsuk hoon'
  ),
  (
    'gujarati',
    'Gujarati',
    'Namaste, Mitrata khas chhe. Hu mara priya mitro ne milva Friends app par aavi chhu. Hu bahut utsuk chhu'
  ),
  (
    'kannada',
    'Kannada',
    'Namaskara, Sneha vishēṣavāgide. Nanu nanna priya snēhitaranna Friends app nalli bēṭeyāḍalu bandidde. Nanu tumba utsukavāgi iddēne'
  ),
  (
    'tamil',
    'Tamil',
    'Vanakkam, Natpu romba vishesham. Naan en anbudana nanbarkalai Friends app-il santikka vanthullen. Naan romba aarvamaa irukken'
  ),
  (
    'malayalam',
    'Malayalam',
    'Namaskaram, Snēhaṁ viśēṣamāṇ. Ñān ente iṣṭa snēhitarēyuṁ Friends app-il kaṇṭumuṭṭānāyi vannirikkunnu. Ñān valarey utsukanayi'
  )
ON CONFLICT (language_code) DO NOTHING;

CREATE OR REPLACE FUNCTION public.get_audio_verification_scripts_public()
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    json_agg(
      json_build_object(
        'languageCode', language_code,
        'languageLabel', language_label,
        'scriptText', script_text
      )
      ORDER BY language_label
    ),
    '[]'::json
  )
  FROM public.audio_verification_scripts
  WHERE is_active = true;
$$;

GRANT EXECUTE ON FUNCTION public.get_audio_verification_scripts_public() TO anon, authenticated;
