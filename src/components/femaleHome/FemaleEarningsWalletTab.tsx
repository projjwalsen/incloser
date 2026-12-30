import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";
import type { FemaleHomeStats } from "./FemaleHomeStatsRow";
import { WalletTopBanner } from "./WalletTopBanner";
import {
  listModelLedger,
  type ModelLedgerItem,
  type ModelLedgerSummary,
} from "../../services/supabase/walletHistory.service";
import { formatLedgerDate, formatSessionTime } from "../../utils/sessionDisplay";
import {
  modelLedgerLineMeta,
  modelLedgerLineTitle,
} from "../../utils/modelLedgerDisplay";
import type { ModelLedgerFilterMode } from "../../services/supabase/walletHistory.service";

type LedgerFilter = ModelLedgerFilterMode;

type FemaleEarningsWalletTabProps = {
  userId: string | null;
  summary: ModelLedgerSummary;
  stats: FemaleHomeStats;
  loading: boolean;
  onOpenFullLedger: () => void;
  onWithdraw?: () => void;
};

function formatInr(amount: number) {
  return `₹ ${amount.toFixed(2)}`;
}

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

function isThisMonth(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
}

function matchesFilter(row: ModelLedgerItem, filter: LedgerFilter) {
  return filter === "all" || row.filterMode === filter;
}

function ledgerIcon(mode: ModelLedgerItem["filterMode"]) {
  if (mode === "video") return "videocam" as const;
  if (mode === "voice") return "call" as const;
  if (mode === "chat") return "chatbubble" as const;
  if (mode === "prize") return "trophy" as const;
  return "wallet" as const;
}

function ledgerIconColor(mode: ModelLedgerItem["filterMode"]) {
  if (mode === "video") return "#7C3AED";
  if (mode === "voice") return colors.primary;
  if (mode === "chat") return "#3B82F6";
  if (mode === "prize") return "#D97706";
  return colors.femaleHome.onSurfaceVariant;
}

export function FemaleEarningsWalletTab({
  userId,
  summary,
  stats,
  loading,
  onOpenFullLedger,
  onWithdraw,
}: FemaleEarningsWalletTabProps) {
  const [ledgerRows, setLedgerRows] = useState<ModelLedgerItem[]>([]);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState<LedgerFilter>("all");

  const loadLedger = useCallback(async () => {
    if (!userId) {
      setLedgerRows([]);
      return;
    }
    setLedgerLoading(true);
    try {
      const rows = await listModelLedger(userId, "all", 80);
      setLedgerRows(rows);
    } catch {
      setLedgerRows([]);
    } finally {
      setLedgerLoading(false);
    }
  }, [userId]);

  const prizeKpiInr = useMemo(() => {
    const fromRows = ledgerRows
      .filter((row) => row.filterMode === "prize")
      .reduce((sum, row) => sum + row.amountInr, 0);
    return Math.max(summary.totalPrizeMoneyInr, fromRows);
  }, [ledgerRows, summary.totalPrizeMoneyInr]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const filteredRows = useMemo(
    () => ledgerRows.filter((row) => matchesFilter(row, activeFilter)),
    [activeFilter, ledgerRows]
  );

  const todayRows = useMemo(
    () => filteredRows.filter((row) => isToday(row.occurredAt)),
    [filteredRows]
  );

  const todayEarnings = useMemo(
    () => todayRows.reduce((sum, row) => sum + row.amountInr, 0),
    [todayRows]
  );

  const monthRows = useMemo(
    () => ledgerRows.filter((row) => isThisMonth(row.occurredAt)),
    [ledgerRows]
  );

  const recentRows = filteredRows.slice(0, 6);

  const groupedRecent = useMemo(() => {
    const groups: { dateLabel: string; items: ModelLedgerItem[] }[] = [];
    for (const item of recentRows) {
      const dateLabel = formatLedgerDate(item.occurredAt);
      const last = groups[groups.length - 1];
      if (last?.dateLabel === dateLabel) {
        last.items.push(item);
      } else {
        groups.push({ dateLabel, items: [item] });
      }
    }
    return groups;
  }, [recentRows]);

  const displayEarnings =
    activeFilter === "all" && todayRows.length === 0
      ? stats.todayEarningsInr
      : todayEarnings;

  const callsReceived = monthRows.filter(
    (row) => row.filterMode === "voice" || row.filterMode === "video"
  ).length;

  if (loading) {
    return (
      <View style={styles.centerState}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <WalletTopBanner
        balanceInr={summary.redeemableBalanceInr}
        onWithdraw={onWithdraw}
      />

      <View style={styles.quickStatsRow}>
        {[
          {
            icon: "time-outline" as const,
            color: "#7C3AED",
            bg: "rgba(124, 58, 237, 0.1)",
            label: "Total Talktime",
            value: `${summary.totalTalktimeMinutes} min`,
          },
          {
            icon: "wallet-outline" as const,
            color: colors.primary,
            bg: "rgba(255, 79, 163, 0.12)",
            label: "Today's Earnings",
            value: formatInr(displayEarnings),
          },
          {
            icon: "call-outline" as const,
            color: "#14AE5C",
            bg: "rgba(20, 174, 92, 0.12)",
            label: "Calls Received",
            value: String(callsReceived || stats.callsReceivedToday),
          },
          {
            icon: "trophy-outline" as const,
            color: "#D97706",
            bg: "rgba(217, 119, 6, 0.12)",
            label: "Prize money",
            value: formatInr(prizeKpiInr),
          },
        ].map((item) => (
          <View key={item.label} style={styles.quickStatCard}>
            <View style={[styles.quickStatIcon, { backgroundColor: item.bg }]}>
              <Ionicons name={item.icon} size={16} color={item.color} />
            </View>
            <Text style={styles.quickStatValue} numberOfLines={1}>
              {item.value}
            </Text>
            <Text style={styles.quickStatLabel} numberOfLines={2}>
              {item.label}
            </Text>
          </View>
        ))}
      </View>

      <View style={styles.filterRow}>
        {(
          [
            { key: "all" as const, label: "All", icon: "grid-outline" as const },
            { key: "video" as const, label: "Video", icon: "videocam-outline" as const },
            { key: "voice" as const, label: "Voice", icon: "call-outline" as const },
            { key: "chat" as const, label: "Chat", icon: "chatbubble-outline" as const },
            { key: "prize" as const, label: "Prize", icon: "trophy-outline" as const },
          ] as const
        ).map((chip) => {
          const active = activeFilter === chip.key;
          return (
            <Pressable
              key={chip.key}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setActiveFilter(chip.key)}
            >
              <Ionicons
                name={chip.icon}
                size={14}
                color={active ? colors.text.white : colors.primary}
              />
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.recentHeader}>
        <Text style={styles.recentTitle}>Recent Transactions</Text>
        <Pressable onPress={onOpenFullLedger} hitSlop={8}>
          <Text style={styles.viewAll}>View All</Text>
        </Pressable>
      </View>

      {ledgerLoading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : groupedRecent.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>No earnings recorded yet.</Text>
        </View>
      ) : (
        groupedRecent.map((group) => (
          <View key={group.dateLabel} style={styles.txnGroup}>
            <Text style={styles.txnDate}>{group.dateLabel}</Text>
            {group.items.map((item) => (
              <Pressable key={item.id} style={styles.txnCard} onPress={onOpenFullLedger}>
                <View style={styles.txnTimeline}>
                  <View
                    style={[styles.txnDot, { backgroundColor: ledgerIconColor(item.filterMode) }]}
                  />
                  <View style={styles.txnLine} />
                </View>
                <View
                  style={[
                    styles.txnIconWrap,
                    { backgroundColor: `${ledgerIconColor(item.filterMode)}18` },
                  ]}
                >
                  <Ionicons
                    name={ledgerIcon(item.filterMode)}
                    size={16}
                    color={ledgerIconColor(item.filterMode)}
                  />
                </View>
                <View style={styles.txnBody}>
                  <Text style={styles.txnTitle} numberOfLines={2}>
                    {modelLedgerLineTitle(item)}
                  </Text>
                  <Text style={styles.txnMeta} numberOfLines={2}>
                    {modelLedgerLineMeta(item, formatSessionTime)}
                  </Text>
                </View>
                <Text style={styles.txnAmount}>+ {formatInr(item.amountInr)}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.femaleHome.chevron} />
              </Pressable>
            ))}
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: 14,
    paddingBottom: 8,
    marginTop: 20,
  },
  centerState: {
    paddingVertical: 40,
    alignItems: "center",
  },
  quickStatsRow: {
    flexDirection: "row",
    gap: 8,
  },
  quickStatCard: {
    flex: 1,
    backgroundColor: colors.background.white,
    borderRadius: 14,
    padding: 10,
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.05,
        shadowRadius: 4,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 2 },
      default: {},
    }),
  },
  quickStatIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  quickStatValue: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
  },
  quickStatLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 9,
    lineHeight: 12,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
  },
  filterRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  filterChip: {
    minWidth: "18%",
    flexGrow: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.background.white,
    borderWidth: 1,
    borderColor: "rgba(255, 79, 163, 0.25)",
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    color: colors.primary,
  },
  filterChipTextActive: {
    color: colors.text.white,
  },
  recentHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  recentTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    color: colors.femaleHome.onSurface,
  },
  viewAll: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    color: colors.primary,
  },
  emptyCard: {
    backgroundColor: colors.background.white,
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
  },
  txnGroup: {
    gap: 8,
  },
  txnDate: {
    fontFamily: "Poppins_500Medium",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
    marginBottom: 2,
  },
  txnCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.background.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.04)",
  },
  txnTimeline: {
    width: 10,
    alignItems: "center",
    alignSelf: "stretch",
    paddingTop: 4,
  },
  txnDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  txnLine: {
    flex: 1,
    width: 2,
    backgroundColor: "#E5E7EB",
    marginTop: 4,
    borderRadius: 1,
  },
  txnIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  txnBody: {
    flex: 1,
    gap: 2,
  },
  txnTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: colors.femaleHome.onSurface,
  },
  txnMeta: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    color: colors.femaleHome.onSurfaceVariant,
  },
  txnAmount: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#14AE5C",
  },
});
