import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Image,
  Platform,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";
import type { FemaleHomeStats } from "./FemaleHomeStatsRow";
import {
  listSessionHistory,
  type SessionHistoryItem,
} from "../../services/supabase/sessionHistory.service";
import {
  formatSessionDuration,
  formatSessionTime,
} from "../../utils/sessionDisplay";
import { inferPeerRoleForViewer, resolvePeerAvatarSource } from "../../utils/peerAvatar";

const WALLET_IMAGE = require("../../../assets/images/wallet-img.png");

type HistoryFilter = "all" | "video" | "voice" | "chat";

type FemaleSessionHistoryTabProps = {
  userId: string | null;
  stats: FemaleHomeStats;
  earningsTrendPercent: number | null;
};

function formatInr(amount: number) {
  return `₹ ${amount.toFixed(2)}`;
}

function isToday(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

function isYesterday(iso: string) {
  const d = new Date(iso);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return d.toDateString() === y.toDateString();
}

function formatHistoryDateLabel(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Unknown";
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function sessionFilterMode(item: SessionHistoryItem): "video" | "voice" | "chat" {
  if (item.sessionKind === "chat" || item.mode === "text") return "chat";
  if (item.mode === "video") return "video";
  return "voice";
}

function matchesFilter(item: SessionHistoryItem, filter: HistoryFilter) {
  if (filter === "all") return true;
  return sessionFilterMode(item) === filter;
}

function sessionTypeLabel(item: SessionHistoryItem) {
  const mode = sessionFilterMode(item);
  if (mode === "video") return "Video call";
  if (mode === "voice") return "Voice call";
  return "Chat";
}

function sessionIcon(mode: "video" | "voice" | "chat") {
  if (mode === "video") return "videocam" as const;
  if (mode === "voice") return "call" as const;
  return "chatbubble" as const;
}

function sessionColor(mode: "video" | "voice" | "chat") {
  if (mode === "video") return "#7C3AED";
  if (mode === "voice") return colors.primary;
  return "#3B82F6";
}

function groupByDate(items: SessionHistoryItem[]) {
  const sections = new Map<string, SessionHistoryItem[]>();
  for (const item of items) {
    const key = formatHistoryDateLabel(item.startedAt);
    const bucket = sections.get(key) ?? [];
    bucket.push(item);
    sections.set(key, bucket);
  }
  return Array.from(sections.entries()).map(([dateLabel, data]) => ({ dateLabel, data }));
}

function HistoryTodayBanner({
  earningsInr,
  trendPercent,
  videoCount,
  voiceCount,
  chatCount,
}: {
  earningsInr: number;
  trendPercent: number | null;
  videoCount: number;
  voiceCount: number;
  chatCount: number;
}) {
  const { width: screenWidth } = useWindowDimensions();
  const artWidth = Math.round(
    Math.min(118, Math.max(96, Math.round(screenWidth * 0.26))) * 1.5
  );
  const artHeight = Math.round(artWidth * 1.05);
  const showTrend = trendPercent != null && Number.isFinite(trendPercent);
  const trendUp = (trendPercent ?? 0) >= 0;

  const statItems = [
    { label: "Video\nCalls", count: videoCount, icon: "videocam" as const, color: "#7C3AED" },
    { label: "Voice\nCalls", count: voiceCount, icon: "call" as const, color: colors.primary },
    { label: "Chats", count: chatCount, icon: "chatbubble" as const, color: "#3B82F6" },
  ];

  return (
    <View style={bannerStyles.shell}>
      <View style={bannerStyles.card}>
        <View style={bannerStyles.gradientBase} pointerEvents="none">
          <LinearGradient
            colors={["#FFF6FB", "#FFEAF5", "#FFDDF0"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <LinearGradient
            colors={["rgba(255, 255, 255, 0.55)", "transparent", "rgba(255, 255, 255, 0.12)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={bannerStyles.sheenLayer}
          />
          <LinearGradient
            colors={["transparent", "rgba(255, 143, 200, 0.22)", "rgba(255, 79, 163, 0.28)"]}
            start={{ x: 0, y: 0.2 }}
            end={{ x: 1, y: 0.8 }}
            style={bannerStyles.rightWash}
          />
        </View>

        <View style={[bannerStyles.row, { paddingRight: artWidth * 0.48 }]}>
          <View style={bannerStyles.earningsCol}>
            <Text style={bannerStyles.todayLabel}>Today&apos;s Earnings</Text>
            <Text style={bannerStyles.todayAmount}>{formatInr(earningsInr)}</Text>
            {showTrend ? (
              <View style={bannerStyles.trendRow}>
                <Ionicons
                  name={trendUp ? "arrow-up" : "arrow-down"}
                  size={12}
                  color="#059669"
                />
                <Text style={bannerStyles.trendText}>
                  {Math.abs(Math.round(trendPercent!))}% {trendUp ? "more" : "less"} than yesterday
                </Text>
              </View>
            ) : null}
          </View>

          <View style={bannerStyles.statsCol}>
            {statItems.map((item) => (
              <View key={item.label} style={bannerStyles.statCol}>
                <Ionicons name={item.icon} size={18} color={item.color} />
                <Text style={bannerStyles.statCount}>{item.count}</Text>
                <Text style={bannerStyles.statLabel}>{item.label}</Text>
              </View>
            ))}
          </View>
        </View>

        <View
          style={[
            bannerStyles.todayArt,
            { width: artWidth, height: artHeight },
          ]}
          pointerEvents="none"
        >
          <Image
            source={WALLET_IMAGE}
            style={{ width: artWidth, height: artHeight }}
            resizeMode="contain"
          />
        </View>
      </View>
    </View>
  );
}

function HistorySessionRow({ item, isLast }: { item: SessionHistoryItem; isLast?: boolean }) {
  const mode = sessionFilterMode(item);
  const tint = sessionColor(mode);
  const avatarSource = resolvePeerAvatarSource(
    item.peerAvatarId,
    inferPeerRoleForViewer("female")
  );

  return (
    <View style={styles.sessionRow}>
      <Text style={styles.sessionTime}>{formatSessionTime(item.startedAt)}</Text>

      <View style={styles.timelineCol}>
        <View style={[styles.timelineDot, { backgroundColor: tint }]} />
        {isLast ? null : <View style={styles.timelineLine} />}
      </View>

      <View style={styles.avatarWrap}>
        <Image source={avatarSource} style={styles.avatar} />
        <View style={[styles.avatarBadge, { backgroundColor: tint }]}>
          <Ionicons name={sessionIcon(mode)} size={9} color={colors.text.white} />
        </View>
      </View>

      <View style={styles.sessionBody}>
        <Text style={styles.sessionName} numberOfLines={1}>
          {item.peerName}
        </Text>
        <Text style={styles.sessionMeta} numberOfLines={1}>
          {sessionTypeLabel(item)} • {formatSessionDuration(item.durationSeconds)}
        </Text>
      </View>

      <Text style={styles.sessionAmount}>+ {formatInr(item.amountInr)}</Text>
      <Ionicons name="chevron-forward" size={16} color={colors.femaleHome.chevron} />
    </View>
  );
}

export function FemaleSessionHistoryTab({
  userId,
  stats,
  earningsTrendPercent,
}: FemaleSessionHistoryTabProps) {
  const [items, setItems] = useState<SessionHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeFilter, setActiveFilter] = useState<HistoryFilter>("all");

  const loadHistory = useCallback(async () => {
    if (!userId) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const rows = await listSessionHistory(userId, 80);
      setItems(rows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load history");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const filteredItems = useMemo(
    () => items.filter((item) => matchesFilter(item, activeFilter)),
    [activeFilter, items]
  );

  const sections = useMemo(() => groupByDate(filteredItems), [filteredItems]);

  const todayItems = useMemo(() => items.filter((item) => isToday(item.startedAt)), [items]);

  const todayEarnings = useMemo(
    () => todayItems.reduce((sum, item) => sum + item.amountInr, 0),
    [todayItems]
  );

  const yesterdayEarnings = useMemo(
    () =>
      items
        .filter((item) => isYesterday(item.startedAt))
        .reduce((sum, item) => sum + item.amountInr, 0),
    [items]
  );

  const trendPercent = useMemo(() => {
    if (yesterdayEarnings > 0) {
      return ((todayEarnings - yesterdayEarnings) / yesterdayEarnings) * 100;
    }
    return earningsTrendPercent;
  }, [earningsTrendPercent, todayEarnings, yesterdayEarnings]);

  const todayCounts = useMemo(() => {
    let video = 0;
    let voice = 0;
    let chat = 0;
    for (const item of todayItems) {
      const mode = sessionFilterMode(item);
      if (mode === "video") video += 1;
      else if (mode === "voice") voice += 1;
      else chat += 1;
    }
    return { video, voice, chat };
  }, [todayItems]);

  const displayTodayEarnings = todayItems.length === 0 ? stats.todayEarningsInr : todayEarnings;

  return (
    <View style={styles.root}>
      <View style={styles.pageHeading}>
        <View style={styles.pageHeadingText}>
          <Text style={styles.pageTitle}>Session History</Text>
          <Text style={styles.pageSubtitle}>Track your calls and chats</Text>
        </View>
        <Pressable style={styles.calendarBtn} accessibilityLabel="Filter by date">
          <Ionicons name="calendar-outline" size={20} color={colors.primary} />
        </Pressable>
      </View>

      <HistoryTodayBanner
        earningsInr={displayTodayEarnings}
        trendPercent={trendPercent}
        videoCount={todayCounts.video}
        voiceCount={todayCounts.voice}
        chatCount={todayCounts.chat}
      />

      <View style={styles.filterRow}>
        {(
          [
            { key: "all" as const, label: "All", icon: "grid-outline" as const, tint: colors.primary },
            { key: "video" as const, label: "Video", icon: "videocam-outline" as const, tint: "#7C3AED" },
            { key: "voice" as const, label: "Voice", icon: "call-outline" as const, tint: colors.primary },
            { key: "chat" as const, label: "Chat", icon: "chatbubble-outline" as const, tint: "#3B82F6" },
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
                color={active ? colors.text.white : chip.tint}
              />
              <Text
                style={[
                  styles.filterChipText,
                  active && styles.filterChipTextActive,
                  !active && { color: chip.tint },
                ]}
              >
                {chip.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : sections.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>Your completed calls and chats will appear here.</Text>
        </View>
      ) : (
        sections.map((section) => {
          const sectionEarned = section.data.reduce((sum, item) => sum + item.amountInr, 0);
          const sessionCount = section.data.length;

          return (
            <View key={section.dateLabel} style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionDate}>{section.dateLabel}</Text>
                <Text style={styles.sectionSummary}>
                  <Text style={styles.sectionEarned}>{formatInr(sectionEarned)} Earned</Text>
                  <Text style={styles.sectionSessions}> • {sessionCount} Sessions</Text>
                </Text>
              </View>
              {section.data.map((item, index) => (
                <View key={item.id}>
                  <HistorySessionRow item={item} isLast={index === section.data.length - 1} />
                  {index < section.data.length - 1 ? <View style={styles.sessionDivider} /> : null}
                </View>
              ))}
            </View>
          );
        })
      )}
    </View>
  );
}

const bannerStyles = StyleSheet.create({
  shell: {
    width: "100%",
    ...Platform.select({
      ios: {
        shadowColor: "#F92E8E",
        shadowOpacity: 0.14,
        shadowRadius: 14,
        shadowOffset: { width: 0, height: 6 },
      },
      android: { elevation: 4 },
      default: {},
    }),
  },
  card: {
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 18,
    minHeight: 128,
    position: "relative",
    overflow: "visible",
  },
  gradientBase: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 22,
    overflow: "hidden",
  },
  sheenLayer: {
    ...StyleSheet.absoluteFillObject,
    opacity: 0.9,
  },
  rightWash: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: "52%",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    zIndex: 1,
  },
  earningsCol: {
    flexShrink: 0,
    gap: 2,
    maxWidth: "38%",
  },
  todayLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 15,
    color: colors.femaleHome.onSurfaceVariant,
  },
  todayAmount: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 26,
    lineHeight: 32,
    color: colors.primary,
  },
  trendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginTop: 2,
  },
  trendText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 10,
    lineHeight: 13,
    color: "#059669",
    flexShrink: 1,
  },
  statsCol: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-evenly",
    alignItems: "flex-start",
    paddingTop: 2,
  },
  statCol: {
    alignItems: "center",
    gap: 2,
    minWidth: 46,
  },
  statCount: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    lineHeight: 20,
    color: colors.femaleHome.onSurface,
  },
  statLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 8,
    lineHeight: 10,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
  },
  todayArt: {
    position: "absolute",
    right: -14,
    bottom: -18,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
});

const styles = StyleSheet.create({
  root: {
    gap: 14,
    paddingBottom: 8,
    marginTop: 20,
  },
  pageHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  pageHeadingText: {
    flex: 1,
    gap: 2,
  },
  pageTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 22,
    lineHeight: 28,
    color: colors.femaleHome.onSurface,
  },
  pageSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
  },
  calendarBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 79, 163, 0.35)",
    backgroundColor: colors.background.white,
    alignItems: "center",
    justifyContent: "center",
  },
  filterRow: {
    flexDirection: "row",
    gap: 8,
  },
  filterChip: {
    flex: 1,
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
  centerState: {
    paddingVertical: 32,
    alignItems: "center",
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
    textAlign: "center",
  },
  section: {
    gap: 8,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionDate: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
  },
  sectionSummary: {
    flexShrink: 1,
    textAlign: "right",
  },
  sectionEarned: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    color: colors.primary,
  },
  sectionSessions: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
  },
  sessionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 8,
  },
  sessionTime: {
    width: 58,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
  },
  timelineCol: {
    width: 10,
    alignItems: "center",
    alignSelf: "stretch",
    paddingTop: 4,
  },
  timelineDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    backgroundColor: "#E5E7EB",
    marginTop: 4,
    borderRadius: 1,
  },
  avatarWrap: {
    width: 44,
    height: 44,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  avatarBadge: {
    position: "absolute",
    right: -1,
    bottom: -1,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.background.white,
  },
  sessionBody: {
    flex: 1,
    gap: 2,
    minWidth: 0,
  },
  sessionName: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: colors.femaleHome.onSurface,
  },
  sessionMeta: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
  },
  sessionAmount: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: "#14AE5C",
  },
  sessionDivider: {
    height: 1,
    backgroundColor: "rgba(0,0,0,0.05)",
    marginLeft: 76,
  },
});
