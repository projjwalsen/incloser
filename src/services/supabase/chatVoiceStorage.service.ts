import { File as FsFile } from "expo-file-system";
import { requireSupabase } from "../../lib/supabase";

const PRIMARY_BUCKET = "chat-voice-messages";
const FALLBACK_BUCKET = "audio-verifications";

function extensionFromUri(uri: string): { ext: string; contentType: string } {
  const lower = uri.split("?")[0].toLowerCase();
  if (lower.endsWith(".caf")) return { ext: "caf", contentType: "audio/x-caf" };
  if (lower.endsWith(".mp3")) return { ext: "mp3", contentType: "audio/mpeg" };
  if (lower.endsWith(".wav")) return { ext: "wav", contentType: "audio/wav" };
  return { ext: "m4a", contentType: "audio/m4a" };
}

async function readFileAsArrayBuffer(localUri: string): Promise<ArrayBuffer> {
  try {
    const res = await fetch(localUri);
    if (!res.ok) throw new Error(`fetch audio failed: ${res.status}`);
    return await res.arrayBuffer();
  } catch {
    const file = new FsFile(localUri);
    return file.arrayBuffer();
  }
}

export async function uploadChatVoiceMessage(
  localUri: string,
  sessionId: string,
  userId: string
): Promise<string> {
  if (!localUri?.trim()) {
    throw new Error("Missing audio file.");
  }

  const supabase = requireSupabase();
  const { ext, contentType } = extensionFromUri(localUri);
  const path = `${sessionId}/${userId}-${Date.now()}.${ext}`;
  const body = await readFileAsArrayBuffer(localUri);

  let lastError = "Failed to upload voice message.";

  for (const bucket of [PRIMARY_BUCKET, FALLBACK_BUCKET]) {
    const { error } = await supabase.storage.from(bucket).upload(path, body, {
      contentType,
      upsert: false,
    });

    if (error) {
      lastError = error.message || lastError;
      continue;
    }

    const { data } = supabase.storage.from(bucket).getPublicUrl(path);
    if (data?.publicUrl) {
      return data.publicUrl;
    }
  }

  throw new Error(lastError);
}
