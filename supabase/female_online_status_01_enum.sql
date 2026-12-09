-- STEP 1 of 2 — Run this in Supabase SQL Editor, then run female_online_status_02_apply.sql
--
-- PostgreSQL requires new enum labels to be committed before they can be used in
-- UPDATE/INSERT. Do not combine this file with row migrations in one run.

-- 1) Enum type (fresh install)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_type WHERE typname = 'model_online_status'
  ) THEN
    CREATE TYPE public.model_online_status AS ENUM (
      'offline',
      'voice_call',
      'voice_and_video',
      'text',
      'blocked'
    );
  END IF;
END
$$;

-- 2) Prefer renaming legacy labels (no "new enum value" commit issue)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'call'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'voice_call'
  ) THEN
    ALTER TYPE public.model_online_status RENAME VALUE 'call' TO 'voice_call';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'call_and_video'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'voice_and_video'
  ) THEN
    ALTER TYPE public.model_online_status RENAME VALUE 'call_and_video' TO 'voice_and_video';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END
$$;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'chat'
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'text'
  ) THEN
    ALTER TYPE public.model_online_status RENAME VALUE 'chat' TO 'text';
  END IF;
EXCEPTION
  WHEN OTHERS THEN
    NULL;
END
$$;

-- 3) Add missing labels only when rename was not possible (both old and new exist)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'voice_call'
  ) THEN
    ALTER TYPE public.model_online_status ADD VALUE 'voice_call';
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'voice_and_video'
  ) THEN
    ALTER TYPE public.model_online_status ADD VALUE 'voice_and_video';
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'text'
  ) THEN
    ALTER TYPE public.model_online_status ADD VALUE 'text';
  END IF;
END
$$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'model_online_status' AND e.enumlabel = 'blocked'
  ) THEN
    ALTER TYPE public.model_online_status ADD VALUE 'blocked';
  END IF;
END
$$;

-- Verify (optional):
-- SELECT enumlabel FROM pg_enum e
-- JOIN pg_type t ON e.enumtypid = t.oid
-- WHERE t.typname = 'model_online_status'
-- ORDER BY enumsortorder;
