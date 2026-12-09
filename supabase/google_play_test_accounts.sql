-- =============================================================================
-- Google Play / QA test accounts (static phone login — see GOOGLE_PLAY_TEST.md)
-- Run once in Supabase SQL Editor after schema + female_onboarding + billing.
-- =============================================================================

-- Male (caller) test user — phone +919999900001
INSERT INTO public.users (phone, country_code, role, gender, is_onboarding_completed, is_active)
VALUES ('+919999900001', '+91', 'user', 'male', true, true)
ON CONFLICT (phone) DO UPDATE SET
  role = 'user',
  gender = 'male',
  is_onboarding_completed = true,
  is_active = true,
  updated_at = now();

INSERT INTO public.profiles (user_id, nickname, gender, city, state, primary_language, avatar_url)
SELECT u.id, 'Google Test Male', 'male', 'Mumbai', 'Maharashtra', 'English', 'M2'
FROM public.users u
WHERE u.phone = '+919999900001'
ON CONFLICT (user_id) DO UPDATE SET
  nickname = EXCLUDED.nickname,
  gender = EXCLUDED.gender,
  city = EXCLUDED.city,
  state = EXCLUDED.state,
  primary_language = EXCLUDED.primary_language,
  avatar_url = EXCLUDED.avatar_url,
  updated_at = now();

INSERT INTO public.wallets (user_id, token_balance, rupee_balance)
SELECT u.id, 0, 500
FROM public.users u
WHERE u.phone = '+919999900001'
ON CONFLICT (user_id) DO UPDATE SET
  rupee_balance = GREATEST(public.wallets.rupee_balance, 500),
  updated_at = now();

-- Model (host) test user — phone +919999900002
INSERT INTO public.users (phone, country_code, role, gender, is_onboarding_completed, is_active)
VALUES ('+919999900002', '+91', 'model', 'female', true, true)
ON CONFLICT (phone) DO UPDATE SET
  role = 'model',
  gender = 'female',
  is_onboarding_completed = true,
  is_active = true,
  updated_at = now();

INSERT INTO public.female_profiles (
  user_id,
  nickname,
  avatar_id,
  city,
  state,
  primary_language,
  is_adult_confirmed,
  verification_status
)
SELECT u.id, 'Google Test Model', 'F2', 'Mumbai', 'Maharashtra', 'English', true, 'approved'
FROM public.users u
WHERE u.phone = '+919999900002'
ON CONFLICT (user_id) DO UPDATE SET
  nickname = EXCLUDED.nickname,
  avatar_id = EXCLUDED.avatar_id,
  city = EXCLUDED.city,
  state = EXCLUDED.state,
  primary_language = EXCLUDED.primary_language,
  is_adult_confirmed = true,
  verification_status = 'approved',
  updated_at = now();

INSERT INTO public.wallets (user_id, token_balance, rupee_balance)
SELECT u.id, 0, 0
FROM public.users u
WHERE u.phone = '+919999900002'
ON CONFLICT (user_id) DO NOTHING;
