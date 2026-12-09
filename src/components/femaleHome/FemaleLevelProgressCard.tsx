import React from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";

export type ModelTier = "bronze" | "silver" | "gold";

type FemaleLevelProgressCardProps = {
  tier?: ModelTier;
  completedCalls?: number;
  targetCalls?: number;
  badgeLabel?: string;
  onPressProgress?: () => void;
};

const TIER_THEME: Record<
  ModelTier,
  {
    label: string;
    cardGradient: [string, string, string];
    barGradient: [string, string, string];
    accent: string;
    shadow: string;
    trophyColor: string;
  }
> = {
  bronze: {
    label: "BRONZE",
    cardGradient: ["#6B4423", "#A97142", "#CD9B5C"],
    barGradient: ["#F0D5B8", "#CD9B5C", "#A97142"],
    accent: "#A97142",
    shadow: "#6B4423",
    trophyColor: "#E8C19A",
  },
  silver: {
    label: "SILVER",
    cardGradient: ["#64748B", "#94A3B8", "#CBD5E1"],
    barGradient: ["#E2E8F0", "#94A3B8", "#64748B"],
    accent: "#64748B",
    shadow: "#475569",
    trophyColor: "#E2E8F0",
  },
  gold: {
    label: "GOLD",
    cardGradient: ["#B45309", "#D97706", "#FBBF24"],
    barGradient: ["#FDE68A", "#FBBF24", "#D97706"],
    accent: "#B45309",
    shadow: "#92400E",
    trophyColor: "#FDE68A",
  },
};

export function FemaleLevelProgressCard({
  tier = "bronze",
  completedCalls = 8,
  targetCalls = 10,
  badgeLabel = "Silver category",
  onPressProgress,
}: FemaleLevelProgressCardProps) {
  const theme = TIER_THEME[tier];
  const remaining = Math.max(0, targetCalls - completedCalls);
  const progress = Math.min(1, completedCalls / Math.max(targetCalls, 1));

  return (
    <LinearGradient
      colors={theme.cardGradient}
      locations={[0, 0.45, 1]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
      style={styles.card}
    >
      <View style={styles.topRow}>
        <View style={styles.tierBadge}>
          <Ionicons name="trophy" size={22} color={theme.trophyColor} />
          <Text style={styles.tierText}>{theme.label}</Text>
        </View>
        <View style={styles.messageCol}>
          <Text style={styles.messageTitle}>You&apos;re doing great! 🔥</Text>
          <Text style={styles.messageBody}>
            Only {remaining} more call{remaining === 1 ? "" : "s"} to unlock {badgeLabel}
          </Text>
        </View>
        <Pressable style={[styles.progressBtn, { shadowColor: theme.shadow }]} onPress={onPressProgress}>
          <Text style={[styles.progressBtnText, { color: theme.accent }]}>View Progress</Text>
          <Ionicons name="chevron-forward" size={14} color={theme.accent} />
        </Pressable>
      </View>

      <View style={styles.barRow}>
        <View style={styles.barTrack}>
          <LinearGradient
            colors={theme.barGradient}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={[styles.barFill, { width: `${Math.max(progress * 100, progress > 0 ? 4 : 0)}%` }]}
          />
        </View>
        <Text style={styles.barLabel}>
          {completedCalls} / {targetCalls} Calls
        </Text>
      </View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    padding: 16,
    marginTop: 14,
    gap: 12,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  tierBadge: {
    width: 56,
    alignItems: "center",
    gap: 4,
  },
  tierText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 9,
    letterSpacing: 0.5,
    color: colors.text.white,
    textAlign: "center",
  },
  messageCol: {
    flex: 1,
    gap: 4,
  },
  messageTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    lineHeight: 18,
    color: colors.text.white,
  },
  messageBody: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 15,
    color: "rgba(255,255,255,0.92)",
  },
  progressBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: colors.background.white,
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 8,
    maxWidth: 110,
    ...Platform.select({
      ios: {
        shadowOpacity: 0.28,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
      },
      android: {
        elevation: 6,
      },
      default: {},
    }),
  },
  progressBtnText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
  },
  barRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  barTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.28)",
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 3,
    minWidth: 0,
  },
  barLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    lineHeight: 14,
    color: "rgba(255,255,255,0.95)",
    flexShrink: 0,
  },
});
