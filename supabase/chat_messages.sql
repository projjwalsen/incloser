-- Chat message log (run after chat_sessions.sql)

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'chat_message_type') THEN
    CREATE TYPE public.chat_message_type AS ENUM ('text', 'voice');
  END IF;
END
$$;

CREATE TABLE IF NOT EXISTS public.chat_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.chat_sessions(id) ON DELETE CASCADE,
  sender_user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  message_type public.chat_message_type NOT NULL,
  body text,
  audio_url text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_session_created
  ON public.chat_messages (session_id, created_at ASC);

ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS chat_messages_anon_all_mvp ON public.chat_messages;
CREATE POLICY chat_messages_anon_all_mvp ON public.chat_messages
  FOR ALL TO anon USING (true) WITH CHECK (true);

-- Realtime: enable in Supabase Dashboard → Database → Replication for chat_messages if needed.
