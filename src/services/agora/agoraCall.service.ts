import { AGORA_APP_ID } from "../../config/agoraConfig";
import {
  requestCameraPermission,
  requestMicrophonePermission,
} from "../callPermissions.service";
import { fetchAgoraRtcToken } from "./agoraToken.service";
import { agoraUidFromUserId } from "./agoraUid";

type AgoraModule = typeof import("react-native-agora");

let agoraModule: AgoraModule | null = null;
let engine: ReturnType<AgoraModule["createAgoraRtcEngine"]> | null = null;
let joinedChannel: string | null = null;
let localUid = 0;
let remoteUid = 0;

function getAgora(): AgoraModule | null {
  if (agoraModule) return agoraModule;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    agoraModule = require("react-native-agora") as AgoraModule;
    return agoraModule;
  } catch {
    return null;
  }
}

function getEngine() {
  const agora = getAgora();
  if (!agora) return null;
  if (!engine) {
    engine = agora.createAgoraRtcEngine();
  }
  return engine;
}

export function isAgoraNativeAvailable(): boolean {
  return Boolean(getEngine());
}

export type JoinAgoraResult = {
  ok: boolean;
  message?: string;
  uid?: number;
};

export async function joinAgoraVoiceChannel(payload: {
  channelName: string;
  userId: string;
  enableVideo: boolean;
  onUserJoined?: (remoteUid: number) => void;
  onUserOffline?: (remoteUid: number) => void;
}): Promise<JoinAgoraResult> {
  const agora = getAgora();
  const rtc = getEngine();
  if (!agora || !rtc) {
    return {
      ok: false,
      message:
        "Agora native module not loaded. Build with: npx expo run:android",
    };
  }

  const micGranted = await requestMicrophonePermission();
  if (!micGranted) {
    return { ok: false, message: "Microphone permission is required for calls." };
  }

  if (payload.enableVideo) {
    const cameraGranted = await requestCameraPermission();
    if (!cameraGranted) {
      return { ok: false, message: "Camera permission is required for video calls." };
    }
  }

  const { ChannelProfileType, ClientRoleType, RenderModeType, VideoMirrorModeType } =
    agora;
  const uid = agoraUidFromUserId(payload.userId);
  localUid = uid;

  const { token, appId } = await fetchAgoraRtcToken(payload.channelName, payload.userId);
  if (!token) {
    console.warn(
      "[agora] No RTC token returned — check AGORA_APP_CERTIFICATE on edge function."
    );
  }

  rtc.registerEventHandler({
    onJoinChannelSuccess: () => {
      console.log("[agora] joined channel", payload.channelName);
    },
    onUserJoined: (_connection, joinedRemoteUid) => {
      remoteUid = joinedRemoteUid;
      if (payload.enableVideo) {
        try {
          rtc.setupRemoteVideo({
            uid: joinedRemoteUid,
            renderMode: RenderModeType.RenderModeHidden,
          });
        } catch {
          // ignore
        }
      }
      payload.onUserJoined?.(joinedRemoteUid);
    },
    onUserOffline: (_connection, leftUid) => {
      if (leftUid === remoteUid) {
        remoteUid = 0;
      }
      payload.onUserOffline?.(leftUid);
    },
    onError: (err) => {
      console.warn("[agora] error", err);
    },
  });

  const initCode = rtc.initialize({
    appId: appId || AGORA_APP_ID,
    channelProfile: ChannelProfileType.ChannelProfileCommunication,
  });
  if (initCode !== 0) {
    return { ok: false, message: `Agora initialize failed (${initCode})` };
  }

  rtc.enableAudio();
  rtc.setDefaultAudioRouteToSpeakerphone(true);

  if (payload.enableVideo) {
    rtc.enableVideo();
    try {
      rtc.startPreview();
      rtc.setupLocalVideo({
        uid: 0,
        renderMode: RenderModeType.RenderModeHidden,
        mirrorMode: VideoMirrorModeType.VideoMirrorModeEnabled,
      });
    } catch {
      // preview optional on some builds
    }
  }

  const joinCode = rtc.joinChannel(token ?? "", payload.channelName, uid, {
    channelProfile: ChannelProfileType.ChannelProfileCommunication,
    clientRoleType: ClientRoleType.ClientRoleBroadcaster,
    publishMicrophoneTrack: true,
    autoSubscribeAudio: true,
    enableAudioRecordingOrPlayout: true,
    publishCameraTrack: payload.enableVideo,
    autoSubscribeVideo: payload.enableVideo,
  });

  if (joinCode !== 0) {
    return { ok: false, message: `joinChannel failed (${joinCode})` };
  }

  joinedChannel = payload.channelName;
  rtc.adjustRecordingSignalVolume(100);
  rtc.adjustPlaybackSignalVolume(100);

  return { ok: true, uid };
}

export function setAgoraMuted(muted: boolean): void {
  rtcSafe()?.muteLocalAudioStream(muted);
}

export function setAgoraSpeakerphone(enabled: boolean): void {
  rtcSafe()?.setEnableSpeakerphone(enabled);
}

export function switchAgoraCamera(): void {
  try {
    rtcSafe()?.switchCamera();
  } catch {
    // ignore
  }
}

function rtcSafe() {
  return engine;
}

export function leaveAgoraChannel(): void {
  const rtc = engine;
  if (!rtc) return;
  try {
    rtc.stopPreview();
  } catch {
    // ignore
  }
  try {
    if (joinedChannel) {
      rtc.leaveChannel();
      joinedChannel = null;
    }
  } catch {
    // ignore
  }
  remoteUid = 0;
}

/** Agora local preview uses uid 0 in VideoCanvas / RtcSurfaceView. */
export const AGORA_LOCAL_PREVIEW_UID = 0;

/** Tear down engine (e.g. app background). Prefer leaveAgoraChannel between calls. */
export function releaseAgoraEngine(): void {
  const rtc = engine;
  if (!rtc) return;
  leaveAgoraChannel();
  try {
    rtc.release();
  } catch {
    // ignore
  }
  engine = null;
  localUid = 0;
}

export function getAgoraLocalUid(): number {
  return localUid;
}

export function getAgoraRemoteUid(): number {
  return remoteUid;
}
