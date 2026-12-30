import React, { useState } from "react";
import { View, Text, StyleSheet, Modal } from 'react-native';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import GradientBackground from "../GradientBackground";
import { colors } from "../../theme/colors";
import { useAuthStore } from "../../store/authStore";
import { useOnboardingStore } from "../../store/onboardingStore";
import { clearLocalUserSession } from "../../services/supabase/session.service";
import { clearMaleDisplayNameCache } from "../../services/maleProfileCache.service";
import type { LegalScreen } from "../../constants/legalContent";
import { Pressable } from '../HapticPressable';

type MaleSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
  onLoggedOut: () => void;
  onOpenLegal: (screen: LegalScreen) => void;
  onOpenHelpSafety?: () => void;
};

export default function MaleSettingsModal({
  visible,
  onClose,
  onLoggedOut,
  onOpenLegal,
  onOpenHelpSafety,
}: MaleSettingsModalProps) {
  const insets = useSafeAreaInsets();
  const clearSession = useAuthStore((s) => s.clearSession);
  const resetOnboarding = useOnboardingStore((s) => s.reset);
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      const userId = useAuthStore.getState().session?.userId;
      if (userId) {
        await clearMaleDisplayNameCache(userId);
      }
      await clearLocalUserSession();
    } catch {
      // Continue local logout even if storage cleanup fails.
    } finally {
      clearSession();
      resetOnboarding();
      setLoading(false);
      onLoggedOut();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <GradientBackground
        style={styles.root}
        gradientColors={[
          colors.gradient.femaleDashboard.start,
          colors.gradient.femaleDashboard.end,
        ]}
      >
        <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.iconHit}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <Text style={styles.title}>Settings</Text>
            <View style={styles.iconHit} />
          </View>

          <View style={styles.body}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Account</Text>
              <Text style={styles.cardBody}>
                Manage account preferences and sign out securely.
              </Text>
            </View>
            <View style={styles.listCard}>
              <Pressable
                style={styles.listRow}
                onPress={() => {
                  onClose();
                  onOpenHelpSafety?.();
                }}
              >
                <Text style={styles.listText}>Help & Safety</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.listRow} onPress={() => onOpenLegal("terms")}>
                <Text style={styles.listText}>Terms & Conditions</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.listRow} onPress={() => onOpenLegal("privacy")}>
                <Text style={styles.listText}>Privacy Policy</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.listRow} onPress={() => onOpenLegal("refund")}>
                <Text style={styles.listText}>Refund Policy</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.listRow} onPress={() => onOpenLegal("faq")}>
                <Text style={styles.listText}>FAQ's</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
            </View>
          </View>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Pressable
              onPress={handleLogout}
              style={[styles.logoutButton, loading && styles.logoutDisabled]}
              disabled={loading}
            >
              <Text style={styles.logoutText}>
                {loading ? "Logging out..." : "Logout"}
              </Text>
            </Pressable>
          </View>
        </View>
      </GradientBackground>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1, paddingHorizontal: 16 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
  },
  iconHit: { width: 40, height: 40, justifyContent: "center", alignItems: "center" },
  title: {
    fontFamily: "Poppins_500Medium",
    fontSize: 18,
    lineHeight: 24,
    color: colors.femaleHome.onSurface,
  },
  body: { flex: 1, paddingTop: 16, gap: 12 },
  card: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    padding: 16,
    gap: 8,
  },
  cardTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
  },
  cardBody: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurfaceVariant,
  },
  listCard: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    overflow: "hidden",
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.femaleHome.outline,
  },
  listText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
  },
  footer: { paddingTop: 8 },
  logoutButton: {
    backgroundColor: colors.primary,
    borderRadius: 28,
    paddingVertical: 14,
    alignItems: "center",
  },
  logoutDisabled: { opacity: 0.6 },
  logoutText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: colors.text.white,
  },
});
