-- Reconcile male caller charges for voice→video upgrades within the same clock minute.
-- Male rule: any billable voice/video segment rounds up to 1 minute per mode (charged at finalize if missed live).
-- Run after billing_session_split.sql and/or billing_model_payout_v2.sql.

CREATE OR REPLACE FUNCTION public.billing_reconcile_caller_call_charges(
  p_session_id uuid,
  p_caller_user_id uuid,
  p_voice_secs int,
  p_video_secs int,
  p_voice_rate numeric,
  p_video_rate numeric
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  call_row public.call_sessions;
  w_id uuid;
  bal numeric;
  rate numeric;
  mode_label text;
BEGIN
  SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id FOR UPDATE;
  IF call_row IS NULL OR call_row.caller_user_id <> p_caller_user_id THEN
    RETURN;
  END IF;

  IF p_voice_secs > 0 AND call_row.billing_caller_voice_minutes = 0 THEN
    rate := p_voice_rate;
    mode_label := 'voice';
    w_id := public.ensure_wallet_row(p_caller_user_id);
    SELECT rupee_balance INTO bal FROM public.wallets WHERE id = w_id FOR UPDATE;
    IF bal >= rate THEN
      UPDATE public.wallets SET rupee_balance = rupee_balance - rate WHERE id = w_id;
      INSERT INTO public.wallet_transactions (
        wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
      ) VALUES (
        w_id, 'debit', 'voice_charge', 0, rate, p_session_id::text,
        jsonb_build_object('sessionKind', 'call', 'reconcile', true, 'mode', mode_label)
      );
      UPDATE public.call_sessions
      SET
        billing_charged_minutes = billing_charged_minutes + 1,
        billing_total_debited_inr = billing_total_debited_inr + rate,
        billing_caller_voice_minutes = billing_caller_voice_minutes + 1,
        billing_caller_voice_inr = billing_caller_voice_inr + rate
      WHERE id = p_session_id;
    END IF;
  END IF;

  SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id FOR UPDATE;

  IF p_video_secs > 0 AND call_row.billing_caller_video_minutes = 0 THEN
    rate := p_video_rate;
    mode_label := 'video';
    w_id := public.ensure_wallet_row(p_caller_user_id);
    SELECT rupee_balance INTO bal FROM public.wallets WHERE id = w_id FOR UPDATE;
    IF bal >= rate THEN
      UPDATE public.wallets SET rupee_balance = rupee_balance - rate WHERE id = w_id;
      INSERT INTO public.wallet_transactions (
        wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
      ) VALUES (
        w_id, 'debit', 'video_charge', 0, rate, p_session_id::text,
        jsonb_build_object('sessionKind', 'call', 'reconcile', true, 'mode', mode_label)
      );
      UPDATE public.call_sessions
      SET
        billing_charged_minutes = billing_charged_minutes + 1,
        billing_total_debited_inr = billing_total_debited_inr + rate,
        billing_caller_video_minutes = billing_caller_video_minutes + 1,
        billing_caller_video_inr = billing_caller_video_inr + rate
      WHERE id = p_session_id;
    END IF;
  END IF;
END;
$$;

-- Patch finalize_session_billing (call branch): reconcile caller charges before model payout.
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

    PERFORM public.billing_reconcile_caller_call_charges(
      p_session_id,
      call_row.caller_user_id,
      voice_secs,
      video_secs,
      voice_rate,
      video_rate
    );

    SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id;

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

    SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id;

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
            'fixedChargeInr', total_fixed
          )
        );
      END IF;
    ELSE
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
      'rateInrPerMin', text_rate,
      'callerChargedMinutes', chat_row.billing_charged_minutes,
      'callerTotalDebitedInr', chat_row.billing_total_debited_inr
    );

  ELSE
    RETURN jsonb_build_object('ok', false, 'message', 'Invalid session kind');
  END IF;
END;
$$;

GRANT EXECUTE ON FUNCTION public.billing_reconcile_caller_call_charges(uuid, uuid, int, int, numeric, numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_session_billing(text, uuid) TO anon, authenticated;
