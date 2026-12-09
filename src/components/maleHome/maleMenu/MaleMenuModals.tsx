import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { AppMenuShell, appMenuStyles as shellStyles } from "../../shared/AppMenuShell";
import { Pressable } from "../../HapticPressable";
import { colors } from "../../../theme/colors";
import { listMaleTransactions } from "../../../services/supabase/walletHistory.service";
import {
  formatSessionDate,
  formatSessionTime,
} from "../../../utils/sessionDisplay";

export function MaleWalletModal({
  visible,
  onClose,
  balance,
  onAddMoney,
}: {
  visible: boolean;
  onClose: () => void;
  balance: number;
  onAddMoney: () => void;
}) {
  return (
    <AppMenuShell
      visible={visible}
      title="Wallet"
      onClose={onClose}
      footer={
        <Pressable style={shellStyles.primaryButton} onPress={onAddMoney}>
          <Text style={shellStyles.primaryButtonText}>Add Money</Text>
        </Pressable>
      }
    >
      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Available balance</Text>
        <Text style={styles.balanceValue}>₹ {balance.toFixed(2)}</Text>
        <Text style={styles.balanceHint}>
          Use your wallet for voice calls, video calls, and text chat sessions.
        </Text>
      </View>
    </AppMenuShell>
  );
}

export function MaleTransactionHistoryModal({
  visible,
  onClose,
  userId,
}: {
  visible: boolean;
  onClose: () => void;
  userId: string | null;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<
    Awaited<ReturnType<typeof listMaleTransactions>>
  >([]);

  const load = useCallback(async () => {
    if (!userId) {
      setItems([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      setItems(await listMaleTransactions(userId));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load transactions");
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    if (visible) {
      void load();
    }
  }, [visible, load]);

  return (
    <AppMenuShell visible={visible} title="Transactions" onClose={onClose}>
      {loading ? (
        <View style={styles.centerState}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centerState}>
          <Text style={styles.emptyText}>{error}</Text>
        </View>
      ) : items.length === 0 ? (
        <View style={styles.centerState}>
          <Text style={styles.emptyText}>No transactions yet.</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={shellStyles.scrollBody} showsVerticalScrollIndicator={false}>
          {items.map((item) => (
            <View key={item.id} style={styles.txBlock}>
              <View style={styles.txMeta}>
                <Text style={styles.txDot}>•</Text>
                <Text style={styles.txDate}>{formatSessionDate(item.occurredAt)}</Text>
                <View style={styles.txTimeChip}>
                  <Text style={styles.txTimeChipText}>
                    {formatSessionTime(item.occurredAt)}
                  </Text>
                </View>
              </View>
              <View style={styles.txCard}>
                <View style={styles.txRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.txTitle}>{item.title}</Text>
                    <Text style={styles.txSubtitle}>{item.subtitle}</Text>
                  </View>
                  <Text
                    style={[
                      styles.txAmount,
                      item.direction === "credit" ? styles.txAmountCredit : null,
                    ]}
                  >
                    {item.direction === "credit"
                      ? `+ ₹ ${item.amountInr.toFixed(2)}`
                      : `− ₹ ${item.amountInr.toFixed(2)}`}
                  </Text>
                </View>
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </AppMenuShell>
  );
}

const styles = StyleSheet.create({
  balanceCard: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    padding: 20,
    gap: 8,
  },
  balanceLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: colors.femaleHome.onSurfaceVariant,
  },
  balanceValue: {
    fontFamily: "Poppins_500Medium",
    fontSize: 28,
    lineHeight: 34,
    color: colors.femaleHome.logoBlue,
  },
  balanceHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 4,
  },
  centerState: {
    paddingVertical: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
    paddingHorizontal: 24,
  },
  txBlock: { gap: 8 },
  txMeta: { flexDirection: "row", alignItems: "center", gap: 8 },
  txDot: { color: colors.femaleHome.onSurfaceVariant, fontSize: 12 },
  txDate: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
    flex: 1,
  },
  txTimeChip: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  txTimeChipText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurface,
  },
  txCard: {
    backgroundColor: colors.background.white,
    borderRadius: 8,
    padding: 14,
  },
  txRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  txTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
  },
  txSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 2,
  },
  txAmount: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: "#DE2828",
  },
  txAmountCredit: { color: "#03A76B" },
});
