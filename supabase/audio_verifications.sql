-- Audio verification queue for female models (admin review)
-- Run in Supabase SQL Editor after female_onboarding.sql

CREATE TABLE IF NOT EXISTS public.audio_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.female_profiles(id) ON DELETE CASCADE,
  audio_url text,
  duration_seconds integer NOT NULL DEFAULT 0,
  status public.verification_status NOT NULL DEFAULT 'pending',
  note text,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audio_verifications_model_id ON public.audio_verifications(model_id);
CREATE INDEX IF NOT EXISTS idx_audio_verifications_status ON public.audio_verifications(status);

DROP TRIGGER IF EXISTS trg_audio_verifications_updated_at ON public.audio_verifications;
CREATE TRIGGER trg_audio_verifications_updated_at
BEFORE UPDATE ON public.audio_verifications
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.audio_verifications ENABLE ROW LEVEL SECURITY;

-- MVP: allow mobile app (anon) to insert a pending row after onboarding upload
DROP POLICY IF EXISTS audio_verifications_anon_insert_mvp ON public.audio_verifications;
CREATE POLICY audio_verifications_anon_insert_mvp ON public.audio_verifications
  FOR INSERT TO anon WITH CHECK (true);

-- MVP: mobile app reads latest status for home screen (tighten before production)
DROP POLICY IF EXISTS audio_verifications_anon_select_mvp ON public.audio_verifications;
CREATE POLICY audio_verifications_anon_select_mvp ON public.audio_verifications
  FOR SELECT TO anon USING (true);
