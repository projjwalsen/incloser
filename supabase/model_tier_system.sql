-- Model tier / badge system (Bronze → Kohinoor) driven by lifetime completed calls.
-- Run in Supabase SQL Editor after call_sessions.sql.
-- Admin-backend manages rows; mobile reads via get_model_tier_progress_public.

CREATE TABLE IF NOT EXISTS public.model_tier_definitions (
  id text PRIMARY KEY,
  display_name text NOT NULL,
  min_lifetime_calls bigint NOT NULL DEFAULT 0 CHECK (min_lifetime_calls >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  benefits_markdown text,
  card_gradient jsonb NOT NULL DEFAULT '["#6B4423","#A97142","#CD9B5C"]'::jsonb,
  bar_gradient jsonb NOT NULL DEFAULT '["#F0D5B8","#CD9B5C","#A97142"]'::jsonb,
  accent text NOT NULL DEFAULT '#A97142',
  trophy_color text NOT NULL DEFAULT '#E8C19A',
  shadow_color text NOT NULL DEFAULT '#6B4423',
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz
);

COMMENT ON TABLE public.model_tier_definitions IS
  'Configurable model rank tiers unlocked by lifetime completed calls (receiver, ended, connected).';

INSERT INTO public.model_tier_definitions (
  id, display_name, min_lifetime_calls, sort_order, benefits_markdown,
  card_gradient, bar_gradient, accent, trophy_color, shadow_color
) VALUES
  (
    'bronze', 'Bronze', 0, 1,
    'Starting tier for all models. Tier benefits will be announced soon.',
    '["#6B4423","#A97142","#CD9B5C"]'::jsonb,
    '["#F0D5B8","#CD9B5C","#A97142"]'::jsonb,
    '#A97142', '#E8C19A', '#6B4423'
  ),
  (
    'silver', 'Silver', 10, 2,
    'Unlocked at 10 lifetime calls. Benefits coming soon.',
    '["#64748B","#94A3B8","#CBD5E1"]'::jsonb,
    '["#E2E8F0","#94A3B8","#64748B"]'::jsonb,
    '#64748B', '#E2E8F0', '#475569'
  ),
  (
    'gold', 'Gold', 100, 3,
    'Unlocked at 100 lifetime calls. Benefits coming soon.',
    '["#B45309","#D97706","#FBBF24"]'::jsonb,
    '["#FDE68A","#FBBF24","#D97706"]'::jsonb,
    '#B45309', '#FDE68A', '#92400E'
  ),
  (
    'platinum', 'Platinum', 1000, 4,
    'Unlocked at 1,000 lifetime calls. Benefits coming soon.',
    '["#0F172A","#334155","#94A3B8"]'::jsonb,
    '["#E2E8F0","#CBD5E1","#64748B"]'::jsonb,
    '#334155', '#F8FAFC', '#0F172A'
  ),
  (
    'kohinoor', 'Kohinoor', 100000, 5,
    'Unlocked at 100,000 lifetime calls. Benefits coming soon.',
    '["#2E1065","#6D28D9","#A855F7","#E879F9"]'::jsonb,
    '["#C4B5FD","#A855F7","#6D28D9"]'::jsonb,
    '#6D28D9', '#F5D0FE', '#4C1D95'
  )
ON CONFLICT (id) DO NOTHING;

CREATE INDEX IF NOT EXISTS model_tier_definitions_active_sort_idx
  ON public.model_tier_definitions (is_active, sort_order);

ALTER TABLE public.model_tier_definitions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS model_tier_definitions_select_active ON public.model_tier_definitions;
CREATE POLICY model_tier_definitions_select_active
  ON public.model_tier_definitions FOR SELECT
  USING (is_active = true);

CREATE OR REPLACE FUNCTION public.count_model_lifetime_calls(p_model_user_id uuid)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::bigint
  FROM public.call_sessions cs
  WHERE cs.receiver_user_id = p_model_user_id
    AND cs.status = 'ended'
    AND cs.connected_at IS NOT NULL;
$$;

CREATE OR REPLACE FUNCTION public.get_model_tier_definitions_public()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    jsonb_agg(
      jsonb_build_object(
        'id', t.id,
        'displayName', t.display_name,
        'minLifetimeCalls', t.min_lifetime_calls,
        'sortOrder', t.sort_order,
        'benefitsMarkdown', t.benefits_markdown,
        'cardGradient', t.card_gradient,
        'barGradient', t.bar_gradient,
        'accent', t.accent,
        'trophyColor', t.trophy_color,
        'shadowColor', t.shadow_color
      )
      ORDER BY t.sort_order ASC, t.min_lifetime_calls ASC
    ),
    '[]'::jsonb
  )
  FROM public.model_tier_definitions t
  WHERE t.is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.get_model_tier_progress_public(p_model_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_calls bigint;
  v_current public.model_tier_definitions%ROWTYPE;
  v_next public.model_tier_definitions%ROWTYPE;
  v_tiers jsonb;
  v_span bigint;
  v_in_tier bigint;
BEGIN
  IF p_model_user_id IS NULL THEN
    RETURN jsonb_build_object(
      'lifetimeCalls', 0,
      'currentTier', NULL,
      'nextTier', NULL,
      'progressCalls', 0,
      'progressTargetCalls', 1,
      'progressRatio', 0,
      'tiers', public.get_model_tier_definitions_public()
    );
  END IF;

  v_calls := public.count_model_lifetime_calls(p_model_user_id);
  v_tiers := public.get_model_tier_definitions_public();

  SELECT * INTO v_current
  FROM public.model_tier_definitions t
  WHERE t.is_active = true
    AND t.min_lifetime_calls <= v_calls
  ORDER BY t.min_lifetime_calls DESC, t.sort_order DESC
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT * INTO v_current
    FROM public.model_tier_definitions t
    WHERE t.is_active = true
    ORDER BY t.sort_order ASC, t.min_lifetime_calls ASC
    LIMIT 1;
  END IF;

  SELECT * INTO v_next
  FROM public.model_tier_definitions t
  WHERE t.is_active = true
    AND t.min_lifetime_calls > v_calls
  ORDER BY t.min_lifetime_calls ASC, t.sort_order ASC
  LIMIT 1;

  IF v_next.id IS NOT NULL THEN
    v_span := GREATEST(1, v_next.min_lifetime_calls - v_current.min_lifetime_calls);
    v_in_tier := GREATEST(0, v_calls - v_current.min_lifetime_calls);
  ELSE
    v_span := 1;
    v_in_tier := GREATEST(0, v_calls - v_current.min_lifetime_calls);
  END IF;

  RETURN jsonb_build_object(
    'lifetimeCalls', v_calls,
    'currentTier', jsonb_build_object(
      'id', v_current.id,
      'displayName', v_current.display_name,
      'minLifetimeCalls', v_current.min_lifetime_calls,
      'sortOrder', v_current.sort_order,
      'benefitsMarkdown', v_current.benefits_markdown,
      'cardGradient', v_current.card_gradient,
      'barGradient', v_current.bar_gradient,
      'accent', v_current.accent,
      'trophyColor', v_current.trophy_color,
      'shadowColor', v_current.shadow_color
    ),
    'nextTier', CASE
      WHEN v_next.id IS NULL THEN NULL
      ELSE jsonb_build_object(
        'id', v_next.id,
        'displayName', v_next.display_name,
        'minLifetimeCalls', v_next.min_lifetime_calls,
        'sortOrder', v_next.sort_order,
        'benefitsMarkdown', v_next.benefits_markdown,
        'cardGradient', v_next.card_gradient,
        'barGradient', v_next.bar_gradient,
        'accent', v_next.accent,
        'trophyColor', v_next.trophy_color,
        'shadowColor', v_next.shadow_color
      )
    END,
    'progressCalls', v_in_tier,
    'progressTargetCalls', v_span,
    'progressRatio', LEAST(1, v_in_tier::numeric / v_span::numeric),
    'tiers', v_tiers
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.count_model_lifetime_calls(uuid) TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_model_tier_definitions_public() TO authenticated, anon;
GRANT EXECUTE ON FUNCTION public.get_model_tier_progress_public(uuid) TO authenticated, anon;