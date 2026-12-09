import React from "react";
import { View, Text, StyleSheet, Modal, Platform } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from '../HapticPressable';

export type ModelEarningsSummary = {
  sessionKind: "call" | "chat";
  remoteName?: string;
  mode?: string;
  /** True when the call was upgraded from voice to video. */
  upgraded?: boolean;
  durationSeconds: number;
  /** Floor-based billable minutes (total). */
  modelMinutes: number;
  /** Total credited (₹). */
  modelEarningInr: number;
  /** Per-mode minutes (if upgraded call). */
  modelVoiceMinutes?: number;
  modelVideoMinutes?: number;
  /** Per-mode earnings (if upgraded call). */
  modelVoiceInr?: number;
  modelVideoInr?: number;
  rateInrPerMin?: number;
  voiceRateInrPerMin?: number;
  videoRateInrPerMin?: number;
  sharePercent?: number;
};

type ModelSessionEarningsModalProps = {
  visible: boolean;
  summary: ModelEarningsSummary | null;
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

export function ModelSessionEarningsModal({
  visible,
  summary,
  onDismiss,
}: ModelSessionEarningsModalProps) {
  if (!summary) return null;

  const earned = summary.modelEarningInr;
  const hasEarnings = earned > 0;
  const showSplit =
    summary.sessionKind === "call" &&
    Boolean(summary.upgraded) &&
    ((summary.modelVoiceMinutes ?? 0) > 0 || (summary.modelVideoMinutes ?? 0) > 0);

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
            <Ionicons
              name={hasEarnings ? "wallet" : "checkmark-circle"}
              size={36}
              color={hasEarnings ? colors.primary : colors.femaleHome.specialGreen}
            />
          </View>

          <Text style={styles.title}>Session ended</Text>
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
              <Text style={styles.statLabel}>Billable</Text>
              <Text style={styles.statValue}>
                {summary.modelMinutes} min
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
            {showSplit ? (
              <View style={styles.statCell}>
                <Text style={styles.statLabel}>Share</Text>
                <Text style={styles.statValue}>
                  {summary.sharePercent ?? 85}%
                </Text>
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
                    {summary.modelVoiceMinutes ?? 0} min
                    {summary.voiceRateInrPerMin != null
                      ? ` · ₹ ${summary.voiceRateInrPerMin}/min`
                      : ""}
                  </Text>
                </View>
                <Text style={styles.splitValue}>{formatInr(summary.modelVoiceInr)}</Text>
              </View>
              <View style={styles.splitRow}>
                <View style={styles.splitLeading}>
                  <View style={[styles.splitDot, { backgroundColor: colors.primary }]} />
                  <Text style={styles.splitLabel}>Video</Text>
                  <Text style={styles.splitMeta}>
                    {summary.modelVideoMinutes ?? 0} min
                    {summary.videoRateInrPerMin != null
                      ? ` · ₹ ${summary.videoRateInrPerMin}/min`
                      : ""}
                  </Text>
                </View>
                <Text style={styles.splitValue}>{formatInr(summary.modelVideoInr)}</Text>
              </View>
            </View>
          ) : null}

          <View style={styles.earningsBox}>
            <Text style={styles.earningsLabel}>
              {showSplit ? "Total earnings" : "Your earnings"}
            </Text>
            <Text style={styles.earningsValue}>{formatInr(earned)}</Text>
            {!showSplit && summary.sharePercent != null ? (
              <Text style={styles.earningsHint}>
                {summary.sharePercent}% share credited to your wallet
              </Text>
            ) : null}
          </View>

          {!hasEarnings ? (
            <Text style={styles.emptyHint}>
              No billable minutes this session. Stay online to receive more calls.
            </Text>
          ) : null}

          <Pressable
            style={({ pressed }) => [styles.doneBtn, pressed && styles.donePressed]}
            onPress={onDismiss}
          >
            <Text style={styles.doneText}>Done</Text>
          </Pressable>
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
        shadowColor: "#E04789",
        shadowOpacity: 0.12,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 8 },
      },
      android: { elevation: 8 },
    }),
  },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(255, 79, 163, 0.12)",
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
    color: colors.primary,
  },
  earningsBox: {
    backgroundColor: "rgba(255, 79, 163, 0.08)",
    borderRadius: 14,
    padding: 16,
    alignItems: "center",
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255, 79, 163, 0.2)",
  },
  earningsLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
  },
  earningsValue: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 32,
    lineHeight: 40,
    color: colors.primary,
    marginTop: 4,
  },
  earningsHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 6,
    textAlign: "center",
  },
  emptyHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
    marginBottom: 12,
  },
  doneBtn: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  donePressed: { opacity: 0.9 },
  doneText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    color: colors.text.white,
  },
});
