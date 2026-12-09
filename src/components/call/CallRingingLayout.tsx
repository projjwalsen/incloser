import React from "react";
import { View, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { ImageSourcePropType } from "react-native";
import GradientBackground from "../GradientBackground";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";
import { WaitScreenAvatarPulse } from "./WaitScreenAvatarPulse";
import { WaitScreenRotatingMessages } from "./WaitScreenRotatingMessages";

type CallRingingLayoutProps = {
  title: string;
  subtitle: string;
  name: string;
  avatarSource: ImageSourcePropType;
  hint?: string;
  showCancel?: boolean;
  cancelLabel?: string;
  onCancel?: () => void;
  variant?: "light" | "dark";
};

export function CallRingingLayout({
  title,
  subtitle,
  name,
  avatarSource,
  hint,
  showCancel = false,
  cancelLabel = "Cancel",
  onCancel,
  variant = "light",
}: CallRingingLayoutProps) {
  const insets = useSafeAreaInsets();
  const isDark = variant === "dark";
  const ringColor = isDark ? colors.callCommunication.primary : colors.primary;

  const content = (
    <View
      style={[
        styles.screen,
        {
          paddingTop: Math.max(insets.top, 16),
          paddingBottom: Math.max(insets.bottom, 24),
        },
      ]}
    >
      <Text style={[styles.title, isDark && styles.titleDark]}>{title}</Text>
      <Text style={[styles.subtitle, isDark && styles.subtitleDark]}>{subtitle}</Text>

      <View style={styles.avatarWrap}>
        <WaitScreenAvatarPulse
          avatarSource={avatarSource}
          ringColor={ringColor}
          avatarRingBackground={
            isDark ? colors.callCommunication.surface : colors.background.white
          }
        />
      </View>

      <Text style={[styles.name, isDark && styles.nameDark]}>{name}</Text>
      {hint ? (
        <Text style={[styles.hint, isDark && styles.hintDark]}>{hint}</Text>
      ) : null}

      <ActivityIndicator
        size="large"
        color={isDark ? colors.primary : colors.button.primary}
        style={styles.spinner}
      />

      <WaitScreenRotatingMessages variant={variant} />

      {showCancel && onCancel ? (
        <Pressable style={styles.cancelBtn} onPress={onCancel}>
          <Text style={styles.cancelText}>{cancelLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );

  if (isDark) {
    return <View style={styles.darkRoot}>{content}</View>;
  }

  return <GradientBackground style={styles.flex}>{content}</GradientBackground>;
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  darkRoot: {
    flex: 1,
    backgroundColor: colors.callCommunication.surface,
  },
  screen: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 24,
  },
  title: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 8,
  },
  titleDark: {
    color: "rgba(255,255,255,0.7)",
  },
  subtitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 22,
    lineHeight: 28,
    color: colors.femaleHome.onSurface,
    marginTop: 4,
    textAlign: "center",
  },
  subtitleDark: {
    color: colors.text.white,
  },
  avatarWrap: {
    marginTop: 36,
    marginBottom: 8,
  },
  name: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 26,
    lineHeight: 32,
    color: colors.femaleHome.onSurface,
    marginTop: 16,
    textAlign: "center",
  },
  nameDark: {
    color: colors.text.white,
  },
  hint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 6,
  },
  hintDark: {
    color: "rgba(255,255,255,0.65)",
  },
  spinner: {
    marginTop: 28,
  },
  cancelBtn: {
    marginTop: "auto",
    minWidth: 160,
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 28,
    backgroundColor: "#EF4444",
    alignItems: "center",
  },
  cancelText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    color: colors.text.white,
  },
});
