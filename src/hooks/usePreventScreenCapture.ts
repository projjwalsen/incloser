import { useEffect } from "react";
import * as ScreenCapture from "expo-screen-capture";

/**
 * When false, call/chat screens allow screenshots and screen recording (e.g. Play
 * Console demo videos). Set true again before wide production if you want
 * FLAG_SECURE on sensitive sessions.
 */
export const PREVENT_SCREEN_CAPTURE_ON_CALLS_AND_CHAT = false;

/**
 * Blocks screenshots and screen recording while mounted (Android FLAG_SECURE;
 * iOS best-effort via expo-screen-capture).
 */
export function usePreventScreenCapture(enabled = true): void {
  useEffect(() => {
    if (!PREVENT_SCREEN_CAPTURE_ON_CALLS_AND_CHAT || !enabled) return;

    void ScreenCapture.preventScreenCaptureAsync().catch((error) => {
      if (__DEV__) {
        console.warn("[usePreventScreenCapture] prevent failed", error);
      }
    });

    return () => {
      void ScreenCapture.allowScreenCaptureAsync().catch((error) => {
        if (__DEV__) {
          console.warn("[usePreventScreenCapture] allow failed", error);
        }
      });
    };
  }, [enabled]);
}
