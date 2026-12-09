import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, Modal, Platform, ActivityIndicator } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from '../HapticPressable';
import {
  fetchAppFeatureSettings,
  submitSessionRating,
} from "../../services/supabase/appSettings.service";
import { hapticButtonPress } from "../../utils/haptics";

export type MaleSpendingSummary = {
  sessionKind: "call" | "chat";
  remoteName?: string;
  /** Session id for post-session rating (call or chat). */
  sessionId?: string;
  /** @deprecated Use sessionId */
  callSessionId?: string;
  /** Model user id (receiver). */
  modelUserId?: string;
  /** Male caller user id — used when submitting rating. */
  callerUserId?: string;
  mode?: string;
  /** True when voice call upgraded to video. */
  upgraded?: boolean;
  durationSeconds: number;
  /** Total minutes billed to the male (ceiling). */
  callerChargedMinutes: number;
  /** Total ₹ debited from wallet for this session. */
  callerTotalDebitedInr: number;
  /** Per-mode breakdown for upgraded calls. */
  callerVoiceMinutes?: number;
  callerVideoMinutes?: number;
  callerVoiceInr?: number;
  callerVideoInr?: number;
  rateInrPerMin?: number;
  voiceRateInrPerMin?: number;
  videoRateInrPerMin?: number;
  /** Wallet balance after this session. */
  balanceAfterInr?: number;
  /** Top-up CTA. */
  onPressAddMoney?: () => void;
};

type MaleSessionSpendingModalProps = {
  visible: boolean;
  summary: MaleSpendingSummary | null;
  onDismiss: () => void;
};

function formatDuration(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

function modeLabel(mode?: string, sessionKind?: "call" | "chat"): string {
  if (sessionKind === "chat" || mode === "text") return "Text chat";
  if (mode === "video") return "Video call";
  return "Voice call";
}

function formatInr(value?: number): string {
  return `₹ ${Number(value ?? 0).toFixed(2)}`;
}

function StarRatingRow({
  value,
  onChange,
}: {
  value: number;
  onChange: (stars: number) => void;
}) {
  return (
    <View style={styles.starsRow}>
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= value;
        return (
          <Pressable
            key={star}
            onPress={() => {
              hapticButtonPress();
              onChange(star);
            }}
            style={({ pressed }) => [styles.starBtn, pressed && styles.pressed]}
            accessibilityRole="button"
            accessibilityLabel={`Rate ${star} star${star === 1 ? "" : "s"}`}
          >
            <Ionicons
              name={filled ? "star" : "star-outline"}
              size={32}
              color={filled ? "#F59E0B" : colors.femaleHome.onSurfaceVariant}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

export function MaleSessionSpendingModal({
  visible,
  summary,
  onDismiss,
}: MaleSessionSpendingModalProps) {
  const [afterSessionRatingEnabled, setAfterSessionRatingEnabled] = useState(true);
  const [selectedStars, setSelectedStars] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const resolvedSessionId = summary?.sessionId ?? summary?.callSessionId;

  useEffect(() => {
    if (!visible || !summary) {
      return;
    }
    void fetchAppFeatureSettings()
      .then((settings) => {
        setAfterSessionRatingEnabled(settings.afterCallRatingEnabled);
      })
      .catch(() => {
        setAfterSessionRatingEnabled(true);
      });
  }, [visible, summary?.sessionKind]);

  useEffect(() => {
    if (!visible) {
      setSelectedStars(0);
      setSubmitting(false);
    }
  }, [visible, resolvedSessionId]);

  if (!summary) return null;

  const showRating =
    afterSessionRatingEnabled &&
    Boolean(resolvedSessionId && summary.callerUserId && summary.sessionKind);

  const showSplit =
    summary.sessionKind === "call" &&
    Boolean(summary.upgraded) &&
    ((summary.callerVoiceMinutes ?? 0) > 0 || (summary.callerVideoMinutes ?? 0) > 0);

  const spent = summary.callerTotalDebitedInr;

  const handleDone = async () => {
    if (
      showRating &&
      selectedStars > 0 &&
      resolvedSessionId &&
      summary.callerUserId &&
      summary.sessionKind
    ) {
      setSubmitting(true);
      try {
        await submitSessionRating(
          summary.callerUserId,
          summary.sessionKind,
          resolvedSessionId,
          selectedStars
        );
      } catch {
        // Still dismiss — rating is best-effort.
      } finally {
        setSubmitting(false);
      }
    }
    onDismiss();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="receipt" size={32} color={colors.femaleHome.logoBlue} />
          </View>

          <Text style={styles.title}>
            {summary.sessionKind === "chat" ? "Chat summary" : "Call summary"}
          </Text>
          {summary.remoteName ? (
            <Text style={styles.subtitle}>with {summary.remoteName}</Text>
          ) : null}

          <View style={styles.statsGrid}>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Type</Text>
              <Text style={styles.statValue}>
                {showSplit ? "Voice + Video" : modeLabel(summary.mode, summary.sessionKind)}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Duration</Text>
              <Text style={styles.statValue}>
                {formatDuration(summary.durationSeconds)}
              </Text>
            </View>
            <View style={styles.statCell}>
              <Text style={styles.statLabel}>Billed (ceiling)</Text>
              <Text style={styles.statValue}>
                {summary.callerChargedMinutes} min
              </Text>
            </View>
            {!showSplit && summary.rateInrPerMin != null ? (
              <View style={styles.statCell}>
                <Text style={styles.statLabel}>Rate</Text>
                <Text style={styles.statValue}>
                  ₹ {summary.rateInrPerMin}/min
                </Text>
              </View>
            ) : null}
            {summary.balanceAfterInr != null ? (
              <View style={styles.statCell}>
                <Text style={styles.statLabel}>Balance left</Text>
                <Text style={styles.statValue}>{formatInr(summary.balanceAfterInr)}</Text>
              </View>
            ) : null}
          </View>

          {showSplit ? (
            <View style={styles.splitBlock}>
              <View style={styles.splitRow}>
                <View style={styles.splitLeading}>
                  <View style={[styles.splitDot, { backgroundColor: colors.femaleHome.logoBlue }]} />
                  <Text style={styles.splitLabel}>Voice</Text>
                  <Text style={styles.splitMeta}>
                    {summary.callerVoiceMinutes ?? 0} min
                    {summary.voiceRateInrPerMin != null
                      ? ` · ₹ ${summary.voiceRateInrPerMin}/min`
                      : ""}
                  </Text>
                </View>
                <Text style={styles.splitValue}>{formatInr(summary.callerVoiceInr)}</Text>
              </View>
              <View style={styles.splitRow}>
                <View style={styles.splitLeading}>
                  <View style={[styles.splitDot, { backgroundColor: colors.primary }]} />
                  <Text style={styles.splitLabel}>Video</Text>
                  <Text style={styles.splitMeta}>
                    {summary.callerVideoMinutes ?? 0} min
                    {summary.videoRateInrPerMin != null
                      ? ` · ₹ ${summary.videoRateInrPerMin}/min`
                      : ""}
                  </Text>
                </View>
                <Text style={styles.splitValue}>{formatInr(summary.callerVideoInr)}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.spendBox}>
            <Text style={styles.spendLabel}>You spent</Text>
            <Text style={styles.spendValue}>{formatInr(spent)}</Text>
            <Text style={styles.spendHint}>
              Billed per minute — even partial minutes round up to the next minute.
            </Text>
          </View>

          {showRating ? (
            <View style={styles.ratingBlock}>
              <Text style={styles.ratingTitle}>Rate your experience</Text>
              <Text style={styles.ratingHint}>
                How was your {summary.sessionKind === "chat" ? "chat" : "call"} with{" "}
                {summary.remoteName ?? "her"}?
              </Text>
              <StarRatingRow value={selectedStars} onChange={setSelectedStars} />
            </View>
          ) : null}

          <View style={styles.actionRow}>
            {summary.onPressAddMoney ? (
              <Pressable
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  pressed && styles.pressed,
                ]}
                onPress={() => {
                  onDismiss();
                  summary.onPressAddMoney?.();
                }}
              >
                <Ionicons name="add" size={18} color={colors.femaleHome.logoBlue} />
                <Text style={styles.secondaryText}>Add money</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={({ pressed }) => [
                styles.doneBtn,
                pressed && styles.pressed,
                submitting && styles.doneBtnDisabled,
              ]}
              onPress={() => void handleDone()}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator color={colors.text.white} size="small" />
              ) : (
                <Text style={styles.doneText}>Done</Text>
              )}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(26, 26, 26, 0.45)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  card: {
    width: "100%",
    maxWidth: 360,
    borderRadius: 20,
    padding: 24,
    backgroundColor: "rgba(255, 255, 255, 0.96)",
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    ...Platform.select({
      ios: {
        shadowColor: "#3B82F6",
        shadowOpacity: 0.12,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 8 },
    }),
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "rgba(66, 129, 202, 0.12)",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 20,
    lineHeight: 28,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
  },
  subtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
    marginTop: 4,
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 14,
  },
  statCell: {
    width: "47%",
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.femaleHome.outlineMuted,
  },
  statLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
  },
  statValue: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
    marginTop: 4,
  },
  splitBlock: {
    backgroundColor: "rgba(255, 255, 255, 0.6)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.femaleHome.outlineMuted,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  splitRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  splitLeading: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  splitDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  splitLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    color: colors.femaleHome.onSurface,
    marginRight: 4,
  },
  splitMeta: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
    flex: 1,
    flexShrink: 1,
  },
  splitValue: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    color: colors.femaleHome.logoBlue,
  },
  spendBox: {
    backgroundColor: "rgba(66, 129, 202, 0.08)",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(66, 129, 202, 0.2)",
  },
  spendLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
  },
  spendValue: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 32,
    lineHeight: 40,
    color: colors.femaleHome.logoBlue,
    marginTop: 4,
  },
  spendHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 8,
    textAlign: "center",
  },
  ratingBlock: {
    backgroundColor: "rgba(245, 158, 11, 0.08)",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(245, 158, 11, 0.25)",
  },
  ratingTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.femaleHome.onSurface,
  },
  ratingHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 4,
    marginBottom: 10,
    textAlign: "center",
  },
  starsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  starBtn: {
    padding: 4,
  },
  doneBtnDisabled: {
    opacity: 0.7,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
  },
  secondaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: "rgba(66, 129, 202, 0.1)",
    borderWidth: 1,
    borderColor: "rgba(66, 129, 202, 0.4)",
  },
  secondaryText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.logoBlue,
  },
  pressed: { opacity: 0.85 },
  doneBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: "center",
  },
  doneText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.text.white,
  },
});
