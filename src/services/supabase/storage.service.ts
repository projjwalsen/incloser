import { File as FsFile } from "expo-file-system";
import { requireSupabase } from "../../lib/supabase";

const BUCKET = "audio-verifications";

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

/**
 * Uploads recorded verification audio to Supabase Storage.
 * Object path (inside bucket audio-verifications): {userId}/verification-{timestamp}.{ext}
 * Assumes bucket "audio-verifications" exists and anon policies allow insert (see supabase/female_onboarding.sql).
 */
export async function uploadAudioVerification(
  localUri: string,
  userId: string
): Promise<string> {
  if (!localUri?.trim()) {
    throw new Error("Missing audio file.");
  }

  const supabase = requireSupabase();
  const { ext, contentType } = extensionFromUri(localUri);
  const path = `${userId}/verification-${Date.now()}.${ext}`;
  const body = await readFileAsArrayBuffer(localUri);

  const { error } = await supabase.storage.from(BUCKET).upload(path, body, {
    contentType,
    upsert: false,
  });

  if (error) {
    throw new Error(error.message || "Failed to upload audio verification.");
  }

  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  if (!data?.publicUrl) {
    throw new Error("Could not resolve public URL for uploaded audio.");
  }

  return data.publicUrl;
}
