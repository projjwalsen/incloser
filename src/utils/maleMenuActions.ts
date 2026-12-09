import { Alert, Linking, Platform, Share } from "react-native";

const SUPPORT_EMAIL = "support@incloser.app";
const SUPPORT_PHONE = "+91 80000 00000";
const SHARE_MESSAGE =
  "Join me on Incloser — meaningful voice and chat connections. Download the app today!";
const STORE_URL = Platform.select({
  ios: "https://apps.apple.com/app/incloser",
  android: "https://play.google.com/store/apps/details?id=com.Incloser",
  default: "https://incloser.app",
});

export function openContactUs() {
  Alert.alert(
    "Contact Us",
    `Email: ${SUPPORT_EMAIL}\nPhone: ${SUPPORT_PHONE}`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Email",
        onPress: () => {
          void Linking.openURL(
            `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent("Incloser support")}`
          );
        },
      },
      {
        text: "Call",
        onPress: () => {
          void Linking.openURL(`tel:${SUPPORT_PHONE.replace(/\s/g, "")}`);
        },
      },
    ]
  );
}

export async function shareApp() {
  try {
    await Share.share({
      message: STORE_URL ? `${SHARE_MESSAGE}\n${STORE_URL}` : SHARE_MESSAGE,
      title: "Share Incloser",
    });
  } catch {
    Alert.alert("Share App", "Unable to open the share sheet right now.");
  }
}

export function rateApp() {
  if (!STORE_URL) {
    Alert.alert("Rate us", "Store link is not available on this device.");
    return;
  }
  void Linking.openURL(STORE_URL).catch(() => {
    Alert.alert("Rate us", "Unable to open the app store right now.");
  });
}

export function promptAddMoney() {
  Alert.alert(
    "Add Money",
    "Wallet top-up will be available in a future update. Your balance is shown in the header and Wallet screen."
  );
}

export function promptDeleteAccount(onConfirm?: () => void) {
  Alert.alert(
    "Delete Account",
    "This will permanently remove your account and data. This action cannot be undone.",
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          Alert.alert(
            "Coming soon",
            "Account deletion will be available in a future update. Contact support if you need help now."
          );
          onConfirm?.();
        },
      },
    ]
  );
}
