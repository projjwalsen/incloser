-- Manual admin credit to a user wallet (prize money, bonuses). Service role only.
-- Run in Supabase SQL Editor. Uses transaction_source `adjustment`.

create or replace function public.admin_credit_wallet_prize(
  p_user_id uuid,
  p_amount_inr numeric,
  p_reason text,
  p_admin_id text,
  p_admin_email text default null,
  p_female_profile_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  w_id uuid;
  new_bal numeric;
  txn_id uuid;
  amt numeric;
begin
  if p_user_id is null then
    raise exception 'user_id required';
  end if;

  amt := round(p_amount_inr, 2);
  if amt is null or amt <= 0 or amt > 500000 then
    raise exception 'amount_inr must be between 0.01 and 500000';
  end if;

  if p_reason is null or length(trim(p_reason)) < 3 then
    raise exception 'reason is required (at least 3 characters)';
  end if;

  w_id := public.ensure_wallet_row(p_user_id);

  update public.wallets
  set rupee_balance = rupee_balance + amt,
      updated_at = now()
  where id = w_id
  returning rupee_balance into new_bal;

  insert into public.wallet_transactions (
    wallet_id,
    transaction_type,
    source,
    amount_tokens,
    amount_rupees,
    reference_id,
    meta
  )
  values (
    w_id,
    'credit',
    'adjustment',
    0,
    amt,
    coalesce(nullif(trim(p_female_profile_id), ''), p_user_id::text),
    jsonb_build_object(
      'kind',
      'admin_prize',
      'reason',
      trim(p_reason),
      'admin_id',
      p_admin_id,
      'admin_email',
      p_admin_email
    )
  )
  returning id into txn_id;

  return jsonb_build_object(
    'transactionId',
    txn_id,
    'walletId',
    w_id,
    'newBalanceInr',
    new_bal,
    'amountInr',
    amt
  );
end;
$$;

revoke all on function public.admin_credit_wallet_prize(uuid, numeric, text, text, text, text) from public;
grant execute on function public.admin_credit_wallet_prize(uuid, numeric, text, text, text, text) to service_role;