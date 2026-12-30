import React from "react";
import { Modal, View, Text, StyleSheet, ScrollView, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { ModelTierDefinition, ModelTierProgress } from "@incloser/shared-types";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";

type Props = {
  visible: boolean;
  progress: ModelTierProgress;
  onClose: () => void;
};

function gradientTuple(colors: string[]): [string, string, ...string[]] {
  if (colors.length >= 2) return colors as [string, string, ...string[]];
  return ["#6B4423", "#A97142", "#CD9B5C"];
}

function TierRow({
  tier,
  lifetimeCalls,
  isCurrent,
}: {
  tier: ModelTierDefinition;
  lifetimeCalls: number;
  isCurrent: boolean;
}) {
  const unlocked = lifetimeCalls >= tier.minLifetimeCalls;

  return (
    <View style={[styles.tierRow, isCurrent && styles.tierRowCurrent]}>
      <LinearGradient
        colors={gradientTuple(tier.cardGradient).slice(0, 3) as [string, string, string]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.tierSwatch}
      >
        <Ionicons name="trophy" size={16} color={tier.trophyColor} />
      </LinearGradient>
      <View style={styles.tierBody}>
        <View style={styles.tierTitleRow}>
          <Text style={styles.tierName}>{tier.displayName}</Text>
          {isCurrent ? (
            <Text style={styles.currentPill}>Current</Text>
          ) : unlocked ? (
            <Ionicons name="checkmark-circle" size={18} color="#059669" />
          ) : (
            <Ionicons name="lock-closed" size={16} color={colors.femaleHome.onSurfaceVariant} />
          )}
        </View>
        <Text style={styles.tierThreshold}>
          {tier.minLifetimeCalls.toLocaleString()} lifetime calls
        </Text>
        {tier.benefitsMarkdown?.trim() ? (
          <Text style={styles.tierBenefits}>{tier.benefitsMarkdown.trim()}</Text>
        ) : (
          <Text style={styles.tierBenefitsMuted}>Benefits coming soon.</Text>
        )}
      </View>
    </View>
  );
}

export function FemaleTierProgressModal({ visible, progress, onClose }: Props) {
  const currentId = progress.currentTier?.id;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text style={styles.title}>Your rank progress</Text>
            <Pressable onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={24} color={colors.femaleHome.onSurface} />
            </Pressable>
          </View>
          <Text style={styles.subtitle}>
            {progress.lifetimeCalls.toLocaleString()} completed calls lifetime
          </Text>
          <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
            {progress.tiers.map((tier) => (
              <TierRow
                key={tier.id}
                tier={tier}
                lifetimeCalls={progress.lifetimeCalls}
                isCurrent={tier.id === currentId}
              />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    maxHeight: "88%",
    backgroundColor: colors.background.white,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
    paddingHorizontal: 16,
    paddingBottom: Platform.OS === "ios" ? 28 : 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    color: colors.femaleHome.onSurface,
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 12,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
  },
  scroll: { flexGrow: 0 },
  scrollContent: { gap: 10, paddingBottom: 8 },
  tierRow: {
    flexDirection: "row",
    gap: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.06)",
    backgroundColor: "#FAFAFA",
  },
  tierRowCurrent: {
    borderColor: "rgba(124, 58, 237, 0.35)",
    backgroundColor: "rgba(124, 58, 237, 0.06)",
  },
  tierSwatch: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  tierBody: { flex: 1, gap: 4 },
  tierTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  tierName: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.femaleHome.onSurface,
    flex: 1,
  },
  currentPill: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    color: "#7C3AED",
    backgroundColor: "rgba(124, 58, 237, 0.12)",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
    overflow: "hidden",
  },
  tierThreshold: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
  },
  tierBenefits: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 17,
    color: colors.femaleHome.onSurface,
  },
  tierBenefitsMuted: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    fontStyle: "italic",
    color: colors.femaleHome.onSurfaceVariant,
  },
});