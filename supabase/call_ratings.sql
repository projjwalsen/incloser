-- Post-call model ratings (male → model) + admin feature toggle.
-- Run in Supabase SQL Editor after call_sessions.sql and female_onboarding.sql.

CREATE TABLE IF NOT EXISTS public.app_feature_settings (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  after_call_rating_enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.app_feature_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.female_profiles
  ADD COLUMN IF NOT EXISTS rating_avg numeric(4, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS rating_count int NOT NULL DEFAULT 0;

COMMENT ON COLUMN public.female_profiles.rating_avg IS
  'Average star rating from completed voice/video calls (1–5).';
COMMENT ON COLUMN public.female_profiles.rating_count IS
  'Number of call ratings received.';

CREATE TABLE IF NOT EXISTS public.call_session_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  call_session_id uuid NOT NULL REFERENCES public.call_sessions(id) ON DELETE CASCADE,
  caller_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  model_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stars smallint NOT NULL CHECK (stars >= 1 AND stars <= 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (call_session_id, caller_user_id)
);

CREATE INDEX IF NOT EXISTS idx_call_session_ratings_model
  ON public.call_session_ratings (model_user_id, created_at DESC);

ALTER TABLE public.app_feature_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_session_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS app_feature_settings_read ON public.app_feature_settings;
CREATE POLICY app_feature_settings_read ON public.app_feature_settings
  FOR SELECT TO anon, authenticated USING (true);

-- Writes go through SECURITY DEFINER RPCs only.
DROP POLICY IF EXISTS call_session_ratings_read ON public.call_session_ratings;
CREATE POLICY call_session_ratings_read ON public.call_session_ratings
  FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public.get_app_feature_settings_public()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'afterCallRatingEnabled',
    COALESCE(
      (SELECT after_call_rating_enabled FROM public.app_feature_settings WHERE id = 1),
      true
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.submit_call_session_rating(
  p_caller_user_id uuid,
  p_call_session_id uuid,
  p_stars int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enabled boolean;
  v_session public.call_sessions%ROWTYPE;
  v_existing uuid;
BEGIN
  IF p_caller_user_id IS NULL OR p_call_session_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Missing caller or session');
  END IF;

  IF p_stars IS NULL OR p_stars < 1 OR p_stars > 5 THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Rating must be between 1 and 5 stars');
  END IF;

  SELECT after_call_rating_enabled INTO v_enabled
  FROM public.app_feature_settings
  WHERE id = 1;

  IF NOT COALESCE(v_enabled, true) THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Call ratings are disabled');
  END IF;

  SELECT * INTO v_session
  FROM public.call_sessions
  WHERE id = p_call_session_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Call session not found');
  END IF;

  IF v_session.caller_user_id IS DISTINCT FROM p_caller_user_id THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Not allowed to rate this call');
  END IF;

  IF v_session.status IS DISTINCT FROM 'ended' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Call must be ended before rating');
  END IF;

  SELECT id INTO v_existing
  FROM public.call_session_ratings
  WHERE call_session_id = p_call_session_id
    AND caller_user_id = p_caller_user_id;

  IF v_existing IS NOT NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Already rated this call');
  END IF;

  INSERT INTO public.call_session_ratings (
    call_session_id,
    caller_user_id,
    model_user_id,
    stars
  )
  VALUES (
    p_call_session_id,
    p_caller_user_id,
    v_session.receiver_user_id,
    p_stars
  );

  UPDATE public.female_profiles fp
  SET
    rating_count = fp.rating_count + 1,
    rating_avg = ROUND(
      ((fp.rating_avg * fp.rating_count) + p_stars::numeric) / (fp.rating_count + 1),
      2
    ),
    updated_at = now()
  WHERE fp.user_id = v_session.receiver_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'modelUserId', v_session.receiver_user_id,
    'stars', p_stars
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_app_feature_settings_public() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_call_session_rating(uuid, uuid, int) TO anon, authenticated;

-- ---------------------------------------------------------------------------
-- Chat session ratings + unified submit (text / voice / video sessions)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.chat_session_ratings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_session_id uuid NOT NULL REFERENCES public.chat_sessions(id) ON DELETE CASCADE,
  caller_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  model_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stars smallint NOT NULL CHECK (stars >= 1 AND stars <= 5),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chat_session_id, caller_user_id)
);

CREATE INDEX IF NOT EXISTS idx_chat_session_ratings_model
  ON public.chat_session_ratings (model_user_id, created_at DESC);

ALTER TABLE public.chat_session_ratings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_session_ratings_read ON public.chat_session_ratings;
CREATE POLICY chat_session_ratings_read ON public.chat_session_ratings
  FOR SELECT TO anon, authenticated USING (true);

CREATE OR REPLACE FUNCTION public._apply_model_rating(p_model_user_id uuid, p_stars int)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.female_profiles fp
  SET
    rating_count = fp.rating_count + 1,
    rating_avg = ROUND(
      ((fp.rating_avg * fp.rating_count) + p_stars::numeric) / (fp.rating_count + 1),
      2
    ),
    updated_at = now()
  WHERE fp.user_id = p_model_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_session_rating(
  p_caller_user_id uuid,
  p_session_kind text,
  p_session_id uuid,
  p_stars int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_enabled boolean;
  v_call public.call_sessions%ROWTYPE;
  v_chat public.chat_sessions%ROWTYPE;
  v_existing uuid;
BEGIN
  IF p_caller_user_id IS NULL OR p_session_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Missing caller or session');
  END IF;

  IF p_stars IS NULL OR p_stars < 1 OR p_stars > 5 THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Rating must be between 1 and 5 stars');
  END IF;

  SELECT after_call_rating_enabled INTO v_enabled
  FROM public.app_feature_settings WHERE id = 1;

  IF NOT COALESCE(v_enabled, true) THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Session ratings are disabled');
  END IF;

  IF p_session_kind = 'call' THEN
    SELECT * INTO v_call FROM public.call_sessions WHERE id = p_session_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Call session not found');
    END IF;
    IF v_call.caller_user_id IS DISTINCT FROM p_caller_user_id THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Not allowed to rate this session');
    END IF;
    IF v_call.status IS DISTINCT FROM 'ended' THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Session must be ended before rating');
    END IF;
    SELECT id INTO v_existing FROM public.call_session_ratings
    WHERE call_session_id = p_session_id AND caller_user_id = p_caller_user_id;
    IF v_existing IS NOT NULL THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Already rated this session');
    END IF;
    INSERT INTO public.call_session_ratings (call_session_id, caller_user_id, model_user_id, stars)
    VALUES (p_session_id, p_caller_user_id, v_call.receiver_user_id, p_stars);
    PERFORM public._apply_model_rating(v_call.receiver_user_id, p_stars);
    RETURN jsonb_build_object('ok', true, 'modelUserId', v_call.receiver_user_id, 'stars', p_stars);

  ELSIF p_session_kind = 'chat' THEN
    SELECT * INTO v_chat FROM public.chat_sessions WHERE id = p_session_id;
    IF NOT FOUND THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Chat session not found');
    END IF;
    IF v_chat.caller_user_id IS DISTINCT FROM p_caller_user_id THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Not allowed to rate this session');
    END IF;
    IF v_chat.status IS DISTINCT FROM 'ended' THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Session must be ended before rating');
    END IF;
    SELECT id INTO v_existing FROM public.chat_session_ratings
    WHERE chat_session_id = p_session_id AND caller_user_id = p_caller_user_id;
    IF v_existing IS NOT NULL THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Already rated this session');
    END IF;
    INSERT INTO public.chat_session_ratings (chat_session_id, caller_user_id, model_user_id, stars)
    VALUES (p_session_id, p_caller_user_id, v_chat.receiver_user_id, p_stars);
    PERFORM public._apply_model_rating(v_chat.receiver_user_id, p_stars);
    RETURN jsonb_build_object('ok', true, 'modelUserId', v_chat.receiver_user_id, 'stars', p_stars);

  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Invalid session kind');
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_session_rating(uuid, text, uuid, int) TO anon, authenticated;
