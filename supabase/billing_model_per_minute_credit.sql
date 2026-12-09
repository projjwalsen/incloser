-- Model earnings: credit immediately when the male wallet is debited (same minute index).
-- Male: still charged at the start of each billed minute (ceil via charge_session_minute).
-- Model: one payout per successful male charge; commission per minute; session fixed fee on first credit only.
-- finalize_session_billing: reconcile missed caller debits + mark finalized — no lump payout at end.
-- Run AFTER billing_session_split.sql and billing_model_payout_v2.sql (or billing_caller_mode_reconcile.sql).

CREATE OR REPLACE FUNCTION public.billing_model_net_for_minute(
  p_gross_inr numeric,
  p_apply_session_fixed boolean,
  p_settings public.app_billing_settings
)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  commission numeric;
  fixed_part numeric;
  net numeric;
BEGIN
  IF p_gross_inr <= 0 THEN
    RETURN jsonb_build_object(
      'grossFeesInr', 0,
      'platformCommissionInr', 0,
      'fixedChargeInr', 0,
      'netEarningInr', 0
    );
  END IF;

  commission := ROUND((p_gross_inr * p_settings.platform_commission_percent / 100.0)::numeric, 2);
  fixed_part := CASE WHEN p_apply_session_fixed THEN p_settings.fixed_charge_inr ELSE 0 END;
  net := ROUND((p_gross_inr - commission - fixed_part)::numeric, 2);
  IF net < 0 THEN
    net := 0;
  END IF;

  RETURN jsonb_build_object(
    'grossFeesInr', p_gross_inr,
    'platformCommissionInr', commission,
    'fixedChargeInr', fixed_part,
    'netEarningInr', net
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.billing_credit_model_for_charged_minute(
  p_session_kind text,
  p_session_id uuid,
  p_model_user_id uuid,
  p_mode text,
  p_gross_inr numeric,
  p_minute_index int,
  p_from_reconcile boolean DEFAULT false
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  s public.app_billing_settings;
  call_row public.call_sessions;
  chat_row public.chat_sessions;
  apply_fixed boolean;
  split jsonb;
  net numeric;
  comm numeric;
  fixed numeric;
  w_id uuid;
BEGIN
  IF p_model_user_id IS NULL OR p_gross_inr <= 0 THEN
    RETURN 0;
  END IF;

  SELECT * INTO s FROM public.app_billing_settings WHERE id = 1;

  IF p_session_kind = 'call' THEN
    SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id FOR UPDATE;
    IF call_row IS NULL THEN
      RETURN 0;
    END IF;
    apply_fixed := COALESCE(call_row.billing_model_credited_inr, 0) <= 0;
  ELSIF p_session_kind = 'chat' THEN
    SELECT * INTO chat_row FROM public.chat_sessions WHERE id = p_session_id FOR UPDATE;
    IF chat_row IS NULL THEN
      RETURN 0;
    END IF;
    apply_fixed := COALESCE(chat_row.billing_model_credited_inr, 0) <= 0;
  ELSE
    RETURN 0;
  END IF;

  split := public.billing_model_net_for_minute(p_gross_inr, apply_fixed, s);
  net := (split->>'netEarningInr')::numeric;
  comm := (split->>'platformCommissionInr')::numeric;
  fixed := (split->>'fixedChargeInr')::numeric;

  IF net > 0 THEN
    w_id := public.ensure_wallet_row(p_model_user_id);
    UPDATE public.wallets SET rupee_balance = rupee_balance + net WHERE id = w_id;
    INSERT INTO public.wallet_transactions (
      wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
    ) VALUES (
      w_id,
      'credit',
      'model_earning',
      0,
      net,
      p_session_id::text,
      jsonb_build_object(
        'sessionKind', p_session_kind,
        'mode', p_mode,
        'minuteIndex', p_minute_index,
        'perMinuteCredit', true,
        'reconcile', p_from_reconcile,
        'grossFeesInr', p_gross_inr,
        'platformCommissionInr', comm,
        'fixedChargeInr', fixed,
        'platformCommissionPercent', s.platform_commission_percent
      )
    );
  END IF;

  IF p_session_kind = 'call' THEN
    UPDATE public.call_sessions
    SET
      billing_model_credited_inr = billing_model_credited_inr + net,
      billing_model_voice_minutes = billing_model_voice_minutes
        + CASE WHEN p_mode = 'voice' THEN 1 ELSE 0 END,
      billing_model_video_minutes = billing_model_video_minutes
        + CASE WHEN p_mode = 'video' THEN 1 ELSE 0 END,
      billing_model_voice_inr = billing_model_voice_inr
        + CASE WHEN p_mode = 'voice' THEN net ELSE 0 END,
      billing_model_video_inr = billing_model_video_inr
        + CASE WHEN p_mode = 'video' THEN net ELSE 0 END
    WHERE id = p_session_id;
  ELSE
    UPDATE public.chat_sessions
    SET
      billing_model_billable_minutes = billing_model_billable_minutes + 1,
      billing_model_credited_inr = billing_model_credited_inr + net
    WHERE id = p_session_id;
  END IF;

  RETURN net;
END;
$$;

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
  model_user uuid;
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
    model_user := call_row.receiver_user_id;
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
    model_user := chat_row.receiver_user_id;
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

  PERFORM public.billing_credit_model_for_charged_minute(
    p_session_kind,
    p_session_id,
    model_user,
    mode,
    rate,
    p_minute_index,
    false
  );

  RETURN jsonb_build_object(
    'ok', true,
    'balanceInr', bal,
    'rateInrPerMin', rate,
    'minuteIndex', p_minute_index
  );
END;
$$;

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
  minute_idx int;
  model_user uuid;
BEGIN
  SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id FOR UPDATE;
  IF call_row IS NULL OR call_row.caller_user_id <> p_caller_user_id THEN
    RETURN;
  END IF;
  model_user := call_row.receiver_user_id;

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
      SELECT billing_charged_minutes INTO minute_idx FROM public.call_sessions WHERE id = p_session_id;
      PERFORM public.billing_credit_model_for_charged_minute(
        'call', p_session_id, model_user, mode_label, rate, minute_idx, true
      );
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
      SELECT billing_charged_minutes INTO minute_idx FROM public.call_sessions WHERE id = p_session_id;
      PERFORM public.billing_credit_model_for_charged_minute(
        'call', p_session_id, model_user, mode_label, rate, minute_idx, true
      );
    END IF;
  END IF;
END;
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
  m_total_min int;
  m_total_inr numeric;
  total_gross numeric;
  total_commission numeric;
  total_fixed numeric;
  mode text;
  was_finalized boolean;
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
    was_finalized := call_row.billing_finalized;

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

    IF NOT was_finalized THEN
      PERFORM public.billing_reconcile_caller_call_charges(
        p_session_id,
        call_row.caller_user_id,
        voice_secs,
        video_secs,
        voice_rate,
        video_rate
      );
      UPDATE public.call_sessions
      SET billing_finalized = true
      WHERE id = p_session_id;
    END IF;

    SELECT * INTO call_row FROM public.call_sessions WHERE id = p_session_id;

    m_voice_min := call_row.billing_model_voice_minutes;
    m_video_min := call_row.billing_model_video_minutes;
    m_voice_inr := call_row.billing_model_voice_inr;
    m_video_inr := call_row.billing_model_video_inr;
    m_total_min := m_voice_min + m_video_min;
    m_total_inr := call_row.billing_model_credited_inr;
    total_gross := call_row.billing_total_debited_inr;
    total_commission := ROUND((total_gross * s.platform_commission_percent / 100.0)::numeric, 2);
    total_fixed := CASE WHEN m_total_inr > 0 THEN s.fixed_charge_inr ELSE 0 END;
    mode := CASE WHEN call_row.call_type = 'video' THEN 'video' ELSE 'voice' END;

    RETURN jsonb_build_object(
      'ok', true,
      'alreadyFinalized', was_finalized,
      'mode', mode,
      'upgraded', (upgraded_at IS NOT NULL),
      'durationSeconds', total_secs,
      'voiceSeconds', voice_secs,
      'videoSeconds', video_secs,
      'modelMinutes', COALESCE(NULLIF(m_total_min, 0), call_row.billing_charged_minutes),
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
    was_finalized := chat_row.billing_finalized;

    started := COALESCE(chat_row.timer_started_at, chat_row.connected_at, chat_row.created_at);
    ended := COALESCE(chat_row.ended_at, now());
    total_secs := GREATEST(0, EXTRACT(EPOCH FROM (ended - started))::int);

    IF NOT was_finalized THEN
      UPDATE public.chat_sessions
      SET billing_finalized = true
      WHERE id = p_session_id;
    END IF;

    SELECT * INTO chat_row FROM public.chat_sessions WHERE id = p_session_id;

    m_voice_min := COALESCE(NULLIF(chat_row.billing_model_billable_minutes, 0), chat_row.billing_charged_minutes);
    m_total_inr := chat_row.billing_model_credited_inr;
    total_gross := chat_row.billing_total_debited_inr;
    total_commission := ROUND((total_gross * s.platform_commission_percent / 100.0)::numeric, 2);
    total_fixed := CASE WHEN m_total_inr > 0 THEN s.fixed_charge_inr ELSE 0 END;

    RETURN jsonb_build_object(
      'ok', true,
      'alreadyFinalized', was_finalized,
      'mode', 'text',
      'upgraded', false,
      'durationSeconds', total_secs,
      'modelMinutes', m_voice_min,
      'modelEarningInr', m_total_inr,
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

GRANT EXECUTE ON FUNCTION public.billing_model_net_for_minute(numeric, boolean, public.app_billing_settings) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.billing_credit_model_for_charged_minute(text, uuid, uuid, text, numeric, int, boolean) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.charge_session_minute(text, uuid, uuid, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.billing_reconcile_caller_call_charges(uuid, uuid, int, int, numeric, numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_session_billing(text, uuid) TO anon, authenticated;