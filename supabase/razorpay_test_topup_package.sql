-- Test top-up pack for Razorpay smoke tests (₹2).
-- Safe to re-run: upserts by title + amount.

INSERT INTO public.wallet_topup_packages (title, amount_inr, bonus_inr, sort_order, is_active)
SELECT 'Test', 2.00, 0.00, 0, true
WHERE NOT EXISTS (
  SELECT 1 FROM public.wallet_topup_packages
  WHERE title = 'Test' AND amount_inr = 2.00
);

UPDATE public.wallet_topup_packages
SET is_active = true, sort_order = 0, bonus_inr = 0.00
WHERE title = 'Test' AND amount_inr = 2.00;
