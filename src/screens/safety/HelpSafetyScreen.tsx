import React from "react";
import { View, Text, StyleSheet, ScrollView } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { AuthStackParamList } from "../../navigation/types";
import GradientBackground from "../../components/GradientBackground";
import { Pressable } from "../../components/HapticPressable";
import { colors } from "../../theme/colors";

type Nav = NativeStackNavigationProp<AuthStackParamList, "HelpSafety">;

export default function HelpSafetyScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();

  return (
    <GradientBackground
      style={styles.root}
      gradientColors={[colors.gradient.femaleDashboard.start, colors.gradient.femaleDashboard.end]}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.iconHit}>
          <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
        </Pressable>
        <Text style={styles.title}>Help & Safety</Text>
        <View style={styles.iconHit} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 24) }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.lead}>
          Use in-app reporting for safety concerns. The person you report is not notified when you
          submit a report.
        </Text>

        <Pressable
          style={styles.primaryCard}
          onPress={() => navigation.navigate("ReportSafetyConcern", {})}
        >
          <View style={styles.primaryRow}>
            <Ionicons name="shield-checkmark" size={28} color={colors.primary} />
            <View style={styles.primaryText}>
              <Text style={styles.primaryTitle}>Report a Safety Concern</Text>
              <Text style={styles.primaryBody}>
                Child safety, harassment, harmful content, suspicious accounts, and more.
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.femaleHome.onSurfaceVariant} />
          </View>
        </Pressable>

        <View style={styles.noteCard}>
          <Text style={styles.noteTitle}>Child safety</Text>
          <Text style={styles.noteBody}>
            For urgent child sexual abuse or exploitation concerns, use the child safety category.
            Our team prioritizes those reports and handles them according to applicable law.
          </Text>
        </View>
      </ScrollView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  iconHit: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: {
    flex: 1,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "600",
    color: colors.femaleHome.onSurface,
  },
  scroll: { paddingHorizontal: 20, paddingTop: 8 },
  lead: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurfaceVariant,
    marginBottom: 20,
  },
  primaryCard: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
  },
  primaryRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  primaryText: { flex: 1 },
  primaryTitle: { fontSize: 16, fontWeight: "600", color: colors.femaleHome.onSurface },
  primaryBody: { fontSize: 13, color: colors.femaleHome.onSurfaceVariant, marginTop: 4 },
  noteCard: {
    backgroundColor: "rgba(255,255,255,0.75)",
    borderRadius: 14,
    padding: 14,
  },
  noteTitle: { fontSize: 14, fontWeight: "600", color: colors.femaleHome.onSurface, marginBottom: 6 },
  noteBody: { fontSize: 13, lineHeight: 19, color: colors.femaleHome.onSurfaceVariant },
});