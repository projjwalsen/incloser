-- Model presence heartbeat (run after female_online_status_01_enum + _02_apply + busy)
-- Apps send a heartbeat every ~10s while on the waiting screen; stale >15s => treat as offline.

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS online_heartbeat_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_female_profiles_online_heartbeat
  ON public.female_profiles (online_heartbeat_at DESC);

COMMENT ON COLUMN public.female_profiles.online_heartbeat_at IS
  'Last heartbeat from model app while online; NULL or older than ~15s means offline for discovery.';
