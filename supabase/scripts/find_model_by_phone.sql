-- Find a model by phone (Supabase SQL Editor).
-- Change the digits in the WHERE clause if needed.

SELECT u.id AS user_id,
       u.phone,
       u.role,
       u.is_active,
       u.is_onboarding_completed,
       fp.id AS female_profile_id,
       fp.nickname,
       fp.verification_status,
       (fp.audio_verification_url IS NOT NULL) AS has_audio_url,
       fp.created_at
FROM public.users u
LEFT JOIN public.female_profiles fp ON fp.user_id = u.id
WHERE u.phone ILIKE '%9932122999%'
   OR u.phone ILIKE '%+919932122999%';