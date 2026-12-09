-- Add `busy` to model_online_status (model on an active voice/video call).
-- Run as its own query AFTER female_online_status_01_enum.sql and _02_apply.sql

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'busy'
  ) THEN
    ALTER TYPE public.model_online_status ADD VALUE 'busy';
  END IF;
END
$$;

COMMENT ON COLUMN public.female_profiles.online_status IS
  'Model availability: offline | voice_call | voice_and_video | text | busy | blocked';
