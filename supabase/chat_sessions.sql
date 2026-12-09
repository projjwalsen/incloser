-- Text chat sessions (run after schema.sql, female_online_status migrations)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'chat_session_status') THEN
    CREATE TYPE public.chat_session_status AS ENUM (
      'ringing',
      'connecting',
      'active',
      'ended',
      'cancelled',
      'missed'
    );
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  receiver_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  status public.chat_session_status NOT NULL DEFAULT 'ringing',
  text_unlocked boolean NOT NULL DEFAULT false,
  timer_started_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  connected_at timestamptz,
  ended_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_receiver_status
  ON public.chat_sessions (receiver_user_id, status);

CREATE INDEX IF NOT EXISTS idx_chat_sessions_caller
  ON public.chat_sessions (caller_user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_chat_sessions_updated_at ON public.chat_sessions;
CREATE TRIGGER trg_chat_sessions_updated_at
  BEFORE UPDATE ON public.chat_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.chat_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_sessions_anon_all_mvp ON public.chat_sessions;
CREATE POLICY chat_sessions_anon_all_mvp ON public.chat_sessions
  FOR ALL TO anon USING (true) WITH CHECK (true);
