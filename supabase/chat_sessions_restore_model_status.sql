-- Restore model from busy → text (or online_status_before_busy) when a chat session ends.
-- Run after: female_online_status_busy.sql, female_online_status_before_busy.sql,
--            female_presence.sql, chat_sessions.sql

CREATE OR REPLACE FUNCTION public.restore_model_after_chat_session_ends()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  restore_status public.model_online_status;
BEGIN
  IF NEW.status NOT IN ('ended', 'cancelled', 'missed') THEN
    RETURN NEW;
  END IF;

  IF OLD.status IS NOT DISTINCT FROM NEW.status THEN
    RETURN NEW;
  END IF;

  SELECT COALESCE(
    fp.online_status_before_busy,
    'text'::public.model_online_status
  )
  INTO restore_status
  FROM public.female_profiles fp
  WHERE fp.user_id = NEW.receiver_user_id
    AND fp.online_status = 'busy'::public.model_online_status;

  IF NOT FOUND OR restore_status IS NULL THEN
    RETURN NEW;
  END IF;

  IF restore_status = 'busy'::public.model_online_status THEN
    restore_status := 'text'::public.model_online_status;
  END IF;

  UPDATE public.female_profiles
  SET
    online_status = restore_status,
    online_status_before_busy = NULL,
    online_heartbeat_at = NOW()
  WHERE user_id = NEW.receiver_user_id
    AND online_status = 'busy'::public.model_online_status;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_chat_sessions_restore_model_status ON public.chat_sessions;

CREATE TRIGGER trg_chat_sessions_restore_model_status
  AFTER UPDATE OF status ON public.chat_sessions
  FOR EACH ROW
  EXECUTE FUNCTION public.restore_model_after_chat_session_ends();

COMMENT ON FUNCTION public.restore_model_after_chat_session_ends() IS
  'Sets female_profiles.online_status from online_status_before_busy (default text) when chat ends.';
