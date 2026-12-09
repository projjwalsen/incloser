-- Male profiles RLS for anon mobile app (run in Supabase SQL Editor).
-- Tighten before production (Supabase Auth or Edge Functions with service role).

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_anon_all_mvp ON public.profiles;
CREATE POLICY profiles_anon_all_mvp ON public.profiles
  FOR ALL TO anon USING (true) WITH CHECK (true);
