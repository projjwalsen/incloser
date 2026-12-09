/** Stable Agora uid from Supabase user id (must match generate-agora-token edge function). */
export function agoraUidFromUserId(userId: string): number {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash << 5) - hash + userId.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 2147483646 + 1;
}
