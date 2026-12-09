-- Stores the model's availability before a call sets them to `busy`.
-- Run after female_online_status_02_apply.sql and female_online_status_busy.sql

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS online_status_before_busy public.model_online_status;

COMMENT ON COLUMN public.female_profiles.online_status_before_busy IS
  'Snapshot of online_status when entering busy; used to restore after remote hangup.';
