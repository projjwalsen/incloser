import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useOnboardingStore } from "../../store/onboardingStore";
import { colors } from "../../theme/colors";
import { typography } from "../../theme/typography";

export default function FemaleProfileScreen() {
  const insets = useSafeAreaInsets();
  const { nickname, language, secondaryLanguages, phone, countryCode } = useOnboardingStore();

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16), paddingHorizontal: 20 }]}>
      <Text style={styles.title}>Female Home</Text>
      <Text style={styles.subtitle}>Profile</Text>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Account</Text>
        <Text style={styles.cardLine}>
          {countryCode} {phone || "—"}
        </Text>
        <Text style={styles.cardLine}>{nickname || "—"}</Text>
        <Text style={styles.cardMuted}>Primary: {language ?? "—"}</Text>
        {secondaryLanguages.length > 0 ? (
          <Text style={styles.cardMuted}>Also: {secondaryLanguages.join(", ")}</Text>
        ) : null}
      </View>

      <View style={styles.row}>
        <Text style={styles.badgeLabel}>Verification</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>Pending review</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background.white },
  title: { ...typography.display.small, fontSize: 24, marginBottom: 4 },
  subtitle: { ...typography.body.medium, color: colors.text.secondary, marginBottom: 20 },
  card: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  cardTitle: { ...typography.body.medium, fontWeight: "600", marginBottom: 8 },
  cardLine: { ...typography.body.medium, color: colors.text.primary, marginBottom: 4 },
  cardMuted: { ...typography.body.small, color: colors.text.secondary, marginTop: 4 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  badgeLabel: { ...typography.body.medium, color: colors.text.secondary },
  badge: {
    backgroundColor: "#FEF3C7",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: { fontSize: 13, color: "#92400E", fontWeight: "600" },
});
