import React from "react";
import { View, Text, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import GradientBackground from "../GradientBackground";
import { colors } from "../../theme/colors";
import { Pressable } from '../HapticPressable';

const GRADIENT = [
  colors.gradient.femaleDashboard.start,
  colors.gradient.femaleDashboard.end,
] as const;

type AppMenuShellProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export function AppMenuShell({
  visible,
  title,
  onClose,
  children,
  footer,
}: AppMenuShellProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <GradientBackground style={styles.root} gradientColors={[...GRADIENT]}>
        <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.iconHit}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <Text style={styles.headerTitle}>{title}</Text>
            <View style={styles.iconHit} />
          </View>
          <View style={styles.body}>{children}</View>
          {footer ? (
            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
              {footer}
            </View>
          ) : null}
        </View>
      </GradientBackground>
    </Modal>
  );
}

export const appMenuStyles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1, paddingHorizontal: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
  },
  iconHit: { width: 40, height: 40, justifyContent: "center", alignItems: "center" },
  headerTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 18,
    lineHeight: 24,
    color: colors.femaleHome.onSurface,
  },
  body: { flex: 1, paddingTop: 8 },
  footer: { paddingTop: 8 },
  scrollBody: { paddingBottom: 24, gap: 12 },
  primaryButton: {
    backgroundColor: colors.primary,
    borderRadius: 28,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryButtonDisabled: { opacity: 0.6 },
  primaryButtonText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: colors.text.white,
  },
  fieldErrorText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: "#DE2828",
    marginBottom: 8,
  },
  langCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 12,
  },
  langLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
    marginBottom: 4,
  },
  langValue: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurface,
    textTransform: "capitalize",
  },
  settingCard: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    padding: 16,
    gap: 8,
    marginBottom: 8,
  },
  settingTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    color: colors.femaleHome.onSurface,
  },
  settingBody: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurfaceVariant,
  },
  staticBulletRow: { flexDirection: "row", gap: 8, paddingRight: 8 },
  staticBulletDot: { color: colors.femaleHome.onSurface, lineHeight: 20 },
  staticBodyText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurface,
  },
  staticCard: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 8,
    padding: 14,
    gap: 6,
  },
  staticCardTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  pickerCard: {
    backgroundColor: colors.background.white,
    borderRadius: 12,
    padding: 16,
    maxHeight: "70%",
  },
  popupTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    color: colors.femaleHome.onSurface,
    marginBottom: 12,
  },
  pickerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  pickerRowSelected: {
    backgroundColor: "rgba(255, 107, 157, 0.12)",
  },
  pickerRowText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
    textTransform: "capitalize",
  },
  popupButton: {
    marginTop: 12,
    backgroundColor: colors.primary,
    borderRadius: 28,
    paddingVertical: 12,
    alignItems: "center",
  },
  popupButtonText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    color: colors.text.white,
  },
});

const styles = appMenuStyles;
