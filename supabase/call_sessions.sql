-- Voice/video call signaling (run after schema.sql)
-- Agora channel name stored on session; both clients join after status = connecting.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'call_session_status') THEN
    CREATE TYPE public.call_session_status AS ENUM (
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

CREATE TABLE IF NOT EXISTS public.call_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_name text NOT NULL UNIQUE,
  caller_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  receiver_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  call_type public.call_type NOT NULL DEFAULT 'voice',
  status public.call_session_status NOT NULL DEFAULT 'ringing',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  connected_at timestamptz,
  ended_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_call_sessions_receiver_status
  ON public.call_sessions (receiver_user_id, status);

CREATE INDEX IF NOT EXISTS idx_call_sessions_caller
  ON public.call_sessions (caller_user_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_call_sessions_updated_at ON public.call_sessions;
CREATE TRIGGER trg_call_sessions_updated_at
  BEFORE UPDATE ON public.call_sessions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.call_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS call_sessions_anon_all_mvp ON public.call_sessions;
CREATE POLICY call_sessions_anon_all_mvp ON public.call_sessions
  FOR ALL TO anon USING (true) WITH CHECK (true);
