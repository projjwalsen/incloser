import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";

export type FemaleHomeStats = {
  rating: number;
  ratingCount: number;
  callsReceivedToday: number;
  todayEarningsInr: number;
  onlineMinutesToday: number;
};

type FemaleHomeStatsRowProps = {
  stats: FemaleHomeStats;
};

function formatOnlineTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h <= 0) return `${m}m`;
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}

export function FemaleHomeStatsRow({ stats }: FemaleHomeStatsRowProps) {
  const items = [
    {
      icon: "star" as const,
      iconColor: "#7C3AED",
      iconBg: "rgba(124, 58, 237, 0.12)",
      value: stats.ratingCount > 0 ? stats.rating.toFixed(1) : "New",
      label: "My Rating",
    },
    {
      icon: "call" as const,
      iconColor: colors.primary,
      iconBg: "rgba(255, 79, 163, 0.12)",
      value: String(stats.callsReceivedToday),
      label: "Calls Received",
    },
    {
      icon: "wallet-outline" as const,
      iconColor: "#059669",
      iconBg: "rgba(5, 150, 105, 0.12)",
      value: `₹${Math.round(stats.todayEarningsInr)}`,
      label: "Today's Earnings",
    },
    {
      icon: "time-outline" as const,
      iconColor: "#4281CA",
      iconBg: "rgba(66, 129, 202, 0.12)",
      value: formatOnlineTime(stats.onlineMinutesToday),
      label: "Online Time",
    },
  ];

  return (
    <View style={styles.row}>
      {items.map((item) => (
        <View key={item.label} style={styles.cell}>
          <View style={[styles.iconWrap, { backgroundColor: item.iconBg }]}>
            <Ionicons name={item.icon} size={14} color={item.iconColor} />
          </View>
          <Text style={styles.value} numberOfLines={1}>
            {item.value}
          </Text>
          <Text style={styles.label} numberOfLines={2}>
            {item.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    gap: 8,
    marginTop: 14,
  },
  cell: {
    flex: 1,
    backgroundColor: colors.background.white,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    shadowColor: "#1A1A1A",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    lineHeight: 16,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
  },
  label: {
    fontFamily: "Poppins_400Regular",
    fontSize: 9,
    lineHeight: 12,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
  },
});
