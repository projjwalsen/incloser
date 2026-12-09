import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

function uidFromUserId(userId: string): number {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = (hash << 5) - hash + userId.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 2147483646 + 1;
}
// Keep in sync with src/services/agora/agoraUid.ts

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const AGORA_APP_ID = Deno.env.get("AGORA_APP_ID") ?? "c6cfee00559d4debbe8cd5ad635441c8";
  const AGORA_APP_CERTIFICATE = Deno.env.get("AGORA_APP_CERTIFICATE") ?? "";

  try {
    const { channelName, userId } = (await req.json()) as {
      channelName?: string;
      userId?: string;
    };

    if (!channelName || !userId) {
      return json({ error: "channelName and userId required" }, 400);
    }

    const uid = uidFromUserId(userId);

    if (!AGORA_APP_CERTIFICATE) {
      return json({
        token: null,
        uid,
        appId: AGORA_APP_ID,
        message: "Set AGORA_APP_CERTIFICATE on the edge function for production tokens.",
      });
    }

    const { RtcTokenBuilder, RtcRole } = await import("npm:agora-access-token@2.0.4");
    const expireSeconds = 3600;
    const privilegeExpire = Math.floor(Date.now() / 1000) + expireSeconds;

    const token = RtcTokenBuilder.buildTokenWithUid(
      AGORA_APP_ID,
      AGORA_APP_CERTIFICATE,
      channelName,
      uid,
      RtcRole.PUBLISHER,
      privilegeExpire
    );

    return json({ token, uid, appId: AGORA_APP_ID });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
