-- Show admin prize / adjustment credits in model wallet ledger (mobile app).
-- Run after billing_model_payout_v2.sql and admin_wallet_prize_credit.sql

create or replace function public.get_model_ledger_summary_public(p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  talk_mins int;
  balance numeric;
  prize_total numeric;
begin
  if p_user_id is null then
    return jsonb_build_object(
      'totalTalktimeMinutes', 0,
      'redeemableBalanceInr', 0,
      'totalPrizeMoneyInr', 0
    );
  end if;

  select coalesce(sum(sub.mins), 0)::int
  into talk_mins
  from (
    select (billing_model_voice_minutes + billing_model_video_minutes) as mins
    from public.call_sessions
    where receiver_user_id = p_user_id and status = 'ended'
    union all
    select billing_model_billable_minutes
    from public.chat_sessions
    where receiver_user_id = p_user_id and status = 'ended'
  ) sub;

  select coalesce(sum(wt.amount_rupees), 0)
  into prize_total
  from public.wallet_transactions wt
  join public.wallets w on w.id = wt.wallet_id
  where w.user_id = p_user_id
    and wt.transaction_type = 'credit'
    and wt.source = 'adjustment'
    and coalesce(wt.meta->>'kind', 'admin_prize') = 'admin_prize';

  balance := public.get_wallet_balance_inr(p_user_id);

  return jsonb_build_object(
    'totalTalktimeMinutes', talk_mins,
    'redeemableBalanceInr', balance,
    'totalPrizeMoneyInr', prize_total
  );
end;
$$;

create or replace function public.list_model_ledger_public(
  p_user_id uuid,
  p_filter text default 'all',
  p_limit int default 50,
  p_offset int default 0
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  result jsonb;
begin
  if p_user_id is null then
    return '[]'::jsonb;
  end if;

  select coalesce(jsonb_agg(row_to_json(t)::jsonb order by t.occurred_at desc), '[]'::jsonb)
  into result
  from (
    select *
    from (
      select
        wt.id::text as id,
        wt.created_at as occurred_at,
        case
          when cs.id is not null and cs.call_type = 'video' then 'video'
          when cs.id is not null then 'voice'
          when ch.id is not null then 'chat'
          else 'all'
        end as filter_mode,
        case
          when cs.id is not null and cs.call_type = 'video' then 'Video call'
          when cs.id is not null then 'Voice call'
          when ch.id is not null then 'Text chat'
          else 'Session earning'
        end as title,
        coalesce(mp.nickname, 'User') as peer_name,
        coalesce(
          (wt.meta->>'modelMinutes')::int,
          cs.billing_model_voice_minutes + cs.billing_model_video_minutes,
          ch.billing_model_billable_minutes,
          0
        ) as duration_minutes,
        wt.reference_id as session_id,
        wt.amount_rupees as amount_inr,
        coalesce((wt.meta->>'grossFeesInr')::numeric, 0) as gross_fees_inr,
        coalesce((wt.meta->>'platformCommissionInr')::numeric, 0) as platform_commission_inr,
        coalesce((wt.meta->>'fixedChargeInr')::numeric, 0) as fixed_charge_inr,
        null::text as subtitle
      from public.wallet_transactions wt
      join public.wallets w on w.id = wt.wallet_id
      left join public.call_sessions cs on cs.id::text = wt.reference_id
      left join public.chat_sessions ch on ch.id::text = wt.reference_id
      left join public.profiles mp
        on mp.user_id = coalesce(cs.caller_user_id, ch.caller_user_id)
      where w.user_id = p_user_id
        and wt.source = 'model_earning'
        and wt.transaction_type = 'credit'

      union all

      select
        wt.id::text,
        wt.created_at,
        'prize'::text,
        'Prize money'::text,
        'InCloser'::text,
        0,
        wt.reference_id,
        wt.amount_rupees,
        0::numeric,
        0::numeric,
        0::numeric,
        coalesce(nullif(trim(wt.meta->>'reason'), ''), 'Bonus from InCloser')::text
      from public.wallet_transactions wt
      join public.wallets w on w.id = wt.wallet_id
      where w.user_id = p_user_id
        and wt.transaction_type = 'credit'
        and wt.source = 'adjustment'
        and coalesce(wt.meta->>'kind', 'admin_prize') = 'admin_prize'
    ) rows
    where p_filter = 'all' or rows.filter_mode = p_filter
    order by occurred_at desc
    limit greatest(1, least(p_limit, 100))
    offset greatest(0, p_offset)
  ) t;

  return result;
end;
$$;

grant execute on function public.get_model_ledger_summary_public(uuid) to anon, authenticated;
grant execute on function public.list_model_ledger_public(uuid, text, int, int) to anon, authenticated;