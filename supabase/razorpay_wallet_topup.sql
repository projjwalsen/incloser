-- Razorpay wallet top-up order tracking and idempotent finalization.
-- Run after billing.sql. Replaces PhonePe for wallet credit purchase.

CREATE TABLE IF NOT EXISTS public.razorpay_topup_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  package_id uuid NOT NULL REFERENCES public.wallet_topup_packages(id) ON DELETE RESTRICT,
  merchant_order_id text NOT NULL UNIQUE,
  razorpay_payment_link_id text,
  razorpay_payment_id text,
  amount_inr numeric(12, 2) NOT NULL CHECK (amount_inr > 0),
  status text NOT NULL DEFAULT 'CREATED',
  provider_state text,
  response_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  credited_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_razorpay_topup_orders_user_created
  ON public.razorpay_topup_orders(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.touch_razorpay_topup_orders_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_razorpay_topup_orders_updated_at ON public.razorpay_topup_orders;
CREATE TRIGGER trg_razorpay_topup_orders_updated_at
BEFORE UPDATE ON public.razorpay_topup_orders
FOR EACH ROW
EXECUTE FUNCTION public.touch_razorpay_topup_orders_updated_at();

ALTER TABLE public.razorpay_topup_orders ENABLE ROW LEVEL SECURITY;

-- End users should not read or mutate payment-order rows directly.
DROP POLICY IF EXISTS razorpay_topup_orders_no_client_access ON public.razorpay_topup_orders;
CREATE POLICY razorpay_topup_orders_no_client_access ON public.razorpay_topup_orders
  FOR ALL TO anon, authenticated
  USING (false)
  WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.finalize_razorpay_topup(
  p_merchant_order_id text,
  p_provider_state text,
  p_response jsonb DEFAULT '{}'::jsonb,
  p_razorpay_payment_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  ord public.razorpay_topup_orders;
  purchase jsonb;
BEGIN
  SELECT *
  INTO ord
  FROM public.razorpay_topup_orders
  WHERE merchant_order_id = p_merchant_order_id
  FOR UPDATE;

  IF ord IS NULL THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', 'Order not found'
    );
  END IF;

  UPDATE public.razorpay_topup_orders
  SET
    provider_state = p_provider_state,
    status = CASE
      WHEN ord.credited_at IS NOT NULL THEN 'CREDITED'
      ELSE COALESCE(p_provider_state, status)
    END,
    response_json = COALESCE(p_response, '{}'::jsonb),
    razorpay_payment_id = COALESCE(p_razorpay_payment_id, razorpay_payment_id)
  WHERE id = ord.id;

  IF ord.credited_at IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true,
      'credited', true,
      'alreadyCredited', true
    );
  END IF;

  IF LOWER(COALESCE(p_provider_state, '')) NOT IN ('paid', 'captured', 'authorized') THEN
    RETURN jsonb_build_object(
      'ok', true,
      'credited', false
    );
  END IF;

  purchase := public.purchase_wallet_topup_mock(ord.user_id, ord.package_id);
  IF COALESCE((purchase->>'ok')::boolean, false) IS NOT TRUE THEN
    RETURN jsonb_build_object(
      'ok', false,
      'message', COALESCE(purchase->>'message', 'Could not credit wallet')
    );
  END IF;

  UPDATE public.razorpay_topup_orders
  SET
    credited_at = now(),
    status = 'CREDITED'
  WHERE id = ord.id;

  RETURN jsonb_build_object(
    'ok', true,
    'credited', true,
    'balanceInr', purchase->'balanceInr',
    'creditedInr', purchase->'creditedInr'
  );
END;
$$;
