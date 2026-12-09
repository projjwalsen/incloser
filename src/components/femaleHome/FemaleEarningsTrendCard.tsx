import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";

type FemaleEarningsTrendCardProps = {
  todayEarningsInr: number;
  trendPercent?: number | null;
};

const SPARKLINE = [0.35, 0.55, 0.45, 0.7, 0.6, 0.85, 0.75, 1];

export function FemaleEarningsTrendCard({
  todayEarningsInr,
  trendPercent,
}: FemaleEarningsTrendCardProps) {
  const showTrend = trendPercent != null && Number.isFinite(trendPercent);

  return (
    <View style={styles.card}>
      <View style={styles.left}>
        <View style={styles.iconWrap}>
          <Ionicons name="wallet-outline" size={18} color={colors.primary} />
        </View>
        <View>
          <Text style={styles.label}>Today&apos;s Earnings</Text>
          <Text style={styles.amount}>₹{Math.round(todayEarningsInr)}</Text>
        </View>
      </View>
      <View style={styles.chartCol}>
        <View style={styles.sparkline}>
          {SPARKLINE.map((h, i) => (
            <View
              key={i}
              style={[
                styles.sparkBar,
                {
                  height: `${h * 100}%`,
                  opacity: i === SPARKLINE.length - 1 ? 1 : 0.45 + h * 0.35,
                },
              ]}
            />
          ))}
        </View>
        {showTrend ? (
          <View style={styles.trendPill}>
            <Ionicons name="arrow-up" size={10} color="#059669" />
            <Text style={styles.trendText}>{Math.abs(Math.round(trendPercent))}% vs yesterday</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.background.white,
    borderRadius: 18,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.9)",
    shadowColor: "#1A1A1A",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255, 79, 163, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
  },
  amount: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 22,
    lineHeight: 28,
    color: colors.femaleHome.onSurface,
  },
  chartCol: {
    alignItems: "flex-end",
    gap: 6,
    minWidth: 100,
  },
  sparkline: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 3,
    height: 36,
    width: 72,
  },
  sparkBar: {
    flex: 1,
    borderRadius: 2,
    backgroundColor: colors.primary,
    minHeight: 4,
  },
  trendPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: "rgba(5, 150, 105, 0.12)",
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  trendText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 9,
    color: "#059669",
  },
});
