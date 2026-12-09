-- billing_session_split.sql
-- Adds voice/video split + correct floor-based model minutes + caller totals.
-- Run AFTER billing.sql. Idempotent.

ALTER TABLE public.call_sessions
  ADD COLUMN IF NOT EXISTS voice_to_video_at timestamptz,
  ADD COLUMN IF NOT EXISTS billing_caller_voice_minutes int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_caller_video_minutes int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_caller_voice_inr numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_caller_video_inr numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_model_voice_minutes int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_model_video_minutes int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_model_voice_inr numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS billing_model_video_inr numeric(12, 2) NOT NULL DEFAULT 0;

-- Replace charge_session_minute so it also accumulates per-mode caller totals.
CREATE OR REPLACE FUNCTION public.charge_session_minute(
  p_session_kind text,
  p_session_id uuid,
  p_caller_user_id uuid,
  p_minute_index int
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.app_billing_settings;
  rate numeric;
  w_id uuid;
  bal numeric;
  call_row public.call_sessions;
  chat_row public.chat_sessions;
  mode text;
  txn_source public.transaction_source;
  charged int;
BEGIN
  IF p_minute_index < 1 THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Invalid minute');
  END IF;

  SELECT * INTO s FROM public.app_billing_settings WHERE id = 1;

  IF p_session_kind = 'call' THEN
    SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id;
    IF call_row IS NULL OR call_row.caller_user_id <> p_caller_user_id THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Invalid call session');
    END IF;
    IF call_row.status NOT IN ('connecting', 'active') THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Call not active');
    END IF;
    charged := call_row.billing_charged_minutes;
    mode := CASE WHEN call_row.call_type = 'video' THEN 'video' ELSE 'voice' END;
  ELSIF p_session_kind = 'chat' THEN
    SELECT * INTO chat_row FROM public.chat_sessions WHERE id = p_session_id;
    IF chat_row IS NULL OR chat_row.caller_user_id <> p_caller_user_id THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Invalid chat session');
    END IF;
    IF chat_row.status NOT IN ('connecting', 'active') OR chat_row.text_unlocked IS NOT TRUE THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Chat not billable yet');
    END IF;
    charged := chat_row.billing_charged_minutes;
    mode := 'text';
  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Invalid session kind');
  END IF;

  IF charged >= p_minute_index THEN
    bal := public.get_wallet_balance_inr(p_caller_user_id);
    rate := public.billing_rate_for_mode(mode, mode);
    RETURN jsonb_build_object(
      'ok', true,
      'alreadyCharged', true,
      'balanceInr', bal,
      'rateInrPerMin', rate
    );
  END IF;

  IF p_minute_index <> charged + 1 THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Minute out of order');
  END IF;

  rate := public.billing_rate_for_mode(mode, mode);
  w_id := public.ensure_wallet_row(p_caller_user_id);
  SELECT rupee_balance INTO bal FROM public.wallets WHERE id = w_id FOR UPDATE;

  IF bal < rate THEN
    RETURN jsonb_build_object(
      'ok', false,
      'insufficient', true,
      'balanceInr', bal,
      'rateInrPerMin', rate,
      'message', 'You have not enough balance please add fund'
    );
  END IF;

  txn_source := CASE
    WHEN mode = 'text' THEN 'text_charge'::public.transaction_source
    WHEN mode = 'video' THEN 'video_charge'::public.transaction_source
    ELSE 'voice_charge'::public.transaction_source
  END;

  UPDATE public.wallets
  SET rupee_balance = rupee_balance - rate
  WHERE id = w_id
  RETURNING rupee_balance INTO bal;

  INSERT INTO public.wallet_transactions (
    wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
  ) VALUES (
    w_id, 'debit', txn_source, 0, rate, p_session_id::text,
    jsonb_build_object('sessionKind', p_session_kind, 'minuteIndex', p_minute_index, 'mode', mode)
  );

  IF p_session_kind = 'call' THEN
    UPDATE public.call_sessions
    SET
      billing_charged_minutes = billing_charged_minutes + 1,
      billing_total_debited_inr = billing_total_debited_inr + rate,
      billing_caller_voice_minutes = billing_caller_voice_minutes + CASE WHEN mode = 'voice' THEN 1 ELSE 0 END,
      billing_caller_video_minutes = billing_caller_video_minutes + CASE WHEN mode = 'video' THEN 1 ELSE 0 END,
      billing_caller_voice_inr     = billing_caller_voice_inr     + CASE WHEN mode = 'voice' THEN rate ELSE 0 END,
      billing_caller_video_inr     = billing_caller_video_inr     + CASE WHEN mode = 'video' THEN rate ELSE 0 END
    WHERE id = p_session_id;
  ELSE
    UPDATE public.chat_sessions
    SET
      billing_charged_minutes = billing_charged_minutes + 1,
      billing_total_debited_inr = billing_total_debited_inr + rate
    WHERE id = p_session_id;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'balanceInr', bal,
    'rateInrPerMin', rate,
    'minuteIndex', p_minute_index
  );
END;
$$;

-- Replace finalize_session_billing to:
--  * Use FLOOR(seconds/60) for the model's billable minutes.
--  * Split voice vs video portions when the call was upgraded.
--  * Return caller totals for the male spending popup.
--  * Return same payload (FLOOR + split) even when already finalized.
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
  m_total_min int;
  m_total_inr numeric;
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

    -- Compute per-mode seconds.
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
    m_voice_inr := ROUND((m_voice_min * voice_rate * s.model_share_percent / 100.0)::numeric, 2);
    m_video_inr := ROUND((m_video_min * video_rate * s.model_share_percent / 100.0)::numeric, 2);
    m_total_min := m_voice_min + m_video_min;
    m_total_inr := m_voice_inr + m_video_inr;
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
        UPDATE public.wallets
        SET rupee_balance = rupee_balance + m_total_inr
        WHERE id = w_id;
        INSERT INTO public.wallet_transactions (
          wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
        ) VALUES (
          w_id, 'credit', 'model_earning', 0, m_total_inr, p_session_id::text,
          jsonb_build_object(
            'sessionKind', p_session_kind,
            'modelVoiceMinutes', m_voice_min,
            'modelVideoMinutes', m_video_min,
            'modelVoiceInr', m_voice_inr,
            'modelVideoInr', m_video_inr,
            'sharePercent', s.model_share_percent
          )
        );
      END IF;
    ELSE
      -- Already finalized: prefer stored split if present, else fall back to recomputed.
      m_voice_min := COALESCE(NULLIF(call_row.billing_model_voice_minutes, 0), m_voice_min);
      m_video_min := COALESCE(NULLIF(call_row.billing_model_video_minutes, 0), m_video_min);
      m_voice_inr := COALESCE(NULLIF(call_row.billing_model_voice_inr, 0), m_voice_inr);
      m_video_inr := COALESCE(NULLIF(call_row.billing_model_video_inr, 0), m_video_inr);
      m_total_min := m_voice_min + m_video_min;
      m_total_inr := COALESCE(NULLIF(call_row.billing_model_credited_inr, 0), m_voice_inr + m_video_inr);
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'alreadyFinalized', call_row.billing_finalized,
      'mode', mode,
      'upgraded', (upgraded_at IS NOT NULL),
      'durationSeconds', total_secs,
      'voiceSeconds', voice_secs,
      'videoSeconds', video_secs,

      -- Model (floor minutes, share-percent based)
      'modelMinutes', m_total_min,
      'modelEarningInr', m_total_inr,
      'modelVoiceMinutes', m_voice_min,
      'modelVideoMinutes', m_video_min,
      'modelVoiceInr', m_voice_inr,
      'modelVideoInr', m_video_inr,
      'sharePercent', s.model_share_percent,
      'rateInrPerMin', public.billing_rate_for_mode(mode, mode),
      'voiceRateInrPerMin', voice_rate,
      'videoRateInrPerMin', video_rate,

      -- Caller (male) — ceiling minutes locked at minute boundaries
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
    m_voice_inr := ROUND((m_voice_min * text_rate * s.model_share_percent / 100.0)::numeric, 2);

    IF NOT chat_row.billing_finalized THEN
      UPDATE public.chat_sessions
      SET
        billing_model_credited_inr = m_voice_inr,
        billing_finalized = true
      WHERE id = p_session_id;

      model_user := chat_row.receiver_user_id;
      IF m_voice_inr > 0 AND model_user IS NOT NULL THEN
        w_id := public.ensure_wallet_row(model_user);
        UPDATE public.wallets
        SET rupee_balance = rupee_balance + m_voice_inr
        WHERE id = w_id;
        INSERT INTO public.wallet_transactions (
          wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
        ) VALUES (
          w_id, 'credit', 'model_earning', 0, m_voice_inr, p_session_id::text,
          jsonb_build_object(
            'sessionKind', p_session_kind,
            'modelMinutes', m_voice_min,
            'rateInrPerMin', text_rate,
            'sharePercent', s.model_share_percent
          )
        );
      END IF;
    ELSE
      m_voice_inr := COALESCE(NULLIF(chat_row.billing_model_credited_inr, 0), m_voice_inr);
    END IF;

    RETURN jsonb_build_object(
      'ok', true,
      'alreadyFinalized', chat_row.billing_finalized,
      'mode', 'text',
      'upgraded', false,
      'durationSeconds', total_secs,
      'modelMinutes', m_voice_min,
      'modelEarningInr', m_voice_inr,
      'sharePercent', s.model_share_percent,
      'rateInrPerMin', text_rate,
      'callerChargedMinutes', chat_row.billing_charged_minutes,
      'callerTotalDebitedInr', chat_row.billing_total_debited_inr
    );

  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Invalid session kind');
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.charge_session_minute(text, uuid, uuid, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_session_billing(text, uuid) TO anon, authenticated;
