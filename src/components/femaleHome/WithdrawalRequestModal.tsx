import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TextInput,
  ActivityIndicator,
  ScrollView,
  Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import GradientBackground from "../GradientBackground";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";
import {
  listModelWithdrawals,
  previewModelWithdrawal,
  requestModelWithdrawal,
  type ModelWithdrawalRow,
  type WithdrawalPreview,
} from "../../services/supabase/withdrawals.service";

type Props = {
  visible: boolean;
  onClose: () => void;
  userId: string | null;
  balanceInr: number;
  onNeedUpi: () => void;
  onSuccess?: () => void;
};

function formatInr(n: number) {
  return `₹${n.toFixed(2)}`;
}

export function WithdrawalRequestModal({
  visible,
  onClose,
  userId,
  balanceInr,
  onNeedUpi,
  onSuccess,
}: Props) {
  const insets = useSafeAreaInsets();
  const [amountText, setAmountText] = useState("");
  const [preview, setPreview] = useState<WithdrawalPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<ModelWithdrawalRow[]>([]);

  const amount = Number(amountText.replace(/,/g, ""));
  const amountValid = Number.isFinite(amount) && amount > 0;

  useEffect(() => {
    if (!visible) {
      setAmountText("");
      setPreview(null);
      setError(null);
      setSubmitting(false);
      return;
    }
    if (!userId) return;
    let cancelled = false;
    (async () => {
      try {
        const rows = await listModelWithdrawals(userId);
        if (!cancelled) setHistory(rows.slice(0, 8));
      } catch {
        if (!cancelled) setHistory([]);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, userId]);

  useEffect(() => {
    if (!visible || !userId || !amountValid) {
      setPreview(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(() => {
      (async () => {
        try {
          setPreviewLoading(true);
          setError(null);
          const next = await previewModelWithdrawal(userId, amount);
          if (!cancelled) setPreview(next);
        } catch (e) {
          if (!cancelled) {
            setPreview(null);
            setError(e instanceof Error ? e.message : "Failed to preview.");
          }
        } finally {
          if (!cancelled) setPreviewLoading(false);
        }
      })();
    }, 350);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, userId, amount, amountValid]);

  const minAmount = preview?.minAmountInr ?? 500;
  const canSubmit =
    Boolean(userId) &&
    amountValid &&
    amount >= minAmount &&
    amount <= balanceInr &&
    preview?.ok === true &&
    preview.hasUpi &&
    !submitting;

  const handleSubmit = async () => {
    if (!userId || !canSubmit) return;
    if (preview && !preview.hasUpi) {
      onNeedUpi();
      return;
    }
    try {
      setSubmitting(true);
      setError(null);
      const result = await requestModelWithdrawal(userId, amount);
      if (!result.ok) {
        setError(result.message || "Withdrawal failed.");
        return;
      }
      Alert.alert(
        "Withdrawal requested",
        `You will receive about ${formatInr(result.netToModelInr ?? 0)} after deductions.`,
        [
          {
            text: "OK",
            onPress: () => {
              onSuccess?.();
              onClose();
            },
          },
        ]
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Withdrawal failed.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <GradientBackground
        style={styles.root}
        gradientColors={[
          colors.gradient.femaleDashboard.start,
          colors.gradient.femaleDashboard.end,
        ]}
      >
        <View style={[styles.screen, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.header}>
            <Pressable onPress={onClose} style={styles.iconBtn}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <Text style={styles.title}>Withdraw</Text>
            <View style={styles.iconBtn} />
          </View>

          <ScrollView
            contentContainerStyle={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.balanceLabel}>Available balance</Text>
            <Text style={styles.balanceValue}>{formatInr(balanceInr)}</Text>

            <Text style={styles.fieldLabel}>Amount (₹)</Text>
            <TextInput
              value={amountText}
              onChangeText={(t) => setAmountText(t.replace(/[^0-9.]/g, ""))}
              placeholder={`Min ${minAmount}`}
              placeholderTextColor={colors.femaleHome.onSurfaceVariant}
              keyboardType="decimal-pad"
              style={styles.input}
            />

            {previewLoading ? (
              <ActivityIndicator style={{ marginTop: 12 }} color={colors.primary} />
            ) : null}

            {preview?.ok ? (
              <View style={styles.breakdown}>
                <Row label="Requested" value={formatInr(preview.amountInr)} />
                {preview.agencyCommissionInr > 0 ? (
                  <Row
                    label={`Agency (${preview.agencyCommissionPercent}%)`}
                    value={`− ${formatInr(preview.agencyCommissionInr)}`}
                  />
                ) : null}
                <Row
                  label={`Platform (${preview.platformChargePercent}%)`}
                  value={`− ${formatInr(preview.platformChargeInr)}`}
                />
                {preview.tdsInr > 0 ? (
                  <Row
                    label={`TDS (${preview.tdsPercent}%)`}
                    value={`− ${formatInr(preview.tdsInr)}`}
                  />
                ) : (
                  <Text style={styles.tdsNote}>
                    TDS {preview.tdsPercent}% applies after ₹
                    {Math.round(preview.tdsThresholdInr).toLocaleString("en-IN")} paid this FY
                  </Text>
                )}
                <View style={styles.divider} />
                <Row label="You receive" value={formatInr(preview.netToModelInr)} bold />
              </View>
            ) : null}

            {preview && !preview.hasUpi ? (
              <Pressable style={styles.upiBanner} onPress={onNeedUpi}>
                <Ionicons name="warning-outline" size={18} color="#B45309" />
                <Text style={styles.upiBannerText}>Add UPI details to withdraw</Text>
                <Ionicons name="chevron-forward" size={16} color="#B45309" />
              </Pressable>
            ) : null}

            {error || (preview && !preview.ok && preview.message) ? (
              <Text style={styles.errorText}>{error || preview?.message}</Text>
            ) : null}

            {history.length > 0 ? (
              <View style={styles.historyBlock}>
                <Text style={styles.historyTitle}>Recent requests</Text>
                {history.map((row) => (
                  <View key={row.id} style={styles.historyRow}>
                    <View>
                      <Text style={styles.historyAmount}>{formatInr(row.amountInr)}</Text>
                      <Text style={styles.historyMeta}>
                        Net {formatInr(row.netToModelInr)} · {row.status}
                      </Text>
                    </View>
                    <Text style={styles.historyDate}>
                      {row.requestedAt
                        ? new Date(row.requestedAt).toLocaleDateString("en-IN", {
                            day: "2-digit",
                            month: "short",
                          })
                        : ""}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
          </ScrollView>

          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16) }]}>
            <Pressable
              onPress={handleSubmit}
              disabled={!canSubmit}
              style={[styles.submitBtn, !canSubmit && styles.submitDisabled]}
            >
              <Text style={styles.submitText}>
                {submitting ? "Submitting..." : "Request withdrawal"}
              </Text>
            </Pressable>
          </View>
        </View>
      </GradientBackground>
    </Modal>
  );
}

function Row({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <View style={styles.row}>
      <Text style={[styles.rowLabel, bold && styles.rowBold]}>{label}</Text>
      <Text style={[styles.rowValue, bold && styles.rowBold]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  screen: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  iconBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    color: colors.femaleHome.onSurface,
  },
  body: { paddingHorizontal: 20, paddingBottom: 24 },
  balanceLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
  },
  balanceValue: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 28,
    color: colors.femaleHome.onSurface,
    marginBottom: 20,
  },
  fieldLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    color: colors.femaleHome.onSurface,
    marginBottom: 8,
  },
  input: {
    backgroundColor: colors.background.white,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    color: colors.femaleHome.onSurface,
  },
  breakdown: {
    marginTop: 16,
    backgroundColor: "rgba(255,255,255,0.72)",
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  row: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  rowLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
  },
  rowValue: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    color: colors.femaleHome.onSurface,
  },
  rowBold: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.femaleHome.onSurface,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: "rgba(0,0,0,0.12)",
    marginVertical: 4,
  },
  tdsNote: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
  },
  upiBanner: {
    marginTop: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FEF3C7",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  upiBannerText: {
    flex: 1,
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    color: "#92400E",
  },
  errorText: {
    marginTop: 12,
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: "#DC2626",
  },
  historyBlock: { marginTop: 28 },
  historyTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.femaleHome.onSurface,
    marginBottom: 10,
  },
  historyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(0,0,0,0.08)",
  },
  historyAmount: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
  },
  historyMeta: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 2,
  },
  historyDate: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
  },
  footer: { paddingHorizontal: 20, paddingTop: 8 },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: "center",
  },
  submitDisabled: { opacity: 0.45 },
  submitText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.text.white,
  },
});
