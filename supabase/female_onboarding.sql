-- Female / model onboarding schema additions
-- Run in Supabase SQL Editor after schema.sql

-- Add enum value for model role (safe if already exists)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'user_role' AND e.enumlabel = 'model'
  ) THEN
    ALTER TYPE public.user_role ADD VALUE 'model';
  END IF;
END
$$;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS gender text CHECK (gender IS NULL OR gender IN ('male', 'female'));

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_onboarding_completed boolean NOT NULL DEFAULT false;

-- female_profiles: model-specific fields (assumption: one row per user_id)
CREATE TABLE IF NOT EXISTS public.female_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  nickname text,
  avatar_id text,
  dob_dd text,
  dob_mm text,
  dob_yyyy text,
  city text,
  state text,
  primary_language text,
  secondary_languages text[] NOT NULL DEFAULT '{}',
  upi_id text,
  pan_number text,
  pan_name text,
  is_adult_confirmed boolean NOT NULL DEFAULT false,
  audio_verification_url text,
  audio_verification_duration_sec integer NOT NULL DEFAULT 0,
  verification_status public.verification_status NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- If table existed without updated_at (re-run safe):
ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS upi_id text;

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS pan_number text;

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS pan_name text;

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS interests text[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_female_profiles_user_id ON public.female_profiles(user_id);

DROP TRIGGER IF EXISTS trg_female_profiles_updated_at ON public.female_profiles;
CREATE TRIGGER trg_female_profiles_updated_at
BEFORE UPDATE ON public.female_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.female_profiles ENABLE ROW LEVEL SECURITY;

-- MVP: anon key from mobile app cannot satisfy auth.uid() without Supabase Auth.
-- Tighten these policies (Edge Function + service role, or Supabase Auth) before production.
DROP POLICY IF EXISTS female_profiles_anon_all_mvp ON public.female_profiles;
CREATE POLICY female_profiles_anon_all_mvp ON public.female_profiles
  FOR ALL TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS users_anon_update_mvp ON public.users;
CREATE POLICY users_anon_update_mvp ON public.users
  FOR UPDATE TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS users_anon_select_mvp ON public.users;
CREATE POLICY users_anon_select_mvp ON public.users
  FOR SELECT TO anon USING (true);

-- Storage bucket for audio (public read so app can store a stable getPublicUrl in female_profiles)
INSERT INTO storage.buckets (id, name, public)
VALUES ('audio-verifications', 'audio-verifications', true)
ON CONFLICT (id) DO UPDATE SET public = excluded.public;

DROP POLICY IF EXISTS audio_verifications_insert_anon ON storage.objects;
CREATE POLICY audio_verifications_insert_anon ON storage.objects
  FOR INSERT TO anon WITH CHECK (bucket_id = 'audio-verifications');

DROP POLICY IF EXISTS audio_verifications_select_anon ON storage.objects;
CREATE POLICY audio_verifications_select_anon ON storage.objects
  FOR SELECT TO anon USING (bucket_id = 'audio-verifications');

DROP POLICY IF EXISTS audio_verifications_select_public ON storage.objects;
CREATE POLICY audio_verifications_select_public ON storage.objects
  FOR SELECT TO public USING (bucket_id = 'audio-verifications');
