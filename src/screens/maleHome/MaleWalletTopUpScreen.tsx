import React, { useCallback, useEffect, useMemo, useState } from "react";
import { View, Text, StyleSheet, ActivityIndicator, Alert, ScrollView, useWindowDimensions, Platform, Linking } from 'react-native';
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import GradientBackground from "../../components/GradientBackground";
import { colors } from "../../theme/colors";
import type { AuthStackParamList } from "../../navigation/types";
import { useAuthStore } from "../../store/authStore";
import { useWalletBalance } from "../../hooks/useWalletBalance";
import {
  listTopupPackages,
  type WalletTopupPackage,
} from "../../services/supabase/billing.service";
import { Pressable } from "../../components/HapticPressable";
import {
  createRazorpayTopupPayment,
  checkRazorpayTopupStatus,
} from "../../services/razorpayTopup.service";

type Nav = NativeStackNavigationProp<AuthStackParamList, "MaleWalletTopUp">;

const GRID_GAP = 12;
const H_PADDING = 20;
const GRID_COLUMNS = 2;
const TARGET_CARDS = 6;

const TOPUP_CARD_GRADIENT = [
  "rgba(255, 238, 246, 0.92)",
  "rgba(230, 242, 255, 0.92)",
] as const;

function TopUpPackageCard({
  pkg,
  cardSize,
  busy,
  disabled,
  onPress,
}: {
  pkg: WalletTopupPackage;
  cardSize: number;
  busy: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  const total = pkg.amountInr + pkg.bonusInr;
  const hasBonus = pkg.bonusInr > 0;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.packageCardOuter,
        { width: cardSize, height: cardSize },
        pressed && !disabled && styles.packageCardPressed,
        disabled && styles.packageCardDisabled,
      ]}
      onPress={onPress}
      disabled={disabled}
    >
      <LinearGradient
        colors={[...TOPUP_CARD_GRADIENT]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.packageCardGradient}
      >
        {hasBonus ? (
          <View style={styles.bonusBadge}>
            <Text style={styles.bonusBadgeText}>+₹{pkg.bonusInr.toFixed(0)}</Text>
          </View>
        ) : null}

        <Text style={styles.packageTitle} numberOfLines={1}>
          {pkg.title}
        </Text>

        <View style={styles.packageAmountBlock}>
          <Text style={styles.packageTotal}>₹{total.toFixed(0)}</Text>
          <Text style={styles.packagePay}>Pay ₹{pkg.amountInr.toFixed(0)}</Text>
        </View>

        {busy ? (
          <ActivityIndicator color={colors.primary} style={styles.packageSpinner} />
        ) : (
          <View style={styles.packageAddRow}>
            <Ionicons name="add-circle" size={22} color={colors.primary} />
            <Text style={styles.packageAddText}>Add</Text>
          </View>
        )}
      </LinearGradient>
    </Pressable>
  );
}

export default function MaleWalletTopUpScreen() {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const userId = useAuthStore((s) => s.session?.userId);
  const accessToken = useAuthStore((s) => s.session?.accessToken ?? null);
  const { balanceInr, refresh } = useWalletBalance(userId);
  const [packages, setPackages] = useState<WalletTopupPackage[]>([]);
  const [loading, setLoading] = useState(true);
  const [purchasingId, setPurchasingId] = useState<string | null>(null);

  const cardSize = useMemo(() => {
    const inner = screenWidth - H_PADDING * 2 - GRID_GAP * (GRID_COLUMNS - 1);
    return Math.floor(inner / GRID_COLUMNS);
  }, [screenWidth]);

  const loadPackages = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listTopupPackages();
      setPackages(list.slice(0, TARGET_CARDS));
    } catch (e) {
      Alert.alert(
        "Could not load packages",
        e instanceof Error ? e.message : "Try again later."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPackages();
  }, [loadPackages]);

  const handlePurchase = async (pkg: WalletTopupPackage) => {
    if (!userId) {
      Alert.alert("Sign in required", "Please verify your phone number first.");
      return;
    }
    if (!accessToken) {
      Alert.alert("Session expired", "Please sign in again to continue.");
      return;
    }
    if (purchasingId) return;
    setPurchasingId(pkg.id);
    try {
      const create = await createRazorpayTopupPayment(accessToken, pkg.id);
      if (!create.ok || !create.checkoutUrl || !create.merchantOrderId) {
        Alert.alert(
          "Top-up failed",
          create.message ?? "Could not initiate payment."
        );
        return;
      }

      const canOpen = await Linking.canOpenURL(create.checkoutUrl);
      if (!canOpen) {
        Alert.alert("Top-up failed", "Could not open Razorpay checkout URL.");
        return;
      }

      await Linking.openURL(create.checkoutUrl);

      // Poll Razorpay payment-link status after checkout opens / user returns.
      let statusMessage = "Payment verification is pending. If debited, reopen this screen.";
      let credited = false;
      for (let i = 0; i < 12; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 2500));
        const status = await checkRazorpayTopupStatus(accessToken, create.merchantOrderId);
        if (!status.ok) {
          statusMessage = status.message ?? statusMessage;
          continue;
        }
        if (status.credited || status.alreadyCredited) {
          credited = true;
          await refresh();
          Alert.alert(
            "Added to wallet",
            `₹ ${(pkg.amountInr + pkg.bonusInr).toFixed(2)} credited successfully.`
          );
          break;
        }
        if (
          status.state === "EXPIRED" ||
          status.state === "CANCELLED" ||
          status.state === "FAILED"
        ) {
          statusMessage = `Payment ${status.state.toLowerCase()}.`;
          break;
        }
      }

      if (!credited) {
        Alert.alert("Verification pending", statusMessage);
      }
    } catch (e) {
      Alert.alert(
        "Top-up failed",
        e instanceof Error ? e.message : "Could not add funds."
      );
    } finally {
      setPurchasingId(null);
    }
  };

  return (
    <GradientBackground>
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) + 8 }]}>
        <Pressable onPress={() => navigation.goBack()} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={colors.femaleHome.onSurface} />
        </Pressable>
        <Text style={styles.title}>Add Money</Text>
        <View style={styles.backBtn} />
      </View>

      <View style={styles.balanceCardWrap}>
        <LinearGradient
          colors={[colors.primary, colors.primaryDark]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.balanceCard}
        >
          <View style={styles.balanceDecorOuter} pointerEvents="none" />
          <View style={styles.balanceDecorInner} pointerEvents="none" />

          <View style={styles.balanceHeaderRow}>
            <View style={styles.balanceIconBubble}>
              <Ionicons name="wallet" size={20} color={colors.text.white} />
            </View>
            <View style={styles.balanceHeaderText}>
              <Text style={styles.balanceLabel}>Available balance</Text>
              <Text style={styles.balanceSubLabel}>InCloser Wallet</Text>
            </View>
          </View>

          <View style={styles.balanceValueRow}>
            <Text style={styles.balanceCurrency}>₹</Text>
            <Text style={styles.balanceValue}>{balanceInr.toFixed(2)}</Text>
          </View>

          <View style={styles.balanceFooterRow}>
            <View style={styles.balanceBadge}>
              <View style={styles.balanceBadgeDot} />
              <Text style={styles.balanceBadgeText}>Test mode</Text>
            </View>
            <Text style={styles.balanceHint}>Choose a pack below</Text>
          </View>
        </LinearGradient>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.button.primary}
          style={styles.loader}
        />
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: Math.max(insets.bottom, 24) + 16 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text style={styles.sectionTitle}>Select amount</Text>
          <View style={styles.grid}>
            {packages.map((pkg) => (
              <TopUpPackageCard
                key={pkg.id}
                pkg={pkg}
                cardSize={cardSize}
                busy={purchasingId === pkg.id}
                disabled={Boolean(purchasingId)}
                onPress={() => void handlePurchase(pkg)}
              />
            ))}
          </View>
          {packages.length < TARGET_CARDS ? (
            <Text style={styles.fewerHint}>
              Run the latest `billing.sql` in Supabase to load all {TARGET_CARDS}{" "}
              top-up packs.
            </Text>
          ) : null}
        </ScrollView>
      )}
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: H_PADDING,
    paddingBottom: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    color: colors.femaleHome.onSurface,
  },
  balanceCardWrap: {
    marginHorizontal: H_PADDING,
    marginBottom: 20,
    borderRadius: 20,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOpacity: 0.25,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 10 },
      },
      android: { elevation: 8 },
    }),
  },
  balanceCard: {
    borderRadius: 20,
    paddingVertical: 20,
    paddingHorizontal: 20,
    overflow: "hidden",
    minHeight: 150,
  },
  balanceDecorOuter: {
    position: "absolute",
    top: -50,
    right: -50,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
  },
  balanceDecorInner: {
    position: "absolute",
    bottom: -40,
    left: -30,
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
  },
  balanceHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  balanceIconBubble: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  balanceHeaderText: {
    flex: 1,
  },
  balanceLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.3,
    color: "rgba(255, 255, 255, 0.85)",
  },
  balanceSubLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 14,
    color: "rgba(255, 255, 255, 0.65)",
    marginTop: 1,
  },
  balanceValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 12,
  },
  balanceCurrency: {
    fontFamily: "Poppins_500Medium",
    fontSize: 22,
    lineHeight: 28,
    color: colors.text.white,
    marginRight: 6,
  },
  balanceValue: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 36,
    lineHeight: 44,
    color: colors.text.white,
  },
  balanceFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
  },
  balanceBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  balanceBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FDE68A",
  },
  balanceBadgeText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    color: colors.text.white,
  },
  balanceHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: "rgba(255, 255, 255, 0.85)",
  },
  loader: { marginTop: 40 },
  scroll: {
    paddingHorizontal: H_PADDING,
  },
  sectionTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
    marginBottom: 12,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: GRID_GAP,
  },
  packageCardOuter: {
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(231, 236, 255, 0.95)",
    ...Platform.select({
      ios: {
        shadowColor: "#E04789",
        shadowOpacity: 0.08,
        shadowRadius: 12,
        shadowOffset: { width: 0, height: 4 },
      },
      android: { elevation: 3 },
    }),
  },
  packageCardGradient: {
    flex: 1,
    padding: 12,
    justifyContent: "space-between",
  },
  packageCardPressed: {
    borderColor: colors.primary,
    opacity: 0.95,
  },
  packageCardDisabled: {
    opacity: 0.65,
  },
  bonusBadge: {
    position: "absolute",
    top: 8,
    right: 8,
    backgroundColor: colors.primary,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  bonusBadgeText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 10,
    color: colors.text.white,
  },
  packageTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 4,
  },
  packageAmountBlock: {
    flex: 1,
    justifyContent: "center",
  },
  packageTotal: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 26,
    lineHeight: 32,
    color: colors.femaleHome.onSurface,
  },
  packagePay: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 2,
  },
  packageSpinner: {
    alignSelf: "center",
  },
  packageAddRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  packageAddText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: colors.primary,
  },
  fewerHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 16,
    textAlign: "center",
  },
});
