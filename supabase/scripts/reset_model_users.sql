-- Reset model (female) users for registration testing
-- Run in Supabase Dashboard → SQL Editor
--
-- Option A: Delete ALL model users
-- Option B: Delete one phone only (edit the phone value in section B)

-- ---------------------------------------------------------------------------
-- Preview (run first)
-- ---------------------------------------------------------------------------
SELECT id, phone, role, gender, is_onboarding_completed, created_at
FROM public.users
WHERE role = 'model'
ORDER BY created_at DESC;

-- ---------------------------------------------------------------------------
-- A) Delete ALL model users (female registration test data)
-- Cascades: female_profiles, wallets, app_sessions, profiles (if any)
-- ---------------------------------------------------------------------------
-- DELETE FROM public.users WHERE role = 'model';

-- Clear OTP sessions for those phones (uncomment after reviewing preview)
-- DELETE FROM public.otp_sessions
-- WHERE phone IN (SELECT phone FROM public.users WHERE role = 'model');

-- ---------------------------------------------------------------------------
-- B) Delete ONE phone only (replace with your number, E.164 and 10-digit)
-- ---------------------------------------------------------------------------
-- DELETE FROM public.otp_sessions
-- WHERE phone IN ('+919876543210', '9876543210');

-- DELETE FROM public.users
-- WHERE phone IN ('+919876543210', '9876543210');

-- ---------------------------------------------------------------------------
-- Verify
-- ---------------------------------------------------------------------------
-- SELECT * FROM public.users WHERE phone IN ('+919876543210', '9876543210');
-- SELECT * FROM public.female_profiles;
