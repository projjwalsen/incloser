import * as Haptics from "expo-haptics";
import { Platform, Vibration } from "react-native";

function vibrateFallback(ms = 50): void {
  if (Platform.OS === "web") return;
  try {
    Vibration.vibrate(ms);
  } catch {
    // ignore
  }
}

/** Default tap for buttons and pressables. Always tries vibration on Android. */
export function hapticButtonPress(): void {
  if (Platform.OS === "web") return;

  if (Platform.OS === "android") {
    try {
      Vibration.vibrate(55);
    } catch {
      // ignore
    }
    void Haptics.performAndroidHapticsAsync(
      Haptics.AndroidHaptics.Keyboard_Tap
    ).catch(() => {
      vibrateFallback(55);
    });
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    return;
  }

  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {
    vibrateFallback(40);
  });
}

/** Light tap when a model enables call or chat mode. */
export function hapticOnlineModeEnabled(): void {
  if (Platform.OS === "web") return;
  hapticButtonPress();
  if (Platform.OS === "android") {
    void Haptics.performAndroidHapticsAsync(
      Haptics.AndroidHaptics.Confirm
    ).catch(() => {});
  } else {
    void Haptics.notificationAsync(
      Haptics.NotificationFeedbackType.Success
    ).catch(() => {});
  }
}

/** Feedback for mode toggle (both on/off). */
export function hapticModeToggle(): void {
  hapticButtonPress();
}

/** Voice ↔ video (or similar two-option) selection change. */
export function hapticModeSwitch(): void {
  if (Platform.OS === "web") return;
  if (Platform.OS === "android") {
    try {
      Vibration.vibrate(45);
    } catch {
      // ignore
    }
    void Haptics.performAndroidHapticsAsync(
      Haptics.AndroidHaptics.Toggle_On
    ).catch(() => {
      vibrateFallback(45);
    });
    return;
  }
  void Haptics.selectionAsync().catch(() => {
    hapticButtonPress();
  });
}

/** Distinct feedback when ending a call. */
export function hapticCallDrop(): void {
  if (Platform.OS === "web") return;
  if (Platform.OS === "android") {
    try {
      Vibration.vibrate([0, 40, 30, 70]);
    } catch {
      vibrateFallback(80);
    }
    void Haptics.performAndroidHapticsAsync(
      Haptics.AndroidHaptics.Reject
    ).catch(() => {
      vibrateFallback(80);
    });
    return;
  }
  void Haptics.notificationAsync(
    Haptics.NotificationFeedbackType.Warning
  ).catch(() => {
    vibrateFallback(80);
  });
}
