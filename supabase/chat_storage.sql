-- Storage bucket for chat voice messages (run in Supabase SQL or create bucket in UI)

INSERT INTO storage.buckets (id, name, public)
VALUES ('chat-voice-messages', 'chat-voice-messages', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS chat_voice_anon_insert ON storage.objects;
CREATE POLICY chat_voice_anon_insert ON storage.objects
  FOR INSERT TO anon
  WITH CHECK (bucket_id = 'chat-voice-messages');

DROP POLICY IF EXISTS chat_voice_public_read ON storage.objects;
CREATE POLICY chat_voice_public_read ON storage.objects
  FOR SELECT TO anon
  USING (bucket_id = 'chat-voice-messages');
