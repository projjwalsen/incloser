-- Session history + wallet ledger RPCs for mobile app.
-- Run in Supabase SQL Editor after billing.sql, call_sessions.sql, chat_sessions.sql.

CREATE OR REPLACE FUNCTION public.list_session_history_public(
  p_user_id uuid,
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

  SELECT COALESCE(jsonb_agg(row_to_json(t)::jsonb ORDER BY t.started_at DESC), '[]'::jsonb)
  INTO result
  FROM (
    SELECT *
    FROM (
      SELECT
        cs.id::text AS id,
        'call'::text AS session_kind,
        CASE WHEN cs.call_type = 'video' THEN 'video' ELSE 'voice' END AS mode,
        cs.status::text AS status,
        CASE
          WHEN cs.caller_user_id = p_user_id THEN cs.receiver_user_id
          ELSE cs.caller_user_id
        END AS peer_user_id,
        COALESCE(fp.nickname, mp.nickname, 'User') AS peer_name,
        COALESCE(fp.avatar_id, mp.avatar_url) AS peer_avatar_id,
        COALESCE(cs.connected_at, cs.created_at) AS started_at,
        COALESCE(cs.ended_at, cs.updated_at) AS ended_at,
        GREATEST(
          0,
          EXTRACT(
            EPOCH FROM (
              COALESCE(cs.ended_at, cs.updated_at)
              - COALESCE(cs.connected_at, cs.created_at)
            )
          )::int
        ) AS duration_seconds,
        CASE
          WHEN cs.caller_user_id = p_user_id THEN cs.billing_total_debited_inr
          ELSE cs.billing_model_credited_inr
        END AS amount_inr
      FROM public.call_sessions cs
      LEFT JOIN public.female_profiles fp
        ON fp.user_id = CASE
          WHEN cs.caller_user_id = p_user_id THEN cs.receiver_user_id
          ELSE cs.caller_user_id
        END
      LEFT JOIN public.profiles mp
        ON mp.user_id = CASE
          WHEN cs.caller_user_id = p_user_id THEN cs.receiver_user_id
          ELSE cs.caller_user_id
        END
      WHERE (cs.caller_user_id = p_user_id OR cs.receiver_user_id = p_user_id)
        AND cs.status IN ('ended', 'cancelled', 'missed')

      UNION ALL

      SELECT
        ch.id::text,
        'chat'::text,
        'text'::text,
        ch.status::text,
        CASE
          WHEN ch.caller_user_id = p_user_id THEN ch.receiver_user_id
          ELSE ch.caller_user_id
        END,
        COALESCE(fp.nickname, mp.nickname, 'User'),
        COALESCE(fp.avatar_id, mp.avatar_url),
        COALESCE(ch.timer_started_at, ch.connected_at, ch.created_at),
        COALESCE(ch.ended_at, ch.updated_at),
        GREATEST(
          0,
          EXTRACT(
            EPOCH FROM (
              COALESCE(ch.ended_at, ch.updated_at)
              - COALESCE(ch.timer_started_at, ch.connected_at, ch.created_at)
            )
          )::int
        ),
        CASE
          WHEN ch.caller_user_id = p_user_id THEN ch.billing_total_debited_inr
          ELSE ch.billing_model_credited_inr
        END
      FROM public.chat_sessions ch
      LEFT JOIN public.female_profiles fp
        ON fp.user_id = CASE
          WHEN ch.caller_user_id = p_user_id THEN ch.receiver_user_id
          ELSE ch.caller_user_id
        END
      LEFT JOIN public.profiles mp
        ON mp.user_id = CASE
          WHEN ch.caller_user_id = p_user_id THEN ch.receiver_user_id
          ELSE ch.caller_user_id
        END
      WHERE (ch.caller_user_id = p_user_id OR ch.receiver_user_id = p_user_id)
        AND ch.status IN ('ended', 'cancelled', 'missed')
    ) combined
    ORDER BY started_at DESC
    LIMIT GREATEST(1, LEAST(p_limit, 100))
    OFFSET GREATEST(0, p_offset)
  ) t;

  RETURN result;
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
    SELECT billing_charged_minutes AS mins
    FROM public.call_sessions
    WHERE receiver_user_id = p_user_id AND status = 'ended'
    UNION ALL
    SELECT billing_charged_minutes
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

CREATE OR REPLACE FUNCTION public.list_male_transactions_public(
  p_user_id uuid,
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
        'topup'::text AS kind,
        'Wallet top-up'::text AS title,
        COALESCE(wt.meta->>'title', 'UPI') AS subtitle,
        wt.amount_rupees AS amount_inr,
        'credit'::text AS direction
      FROM public.wallet_transactions wt
      JOIN public.wallets w ON w.id = wt.wallet_id
      WHERE w.user_id = p_user_id
        AND wt.source = 'topup'
        AND wt.transaction_type = 'credit'

      UNION ALL

      SELECT
        cs.id::text,
        COALESCE(cs.ended_at, cs.updated_at),
        CASE WHEN cs.call_type = 'video' THEN 'video' ELSE 'voice' END,
        CASE WHEN cs.call_type = 'video' THEN 'Video call' ELSE 'Voice call' END,
        COALESCE(fp.nickname, 'User') || ' • ' || cs.billing_charged_minutes::text || ' min',
        cs.billing_total_debited_inr,
        'debit'::text
      FROM public.call_sessions cs
      LEFT JOIN public.female_profiles fp ON fp.user_id = cs.receiver_user_id
      WHERE cs.caller_user_id = p_user_id
        AND cs.status = 'ended'
        AND cs.billing_total_debited_inr > 0

      UNION ALL

      SELECT
        ch.id::text,
        COALESCE(ch.ended_at, ch.updated_at),
        'text'::text,
        'Text chat'::text,
        COALESCE(fp.nickname, 'User') || ' • ' || ch.billing_charged_minutes::text || ' min',
        ch.billing_total_debited_inr,
        'debit'::text
      FROM public.chat_sessions ch
      LEFT JOIN public.female_profiles fp ON fp.user_id = ch.receiver_user_id
      WHERE ch.caller_user_id = p_user_id
        AND ch.status = 'ended'
        AND ch.billing_total_debited_inr > 0
    ) combined
    ORDER BY occurred_at DESC
    LIMIT GREATEST(1, LEAST(p_limit, 100))
    OFFSET GREATEST(0, p_offset)
  ) t;

  RETURN result;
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
          cs.billing_charged_minutes,
          ch.billing_charged_minutes,
          0
        ) AS duration_minutes,
        wt.reference_id AS session_id,
        wt.amount_rupees AS amount_inr
      FROM public.wallet_transactions wt
      JOIN public.wallets w ON w.id = wt.wallet_id
      LEFT JOIN public.call_sessions cs
        ON cs.id::text = wt.reference_id
        AND COALESCE(wt.meta->>'sessionKind', 'call') = 'call'
      LEFT JOIN public.chat_sessions ch
        ON ch.id::text = wt.reference_id
        AND COALESCE(wt.meta->>'sessionKind', 'chat') = 'chat'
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

GRANT EXECUTE ON FUNCTION public.list_session_history_public(uuid, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_model_ledger_summary_public(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_male_transactions_public(uuid, int, int) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_model_ledger_public(uuid, text, int, int) TO anon, authenticated;
