-- Post-migration verification for safety_reports (read-only checks).
-- Run in Supabase SQL Editor after applying safety_reports.sql.

-- 1) Table and RPC exist
SELECT to_regclass('public.safety_reports') AS safety_reports_table;
SELECT proname
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public' AND proname = 'submit_safety_report';

-- 2) RLS enabled; no broad policies for anon/authenticated
SELECT c.relname, c.relrowsecurity AS rls_enabled
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public' AND c.relname = 'safety_reports';

SELECT polname, roles, cmd
FROM pg_policies
WHERE schemaname = 'public' AND tablename = 'safety_reports';

-- 3) Execute grant only on submit RPC (not on helper)
SELECT p.proname,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_exec,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_exec
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('submit_safety_report', 'generate_safety_report_reference');

-- 4) Invalid session should fail (replace token with garbage)
-- SELECT public.submit_safety_report(
--   'invalid-token-for-test-only-12345',
--   'other',
--   'This is a test report description.',
--   NULL, NULL, NULL, NULL
-- );