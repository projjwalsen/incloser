-- STEP 1 of 2 — Run this alone, then model_withdrawals_02_apply.sql
-- PostgreSQL requires new enum labels to be committed before use.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'transaction_source' AND e.enumlabel = 'withdrawal'
  ) THEN
    ALTER TYPE public.transaction_source ADD VALUE 'withdrawal';
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'transaction_source' AND e.enumlabel = 'withdrawal_refund'
  ) THEN
    ALTER TYPE public.transaction_source ADD VALUE 'withdrawal_refund';
  END IF;
END $$;
