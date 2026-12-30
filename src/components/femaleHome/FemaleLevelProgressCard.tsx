import React from "react";
import { View, Text, StyleSheet, Platform } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import type { ModelTierDefinition, ModelTierProgress } from "@incloser/shared-types";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";

type FemaleLevelProgressCardProps = {
  progress: ModelTierProgress | null;
  onPressProgress?: () => void;
};

function gradientTuple(colors: string[]): [string, string, ...string[]] {
  if (colors.length >= 2) return colors as [string, string, ...string[]];
  return ["#6B4423", "#A97142", "#CD9B5C"];
}

function pickTheme(tier: ModelTierDefinition | null) {
  if (!tier) {
    return {
      label: "BRONZE",
      cardGradient: ["#6B4423", "#A97142", "#CD9B5C"] as [string, string, string],
      barGradient: ["#F0D5B8", "#CD9B5C", "#A97142"] as [string, string, string],
      accent: "#A97142",
      shadow: "#6B4423",
      trophyColor: "#E8C19A",
    };
  }
  const card = gradientTuple(tier.cardGradient);
  const bar = gradientTuple(tier.barGradient);
  return {
    label: tier.displayName.toUpperCase(),
    cardGradient: card,
    barGradient: bar.slice(0, 3) as [string, string, string],
    accent: tier.accent,
    shadow: tier.shadowColor,
    trophyColor: tier.trophyColor,
  };
}

function buildMessage(progress: ModelTierProgress) {
  const tierName = progress.currentTier?.displayName ?? "Bronze";
  if (!progress.nextTier) {
    return {
      title: `Top tier — ${tierName} 💎`,
      body: "You've unlocked the highest rank. Keep shining!",
    };
  }
  const remaining = Math.max(0, progress.nextTier.minLifetimeCalls - progress.lifetimeCalls);
  return {
    title: "You're doing great! 🔥",
    body: `Only ${remaining.toLocaleString()} more lifetime call${
      remaining === 1 ? "" : "s"
    } to unlock ${progress.nextTier.displayName}`,
  };
}

export function FemaleLevelProgressCard({ progress, onPressProgress }: FemaleLevelProgressCardProps) {
  if (!progress) {
    return null;
  }

  const theme = pickTheme(progress.currentTier);
  const message = buildMessage(progress);
  const completedInBracket = progress.progressCalls;
  const targetInBracket = progress.progressTargetCalls;
  const ratio = progress.nextTier ? progress.progressRatio : 1;

  return (
    <LinearGradient
      colors={
        theme.cardGradient.length >= 2
          ? theme.cardGradient
          : (["#6B4423", "#A97142", "#CD9B5C"] as [string, string, string])
      }
      locations={
        theme.cardGradient.length >= 4
          ? [0, 0.33, 0.66, 1]
          : theme.cardGradient.length === 3
            ? [0, 0.45, 1]
            : [0, 1]
      }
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
          <Text style={styles.messageTitle}>{message.title}</Text>
          <Text style={styles.messageBody}>{message.body}</Text>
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
            style={[styles.barFill, { width: `${Math.max(ratio * 100, ratio > 0 ? 4 : 0)}%` }]}
          />
        </View>
        <Text style={styles.barLabel}>
          {progress.nextTier
            ? `${completedInBracket.toLocaleString()} / ${targetInBracket.toLocaleString()}`
            : progress.lifetimeCalls.toLocaleString()}{" "}
          Calls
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