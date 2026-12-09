-- Model payout v2: platform commission + fixed charge (replaces model_share_percent math).
-- Male: ceil minutes charged at start of each minute (unchanged via charge_session_minute).
-- Model: floor(duration/60) billable minutes; net = gross fees - commission% - fixed charge.
-- Run AFTER billing.sql and billing_session_split.sql.

ALTER TABLE public.app_billing_settings
  ADD COLUMN IF NOT EXISTS platform_commission_percent numeric(5, 2) NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS fixed_charge_inr numeric(10, 2) NOT NULL DEFAULT 0.50;

UPDATE public.app_billing_settings
SET
  platform_commission_percent = COALESCE(platform_commission_percent, 10),
  fixed_charge_inr = COALESCE(fixed_charge_inr, 0.50)
WHERE id = 1;

ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS billing_model_billable_minutes int NOT NULL DEFAULT 0;

-- gross_fees_inr = billable_minutes * rate (caller-side rate for that mode)
CREATE OR REPLACE FUNCTION public.billing_compute_model_net_inr(
  p_gross_fees_inr numeric,
  p_billable_minutes int,
  p_settings public.app_billing_settings
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  commission numeric;
  fixed_total numeric;
  net numeric;
BEGIN
  IF p_billable_minutes <= 0 OR p_gross_fees_inr <= 0 THEN
    RETURN jsonb_build_object(
      'grossFeesInr', 0,
      'platformCommissionInr', 0,
      'fixedChargeInr', 0,
      'netEarningInr', 0
    );
  END IF;

  commission := ROUND((p_gross_fees_inr * p_settings.platform_commission_percent / 100.0)::numeric, 2);
  fixed_total := p_settings.fixed_charge_inr;
  net := ROUND((p_gross_fees_inr - commission - fixed_total)::numeric, 2);
  IF net < 0 THEN
    net := 0;
  END IF;

  RETURN jsonb_build_object(
    'grossFeesInr', p_gross_fees_inr,
    'platformCommissionInr', commission,
    'fixedChargeInr', fixed_total,
    'netEarningInr', net
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_billing_settings_public()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'textRateInrPerMin', text_rate_inr,
    'voiceRateInrPerMin', voice_rate_inr,
    'videoRateInrPerMin', video_rate_inr,
    'modelSharePercent', model_share_percent,
    'platformCommissionPercent', platform_commission_percent,
    'fixedChargeInr', fixed_charge_inr,
    'reserveMinutes', reserve_minutes,
    'disconnectMinutes', disconnect_minutes
  )
  FROM public.app_billing_settings
  WHERE id = 1;
$$;

CREATE OR REPLACE FUNCTION public.finalize_session_billing(
  p_session_kind text,
  p_session_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.app_billing_settings;
  call_row public.call_sessions;
  chat_row public.chat_sessions;
  started timestamptz;
  ended timestamptz;
  upgraded_at timestamptz;
  total_secs int;
  voice_secs int;
  video_secs int;
  voice_rate numeric;
  video_rate numeric;
  text_rate numeric;
  m_voice_min int;
  m_video_min int;
  m_voice_inr numeric;
  m_video_inr numeric;
  gross_voice numeric;
  gross_video numeric;
  gross_text numeric;
  split_text jsonb;
  m_total_min int;
  m_total_inr numeric;
  total_gross numeric;
  total_commission numeric;
  total_fixed numeric;
  mode text;
  model_user uuid;
  w_id uuid;
BEGIN
  SELECT * INTO s FROM public.app_billing_settings WHERE id = 1;
  voice_rate := s.voice_rate_inr;
  video_rate := s.video_rate_inr;
  text_rate := s.text_rate_inr;

  IF p_session_kind = 'call' THEN
    SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id;
    IF call_row IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Session not found');
    END IF;

    started := COALESCE(call_row.connected_at, call_row.created_at);
    ended := COALESCE(call_row.ended_at, now());
    upgraded_at := call_row.voice_to_video_at;
    total_secs := GREATEST(0, EXTRACT(EPOCH FROM (ended - started))::int);

    IF call_row.call_type = 'video' AND upgraded_at IS NOT NULL AND upgraded_at >= started AND upgraded_at <= ended THEN
      voice_secs := GREATEST(0, EXTRACT(EPOCH FROM (upgraded_at - started))::int);
      video_secs := GREATEST(0, EXTRACT(EPOCH FROM (ended - upgraded_at))::int);
    ELSIF call_row.call_type = 'video' THEN
      voice_secs := 0;
      video_secs := total_secs;
    ELSE
      voice_secs := total_secs;
      video_secs := 0;
    END IF;

    m_voice_min := GREATEST(0, FLOOR(voice_secs / 60.0)::int);
    m_video_min := GREATEST(0, FLOOR(video_secs / 60.0)::int);
    gross_voice := ROUND((m_voice_min * voice_rate)::numeric, 2);
    gross_video := ROUND((m_video_min * video_rate)::numeric, 2);
    total_gross := gross_voice + gross_video;
    m_total_min := m_voice_min + m_video_min;

    IF m_total_min > 0 THEN
      total_commission := ROUND((total_gross * s.platform_commission_percent / 100.0)::numeric, 2);
      total_fixed := s.fixed_charge_inr;
      m_total_inr := ROUND((total_gross - total_commission - total_fixed)::numeric, 2);
      IF m_total_inr < 0 THEN m_total_inr := 0; END IF;
      IF total_gross > 0 THEN
        m_voice_inr := ROUND(m_total_inr * (gross_voice / total_gross), 2);
        m_video_inr := m_total_inr - m_voice_inr;
      ELSE
        m_voice_inr := 0;
        m_video_inr := 0;
      END IF;
    ELSE
      total_commission := 0;
      total_fixed := 0;
      m_total_inr := 0;
      m_voice_inr := 0;
      m_video_inr := 0;
    END IF;

    mode := CASE WHEN call_row.call_type = 'video' THEN 'video' ELSE 'voice' END;

    IF NOT call_row.billing_finalized THEN
      UPDATE public.call_sessions
      SET
        billing_model_voice_minutes = m_voice_min,
        billing_model_video_minutes = m_video_min,
        billing_model_voice_inr = m_voice_inr,
        billing_model_video_inr = m_video_inr,
        billing_model_credited_inr = m_total_inr,
        billing_finalized = true
      WHERE id = p_session_id;

      model_user := call_row.receiver_user_id;
      IF m_total_inr > 0 AND model_user IS NOT NULL THEN
        w_id := public.ensure_wallet_row(model_user);
        UPDATE public.wallets SET rupee_balance = rupee_balance + m_total_inr WHERE id = w_id;
        INSERT INTO public.wallet_transactions (
          wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
        ) VALUES (
          w_id, 'credit', 'model_earning', 0, m_total_inr, p_session_id::text,
          jsonb_build_object(
            'sessionKind', p_session_kind,
            'modelVoiceMinutes', m_voice_min,
            'modelVideoMinutes', m_video_min,
            'modelMinutes', m_total_min,
            'grossFeesInr', total_gross,
            'platformCommissionInr', total_commission,
            'fixedChargeInr', total_fixed,
            'platformCommissionPercent', s.platform_commission_percent
          )
        );
      END IF;
    ELSE
      m_voice_min := COALESCE(NULLIF(call_row.billing_model_voice_minutes, 0), m_voice_min);
      m_video_min := COALESCE(NULLIF(call_row.billing_model_video_minutes, 0), m_video_min);
      m_voice_inr := COALESCE(call_row.billing_model_voice_inr, 0);
      m_video_inr := COALESCE(call_row.billing_model_video_inr, 0);
      m_total_min := m_voice_min + m_video_min;
      m_total_inr := COALESCE(call_row.billing_model_credited_inr, 0);
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'alreadyFinalized', call_row.billing_finalized,
      'mode', mode,
      'upgraded', (upgraded_at IS NOT NULL),
      'durationSeconds', total_secs,
      'voiceSeconds', voice_secs,
      'videoSeconds', video_secs,
      'modelMinutes', m_total_min,
      'modelEarningInr', m_total_inr,
      'modelVoiceMinutes', m_voice_min,
      'modelVideoMinutes', m_video_min,
      'modelVoiceInr', m_voice_inr,
      'modelVideoInr', m_video_inr,
      'grossFeesInr', total_gross,
      'platformCommissionInr', total_commission,
      'fixedChargeInr', total_fixed,
      'platformCommissionPercent', s.platform_commission_percent,
      'rateInrPerMin', public.billing_rate_for_mode(mode, mode),
      'voiceRateInrPerMin', voice_rate,
      'videoRateInrPerMin', video_rate,
      'callerChargedMinutes', call_row.billing_charged_minutes,
      'callerTotalDebitedInr', call_row.billing_total_debited_inr,
      'callerVoiceMinutes', call_row.billing_caller_voice_minutes,
      'callerVideoMinutes', call_row.billing_caller_video_minutes,
      'callerVoiceInr', call_row.billing_caller_voice_inr,
      'callerVideoInr', call_row.billing_caller_video_inr
    );

  ELSIF p_session_kind = 'chat' THEN
    SELECT * INTO chat_row FROM public.chat_sessions WHERE id = p_session_id;
    IF chat_row IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Session not found');
    END IF;

    started := COALESCE(chat_row.timer_started_at, chat_row.connected_at, chat_row.created_at);
    ended := COALESCE(chat_row.ended_at, now());
    total_secs := GREATEST(0, EXTRACT(EPOCH FROM (ended - started))::int);
    m_voice_min := GREATEST(0, FLOOR(total_secs / 60.0)::int);
    gross_text := ROUND((m_voice_min * text_rate)::numeric, 2);
    split_text := public.billing_compute_model_net_inr(gross_text, m_voice_min, s);
    m_voice_inr := (split_text->>'netEarningInr')::numeric;
    total_gross := (split_text->>'grossFeesInr')::numeric;
    total_commission := (split_text->>'platformCommissionInr')::numeric;
    total_fixed := (split_text->>'fixedChargeInr')::numeric;

    IF NOT chat_row.billing_finalized THEN
      UPDATE public.chat_sessions
      SET
        billing_model_billable_minutes = m_voice_min,
        billing_model_credited_inr = m_voice_inr,
        billing_finalized = true
      WHERE id = p_session_id;

      model_user := chat_row.receiver_user_id;
      IF m_voice_inr > 0 AND model_user IS NOT NULL THEN
        w_id := public.ensure_wallet_row(model_user);
        UPDATE public.wallets SET rupee_balance = rupee_balance + m_voice_inr WHERE id = w_id;
        INSERT INTO public.wallet_transactions (
          wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
        ) VALUES (
          w_id, 'credit', 'model_earning', 0, m_voice_inr, p_session_id::text,
          jsonb_build_object(
            'sessionKind', p_session_kind,
            'modelMinutes', m_voice_min,
            'grossFeesInr', total_gross,
            'platformCommissionInr', total_commission,
            'fixedChargeInr', total_fixed,
            'platformCommissionPercent', s.platform_commission_percent,
            'rateInrPerMin', text_rate
          )
        );
      END IF;
    ELSE
      m_voice_min := COALESCE(NULLIF(chat_row.billing_model_billable_minutes, 0), m_voice_min);
      m_voice_inr := COALESCE(chat_row.billing_model_credited_inr, 0);
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'alreadyFinalized', chat_row.billing_finalized,
      'mode', 'text',
      'upgraded', false,
      'durationSeconds', total_secs,
      'modelMinutes', m_voice_min,
      'modelEarningInr', m_voice_inr,
      'grossFeesInr', total_gross,
      'platformCommissionInr', total_commission,
      'fixedChargeInr', total_fixed,
      'platformCommissionPercent', s.platform_commission_percent,
      'rateInrPerMin', text_rate,
      'callerChargedMinutes', chat_row.billing_charged_minutes,
      'callerTotalDebitedInr', chat_row.billing_total_debited_inr
    );

  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Invalid session kind');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_model_ledger_summary_public(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  talk_mins int;
  balance numeric;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN jsonb_build_object('totalTalktimeMinutes', 0, 'redeemableBalanceInr', 0);
  END IF;

  SELECT COALESCE(SUM(sub.mins), 0)::int
  INTO talk_mins
  FROM (
    SELECT (billing_model_voice_minutes + billing_model_video_minutes) AS mins
    FROM public.call_sessions
    WHERE receiver_user_id = p_user_id AND status = 'ended'
    UNION ALL
    SELECT billing_model_billable_minutes
    FROM public.chat_sessions
    WHERE receiver_user_id = p_user_id AND status = 'ended'
  ) sub;

  balance := public.get_wallet_balance_inr(p_user_id);

  RETURN jsonb_build_object(
    'totalTalktimeMinutes', talk_mins,
    'redeemableBalanceInr', balance
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_model_ledger_public(
  p_user_id uuid,
  p_filter text DEFAULT 'all',
  p_limit int DEFAULT 50,
  p_offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  result jsonb;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.occurred_at DESC), '[]'::jsonb)
  INTO result
  FROM (
    SELECT *
    FROM (
      SELECT
        wt.id::text AS id,
        wt.created_at AS occurred_at,
        CASE
          WHEN cs.id IS NOT NULL AND cs.call_type = 'video' THEN 'video'
          WHEN cs.id IS NOT NULL THEN 'voice'
          WHEN ch.id IS NOT NULL THEN 'chat'
          ELSE 'all'
        END AS filter_mode,
        CASE
          WHEN cs.id IS NOT NULL AND cs.call_type = 'video' THEN 'Video call'
          WHEN cs.id IS NOT NULL THEN 'Voice call'
          WHEN ch.id IS NOT NULL THEN 'Text chat'
          ELSE 'Session earning'
        END AS title,
        COALESCE(mp.nickname, 'User') AS peer_name,
        COALESCE(
          (wt.meta->>'modelMinutes')::int,
          cs.billing_model_voice_minutes + cs.billing_model_video_minutes,
          ch.billing_model_billable_minutes,
          0
        ) AS duration_minutes,
        wt.reference_id AS session_id,
        wt.amount_rupees AS amount_inr,
        COALESCE((wt.meta->>'grossFeesInr')::numeric, 0) AS gross_fees_inr,
        COALESCE((wt.meta->>'platformCommissionInr')::numeric, 0) AS platform_commission_inr,
        COALESCE((wt.meta->>'fixedChargeInr')::numeric, 0) AS fixed_charge_inr
      FROM public.wallet_transactions wt
      JOIN public.wallets w ON w.id = wt.wallet_id
      LEFT JOIN public.call_sessions cs ON cs.id::text = wt.reference_id
      LEFT JOIN public.chat_sessions ch ON ch.id::text = wt.reference_id
      LEFT JOIN public.profiles mp
        ON mp.user_id = COALESCE(cs.caller_user_id, ch.caller_user_id)
      WHERE w.user_id = p_user_id
        AND wt.source = 'model_earning'
        AND wt.transaction_type = 'credit'
    ) rows
    WHERE p_filter = 'all' OR rows.filter_mode = p_filter
    ORDER BY occurred_at DESC
    LIMIT GREATEST(1, LEAST(p_limit, 100))
    OFFSET GREATEST(0, p_offset)
  ) t;

  RETURN result;
END;
$$;

GRANT EXECUTE ON FUNCTION public.billing_compute_model_net_inr(numeric, int, public.app_billing_settings) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_session_billing(text, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_billing_settings_public() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_model_ledger_summary_public(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_model_ledger_public(uuid, text, int, int) TO anon, authenticated;
