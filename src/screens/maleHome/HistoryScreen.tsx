import React, { useCallback, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  SectionList,
  Image,
  ActivityIndicator,
} from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import GradientBackground from "../../components/GradientBackground";
import { colors } from "../../theme/colors";
import { typography } from "../../theme/typography";
import { MALE_TAB_BAR_RESERVED_HEIGHT } from "../../navigation/MaleGlassTabBar";
import { useAuthStore } from "../../store/authStore";
import {
  groupSessionHistoryByDate,
  listSessionHistory,
  type SessionHistoryItem,
  type SessionHistorySection,
} from "../../services/supabase/sessionHistory.service";
import {
  formatSessionDuration,
  formatSessionTime,
  sessionKindLabel,
} from "../../utils/sessionDisplay";
import { inferPeerRoleForViewer, resolvePeerAvatarSource } from "../../utils/peerAvatar";

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const sessionUserId = useAuthStore((s) => s.session?.userId ?? null);
  const [sections, setSections] = useState<SessionHistorySection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const listBottomPadding =
    MALE_TAB_BAR_RESERVED_HEIGHT + Math.max(insets.bottom, 10) + 16;

  const loadHistory = useCallback(async () => {
    if (!sessionUserId) {
      setSections([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const items = await listSessionHistory(sessionUserId);
      setSections(groupSessionHistoryByDate(items));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load history");
      setSections([]);
    } finally {
      setLoading(false);
    }
  }, [sessionUserId]);

  useFocusEffect(
    useCallback(() => {
      void loadHistory();
    }, [loadHistory])
  );

  const renderHistoryItem = ({ item }: { item: SessionHistoryItem }) => {
    const avatarSource = resolvePeerAvatarSource(
      item.peerAvatarId,
      inferPeerRoleForViewer("male")
    );
    const label = sessionKindLabel(item.sessionKind, item.mode);

    return (
      <View style={styles.historyCard}>
        <View style={styles.timeRow}>
          <Image
            source={require("../../../assets/images/phone_icon.png")}
            style={styles.timeIcon}
            resizeMode="contain"
          />
          <Text style={styles.timeText}>
            {formatSessionTime(item.startedAt)} • {formatSessionDuration(item.durationSeconds)}
          </Text>
        </View>

        <View style={styles.friendRow}>
          <Image source={avatarSource} style={styles.avatar} resizeMode="cover" />
          <View style={styles.infoContainer}>
            <Text style={styles.name}>{item.peerName}</Text>
            <Text style={styles.sessionType}>{label}</Text>
            {item.amountInr > 0 ? (
              <Text style={styles.amount}>₹ {item.amountInr.toFixed(2)}</Text>
            ) : null}
          </View>
        </View>
      </View>
    );
  };

  const renderSectionHeader = ({ section }: { section: SessionHistorySection }) => (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{section.dateLabel}</Text>
    </View>
  );

  return (
    <GradientBackground>
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.headerSide} />
          <Text style={styles.headerTitle}>History</Text>
          <View style={styles.headerSide} />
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
          <View style={styles.centerState}>
            <Text style={styles.emptyTitle}>No history yet</Text>
            <Text style={styles.emptyText}>
              Your completed calls and chats will appear here.
            </Text>
          </View>
        ) : (
          <SectionList
            sections={sections}
            keyExtractor={(item) => item.id}
            renderItem={renderHistoryItem}
            renderSectionHeader={renderSectionHeader}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: listBottomPadding },
            ]}
            showsVerticalScrollIndicator={false}
            stickySectionHeadersEnabled={false}
          />
        )}
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 24,
    paddingBottom: 16,
  },
  headerSide: {
    width: 40,
  },
  headerTitle: {
    ...typography.body.large,
    fontSize: 18,
    fontWeight: "600",
    color: colors.text.primary,
  },
  centerState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
    gap: 8,
  },
  emptyTitle: {
    ...typography.body.medium,
    fontSize: 16,
    fontWeight: "600",
    color: colors.text.primary,
  },
  emptyText: {
    ...typography.body.small,
    fontSize: 14,
    color: colors.text.secondary,
    textAlign: "center",
  },
  listContent: {
    paddingHorizontal: 24,
  },
  sectionHeader: {
    paddingVertical: 12,
  },
  sectionTitle: {
    ...typography.body.medium,
    fontSize: 14,
    fontWeight: "600",
    color: colors.text.primary,
  },
  historyCard: {
    backgroundColor: colors.background.white,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  timeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 12,
  },
  timeIcon: {
    width: 14,
    height: 14,
    tintColor: colors.text.secondary,
  },
  timeText: {
    ...typography.body.small,
    fontSize: 12,
    color: colors.text.secondary,
  },
  friendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  infoContainer: {
    flex: 1,
    gap: 2,
  },
  name: {
    ...typography.body.medium,
    fontSize: 16,
    fontWeight: "600",
    color: colors.text.primary,
  },
  sessionType: {
    ...typography.body.small,
    fontSize: 13,
    color: colors.text.secondary,
  },
  amount: {
    ...typography.body.small,
    fontSize: 12,
    fontWeight: "600",
    color: colors.primary,
    marginTop: 2,
  },
});
