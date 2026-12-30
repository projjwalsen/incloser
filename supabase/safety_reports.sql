-- In-app safety reports (Google Play Child Safety Standards / in-app feedback).
-- Run in Supabase SQL Editor after schema.sql and otp_schema.sql.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  CREATE TYPE public.safety_report_category AS ENUM (
    'child_safety',
    'harassment',
    'harmful_content',
    'fake_account',
    'other'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.safety_report_status AS ENUM (
    'open',
    'in_review',
    'resolved',
    'escalated',
    'dismissed'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE public.safety_report_priority AS ENUM ('standard', 'high', 'critical');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.safety_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  public_reference text NOT NULL UNIQUE,
  reporter_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reported_user_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
  reported_content_id text,
  reported_content_type text,
  category public.safety_report_category NOT NULL,
  description text NOT NULL,
  attachment_reference text,
  status public.safety_report_status NOT NULL DEFAULT 'open',
  priority public.safety_report_priority NOT NULL DEFAULT 'standard',
  moderator_notes text,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT safety_reports_description_len CHECK (char_length(trim(description)) BETWEEN 10 AND 4000)
);

CREATE INDEX IF NOT EXISTS idx_safety_reports_status ON public.safety_reports(status);
CREATE INDEX IF NOT EXISTS idx_safety_reports_priority ON public.safety_reports(priority);
CREATE INDEX IF NOT EXISTS idx_safety_reports_category ON public.safety_reports(category);
CREATE INDEX IF NOT EXISTS idx_safety_reports_reporter ON public.safety_reports(reporter_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_safety_reports_created ON public.safety_reports(created_at DESC);

DROP TRIGGER IF EXISTS trg_safety_reports_updated_at ON public.safety_reports;
CREATE TRIGGER trg_safety_reports_updated_at
BEFORE UPDATE ON public.safety_reports
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.safety_reports ENABLE ROW LEVEL SECURITY;

-- No direct anon/authenticated access; mobile uses RPC, admin uses service role.
REVOKE ALL ON public.safety_reports FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.generate_safety_report_reference()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ref text;
BEGIN
  LOOP
    ref := 'ICR-' || upper(substr(encode(gen_random_bytes(4), 'hex'), 1, 8));
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.safety_reports sr WHERE sr.public_reference = ref);
  END LOOP;
  RETURN ref;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_safety_report(
  p_access_token text,
  p_category text,
  p_description text,
  p_reported_user_id uuid DEFAULT NULL,
  p_reported_content_id text DEFAULT NULL,
  p_reported_content_type text DEFAULT NULL,
  p_attachment_reference text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_category public.safety_report_category;
  v_desc text;
  v_priority public.safety_report_priority;
  v_ref text;
  v_row public.safety_reports%ROWTYPE;
  v_recent int;
BEGIN
  IF p_access_token IS NULL OR length(trim(p_access_token)) < 16 THEN
    RAISE EXCEPTION 'invalid_session' USING ERRCODE = '28000';
  END IF;

  SELECT s.user_id
    INTO v_user_id
    FROM public.app_sessions s
   WHERE s.access_token = trim(p_access_token)
     AND s.revoked_at IS NULL
     AND s.expires_at > now()
   LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'invalid_session' USING ERRCODE = '28000';
  END IF;

  BEGIN
    v_category := p_category::public.safety_report_category;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'invalid_category' USING ERRCODE = '22023';
  END;

  v_desc := left(trim(coalesce(p_description, '')), 4000);
  IF char_length(v_desc) < 10 THEN
    RAISE EXCEPTION 'description_too_short' USING ERRCODE = '22023';
  END IF;

  SELECT count(*)::int
    INTO v_recent
    FROM public.safety_reports r
   WHERE r.reporter_user_id = v_user_id
     AND r.created_at > now() - interval '1 hour';

  IF v_recent >= 10 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = '53300';
  END IF;

  IF p_reported_user_id IS NOT NULL AND p_reported_user_id = v_user_id THEN
    RAISE EXCEPTION 'cannot_report_self' USING ERRCODE = '22023';
  END IF;

  v_priority := CASE
    WHEN v_category = 'child_safety' THEN 'critical'::public.safety_report_priority
    WHEN v_category IN ('harassment', 'harmful_content') THEN 'high'::public.safety_report_priority
    ELSE 'standard'::public.safety_report_priority
  END;

  v_ref := public.generate_safety_report_reference();

  INSERT INTO public.safety_reports (
    public_reference,
    reporter_user_id,
    reported_user_id,
    reported_content_id,
    reported_content_type,
    category,
    description,
    attachment_reference,
    priority
  ) VALUES (
    v_ref,
    v_user_id,
    p_reported_user_id,
    nullif(trim(coalesce(p_reported_content_id, '')), ''),
    nullif(trim(coalesce(p_reported_content_type, '')), ''),
    v_category,
    v_desc,
    nullif(trim(coalesce(p_attachment_reference, '')), ''),
    v_priority
  )
  RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'reportId', v_row.id,
    'publicReference', v_row.public_reference,
    'status', v_row.status,
    'priority', v_row.priority,
    'createdAt', v_row.created_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.generate_safety_report_reference() FROM PUBLIC;

REVOKE ALL ON FUNCTION public.submit_safety_report(text, text, text, uuid, text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.submit_safety_report(text, text, text, uuid, text, text, text) TO anon, authenticated;