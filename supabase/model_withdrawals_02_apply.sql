-- STEP 2 of 2 — Run after model_withdrawals_01_enum.sql (separate transaction).
-- Model withdrawals with agency / platform / TDS deductions.
-- Requires agency_management.sql and billing.sql.

-- ---------------------------------------------------------------------------
-- withdrawals table
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_id uuid NOT NULL REFERENCES public.female_profiles(id) ON DELETE CASCADE,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  agency_id uuid REFERENCES public.agencies(id) ON DELETE SET NULL,
  agency_commission_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (agency_commission_inr >= 0),
  platform_charge_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (platform_charge_inr >= 0),
  tds_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (tds_inr >= 0),
  net_to_model_inr numeric(12, 2) NOT NULL DEFAULT 0 CHECK (net_to_model_inr >= 0),
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected', 'paid')),
  requested_at timestamptz NOT NULL DEFAULT now(),
  payout_method text,
  risk text DEFAULT 'low',
  bank_masked text,
  upi_id text,
  finance_note text,
  paid_txn_id text,
  paid_via text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.withdrawals
  ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS agency_commission_inr numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS platform_charge_inr numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS tds_inr numeric(12, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS net_to_model_inr numeric(12, 2) NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_withdrawals_model_requested
  ON public.withdrawals (model_id, requested_at DESC);

CREATE INDEX IF NOT EXISTS idx_withdrawals_status
  ON public.withdrawals (status, requested_at DESC);

ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS withdrawals_no_client ON public.withdrawals;
CREATE POLICY withdrawals_no_client ON public.withdrawals
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

-- ---------------------------------------------------------------------------
-- Preview / request / reject helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.india_fy_start(p_at timestamptz DEFAULT now())
RETURNS date
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN EXTRACT(MONTH FROM p_at AT TIME ZONE 'Asia/Kolkata') >= 4
      THEN make_date(EXTRACT(YEAR FROM p_at AT TIME ZONE 'Asia/Kolkata')::int, 4, 1)
    ELSE make_date(EXTRACT(YEAR FROM p_at AT TIME ZONE 'Asia/Kolkata')::int - 1, 4, 1)
  END;
$$;

CREATE OR REPLACE FUNCTION public.preview_model_withdrawal(
  p_user_id uuid,
  p_amount_inr numeric
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  prof public.female_profiles;
  agency_rec public.agencies;
  settings public.app_agency_settings;
  bal numeric(12, 2);
  agency_pct numeric(5, 2) := 0;
  agency_inr numeric(12, 2) := 0;
  platform_pct numeric(5, 2) := 1;
  platform_inr numeric(12, 2) := 0;
  tds_pct numeric(5, 2) := 1;
  tds_threshold numeric(12, 2) := 30000;
  tds_inr numeric(12, 2) := 0;
  fy_start date;
  fy_paid numeric(12, 2) := 0;
  after_agency numeric(12, 2);
  after_platform numeric(12, 2);
  net_inr numeric(12, 2);
  min_amount numeric(12, 2) := 500;
BEGIN
  IF p_amount_inr IS NULL OR p_amount_inr <= 0 THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Amount must be greater than 0');
  END IF;

  SELECT * INTO prof FROM public.female_profiles WHERE user_id = p_user_id;
  IF prof.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Model profile not found');
  END IF;

  SELECT * INTO settings FROM public.app_agency_settings WHERE id = 1;
  IF settings.id IS NOT NULL THEN
    platform_pct := settings.platform_withdrawal_charge_percent;
    tds_pct := settings.tds_percent;
    tds_threshold := settings.tds_threshold_inr;
  END IF;

  bal := public.get_wallet_balance_inr(p_user_id);

  IF prof.agency_id IS NOT NULL THEN
    SELECT * INTO agency_rec FROM public.agencies WHERE id = prof.agency_id AND is_active = true;
    IF agency_rec.id IS NOT NULL THEN
      agency_pct := agency_rec.commission_percent;
    END IF;
  END IF;

  agency_inr := ROUND((p_amount_inr * agency_pct) / 100.0, 2);
  after_agency := GREATEST(0, p_amount_inr - agency_inr);
  platform_inr := ROUND((p_amount_inr * platform_pct) / 100.0, 2);
  after_platform := GREATEST(0, after_agency - platform_inr);

  fy_start := public.india_fy_start(now());
  SELECT COALESCE(SUM(amount), 0) INTO fy_paid
  FROM public.withdrawals
  WHERE model_id = prof.id
    AND status = 'paid'
    AND requested_at >= fy_start::timestamptz;

  IF (fy_paid + p_amount_inr) > tds_threshold THEN
    tds_inr := ROUND((
      GREATEST(0, after_platform - GREATEST(0, tds_threshold - fy_paid))
      * tds_pct
    ) / 100.0, 2);
  END IF;

  net_inr := GREATEST(0, ROUND(after_platform - tds_inr, 2));

  RETURN jsonb_build_object(
    'ok', true,
    'amountInr', p_amount_inr,
    'balanceInr', bal,
    'minAmountInr', min_amount,
    'hasUpi', COALESCE(NULLIF(trim(prof.upi_id), ''), NULL) IS NOT NULL,
    'agencyId', prof.agency_id,
    'agencyCode', agency_rec.code,
    'agencyCommissionPercent', agency_pct,
    'agencyCommissionInr', agency_inr,
    'platformChargePercent', platform_pct,
    'platformChargeInr', platform_inr,
    'tdsPercent', tds_pct,
    'tdsThresholdInr', tds_threshold,
    'tdsInr', tds_inr,
    'fyPaidGrossInr', fy_paid,
    'netToModelInr', net_inr
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.request_model_withdrawal(
  p_user_id uuid,
  p_amount_inr numeric
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  preview jsonb;
  prof public.female_profiles;
  agency_rec public.agencies;
  w_id uuid;
  bal numeric(12, 2);
  new_bal numeric(12, 2);
  wd_id uuid;
  agency_inr numeric(12, 2);
  platform_inr numeric(12, 2);
  tds_inr numeric(12, 2);
  net_inr numeric(12, 2);
  agency_pct numeric(5, 2);
  min_amount numeric(12, 2) := 500;
BEGIN
  preview := public.preview_model_withdrawal(p_user_id, p_amount_inr);
  IF COALESCE((preview->>'ok')::boolean, false) IS NOT TRUE THEN
    RETURN preview;
  END IF;

  IF p_amount_inr < min_amount THEN
    RETURN jsonb_build_object('ok', false, 'message', format('Minimum withdrawal is ₹%s', min_amount));
  END IF;

  IF COALESCE((preview->>'hasUpi')::boolean, false) IS NOT TRUE THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Please save UPI details before withdrawing');
  END IF;

  bal := COALESCE((preview->>'balanceInr')::numeric, 0);
  IF p_amount_inr > bal THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Insufficient wallet balance');
  END IF;

  SELECT * INTO prof FROM public.female_profiles WHERE user_id = p_user_id FOR UPDATE;
  IF prof.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Model profile not found');
  END IF;

  w_id := public.ensure_wallet_row(p_user_id);
  UPDATE public.wallets
  SET rupee_balance = rupee_balance - p_amount_inr
  WHERE id = w_id AND rupee_balance >= p_amount_inr
  RETURNING rupee_balance INTO new_bal;

  IF new_bal IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Insufficient wallet balance');
  END IF;

  agency_inr := COALESCE((preview->>'agencyCommissionInr')::numeric, 0);
  platform_inr := COALESCE((preview->>'platformChargeInr')::numeric, 0);
  tds_inr := COALESCE((preview->>'tdsInr')::numeric, 0);
  net_inr := COALESCE((preview->>'netToModelInr')::numeric, 0);
  agency_pct := COALESCE((preview->>'agencyCommissionPercent')::numeric, 0);

  INSERT INTO public.withdrawals (
    model_id, amount, agency_id, agency_commission_inr, platform_charge_inr, tds_inr,
    net_to_model_inr, status, payout_method, upi_id, risk
  ) VALUES (
    prof.id, p_amount_inr, prof.agency_id, agency_inr, platform_inr, tds_inr,
    net_inr, 'pending', 'UPI', prof.upi_id, 'low'
  )
  RETURNING id INTO wd_id;

  INSERT INTO public.wallet_transactions (
    wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
  ) VALUES (
    w_id, 'debit', 'withdrawal', 0, p_amount_inr, wd_id::text,
    jsonb_build_object(
      'purpose', 'model_withdrawal',
      'agencyCommissionInr', agency_inr,
      'platformChargeInr', platform_inr,
      'tdsInr', tds_inr,
      'netToModelInr', net_inr
    )
  );

  IF prof.agency_id IS NOT NULL AND agency_inr > 0 THEN
    SELECT * INTO agency_rec FROM public.agencies WHERE id = prof.agency_id FOR UPDATE;
    IF agency_rec.id IS NOT NULL AND agency_rec.is_active THEN
      INSERT INTO public.agency_commission_ledger (
        agency_id, model_id, model_withdrawal_id, gross_withdrawal_inr,
        commission_percent, commission_inr, note
      ) VALUES (
        agency_rec.id, prof.id, wd_id, p_amount_inr,
        agency_pct, agency_inr, 'Model withdrawal commission'
      );

      UPDATE public.agencies
      SET
        available_balance_inr = available_balance_inr + agency_inr,
        lifetime_commission_inr = lifetime_commission_inr + agency_inr
      WHERE id = agency_rec.id;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'withdrawalId', wd_id,
    'amountInr', p_amount_inr,
    'agencyCommissionInr', agency_inr,
    'platformChargeInr', platform_inr,
    'tdsInr', tds_inr,
    'netToModelInr', net_inr,
    'balanceInr', new_bal
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reject_model_withdrawal(p_withdrawal_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  wd public.withdrawals;
  prof public.female_profiles;
  agency_rec public.agencies;
  w_id uuid;
  new_bal numeric(12, 2);
  ledger_inr numeric(12, 2);
BEGIN
  SELECT * INTO wd FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF wd.id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Withdrawal not found');
  END IF;

  IF wd.status NOT IN ('pending', 'approved') THEN
    RETURN jsonb_build_object('ok', false, 'message', format('Cannot reject a %s withdrawal', wd.status));
  END IF;

  SELECT * INTO prof FROM public.female_profiles WHERE id = wd.model_id;
  IF prof.id IS NULL OR prof.user_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Model profile not found');
  END IF;

  w_id := public.ensure_wallet_row(prof.user_id);
  UPDATE public.wallets
  SET rupee_balance = rupee_balance + wd.amount
  WHERE id = w_id
  RETURNING rupee_balance INTO new_bal;

  INSERT INTO public.wallet_transactions (
    wallet_id, transaction_type, source, amount_tokens, amount_rupees, reference_id, meta
  ) VALUES (
    w_id, 'credit', 'withdrawal_refund', 0, wd.amount, wd.id::text,
    jsonb_build_object('purpose', 'model_withdrawal_reject_refund')
  );

  IF wd.agency_id IS NOT NULL AND wd.agency_commission_inr > 0 THEN
    SELECT COALESCE(SUM(commission_inr), 0) INTO ledger_inr
    FROM public.agency_commission_ledger
    WHERE model_withdrawal_id = wd.id;

    IF ledger_inr > 0 THEN
      DELETE FROM public.agency_commission_ledger WHERE model_withdrawal_id = wd.id;
      SELECT * INTO agency_rec FROM public.agencies WHERE id = wd.agency_id FOR UPDATE;
      IF agency_rec.id IS NOT NULL THEN
        UPDATE public.agencies
        SET
          available_balance_inr = GREATEST(0, available_balance_inr - ledger_inr),
          lifetime_commission_inr = GREATEST(0, lifetime_commission_inr - ledger_inr)
        WHERE id = agency_rec.id;
      END IF;
    END IF;
  END IF;

  UPDATE public.withdrawals
  SET status = 'rejected', updated_at = now()
  WHERE id = wd.id;

  RETURN jsonb_build_object(
    'ok', true,
    'withdrawalId', wd.id,
    'refundedInr', wd.amount,
    'balanceInr', new_bal
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_model_withdrawals_public(p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  mid uuid;
BEGIN
  SELECT id INTO mid FROM public.female_profiles WHERE user_id = p_user_id;
  IF mid IS NULL THEN
    RETURN '[]'::jsonb;
  END IF;

  RETURN COALESCE(
    (
      SELECT jsonb_agg(
        jsonb_build_object(
          'id', w.id,
          'amountInr', w.amount,
          'agencyCommissionInr', w.agency_commission_inr,
          'platformChargeInr', w.platform_charge_inr,
          'tdsInr', w.tds_inr,
          'netToModelInr', w.net_to_model_inr,
          'status', w.status,
          'requestedAt', w.requested_at,
          'upiId', w.upi_id
        )
        ORDER BY w.requested_at DESC
      )
      FROM public.withdrawals w
      WHERE w.model_id = mid
    ),
    '[]'::jsonb
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.preview_model_withdrawal(uuid, numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_model_withdrawal(uuid, numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.list_model_withdrawals_public(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.india_fy_start(timestamptz) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.admin_reject_model_withdrawal(uuid) TO service_role;
