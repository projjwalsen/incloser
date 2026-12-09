import { Audio } from "expo-av";
import { Camera } from "expo-camera";

export type CallPermissions = {
  microphone: boolean;
  camera: boolean;
};

export async function getCallPermissions(): Promise<CallPermissions> {
  const [audio, camera] = await Promise.all([
    Audio.getPermissionsAsync(),
    Camera.getCameraPermissionsAsync(),
  ]);

  return {
    microphone: audio.granted,
    camera: camera.granted,
  };
}

/** Microphone only — used for call/chat enable on the dashboard. */
export async function requestMicrophonePermission(): Promise<boolean> {
  const audio = await Audio.requestPermissionsAsync();
  return audio.granted;
}

/** Camera only — used when offering video call mode. */
export async function requestCameraPermission(): Promise<boolean> {
  const camera = await Camera.requestCameraPermissionsAsync();
  return camera.granted;
}

/** Triggers the OS permission dialogs when not yet granted. */
export async function requestCallPermissions(): Promise<CallPermissions> {
  const [audio, camera] = await Promise.all([
    Audio.requestPermissionsAsync(),
    Camera.requestCameraPermissionsAsync(),
  ]);

  return {
    microphone: audio.granted,
    camera: camera.granted,
  };
}

/** Mic for call enable; camera is read-only until video mode is chosen. */
export async function refreshCallTabPermissions(): Promise<CallPermissions> {
  let audio = await Audio.getPermissionsAsync();
  if (!audio.granted) {
    audio = await Audio.requestPermissionsAsync();
  }
  const camera = await Camera.getCameraPermissionsAsync();
  return {
    microphone: audio.granted,
    camera: camera.granted,
  };
}
