-- STEP 2 of 2 — Run AFTER female_online_status_01_enum.sql (separate SQL Editor run)
--
-- Column, legacy row fixes, index. Safe to re-run (idempotent).

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS online_status public.model_online_status NOT NULL DEFAULT 'offline';

-- Only needed when legacy labels still exist as row values (rename did not run)
UPDATE public.female_profiles
SET online_status = 'voice_call'::public.model_online_status
WHERE online_status::text = 'call';

UPDATE public.female_profiles
SET online_status = 'voice_and_video'::public.model_online_status
WHERE online_status::text = 'call_and_video';

UPDATE public.female_profiles
SET online_status = 'text'::public.model_online_status
WHERE online_status::text = 'chat';

CREATE INDEX IF NOT EXISTS idx_female_profiles_online_status
  ON public.female_profiles(online_status);

COMMENT ON COLUMN public.female_profiles.online_status IS
  'Model availability: offline | voice_call | voice_and_video | text | blocked';
