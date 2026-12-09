import React, { useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  Platform,
  useWindowDimensions,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";

const WALLET_ILLUSTRATION = require("../../../assets/images/wallet-img.png");

export type WalletTopBannerProps = {
  balanceInr: number;
  onWithdraw?: () => void;
};

function formatBalance(amount: number) {
  return `₹ ${amount.toFixed(2)}`;
}

export function WalletTopBanner({ balanceInr, onWithdraw }: WalletTopBannerProps) {
  const { width: screenWidth } = useWindowDimensions();

  const artWidth = useMemo(() => {
    const base = Math.round(screenWidth * 0.38 * 2);
    return Math.min(340, Math.max(300, base));
  }, [screenWidth]);

  const artHeight = Math.round(artWidth * 1.05);

  return (
    <View style={styles.shell}>
      <LinearGradient
        colors={["#F92E8E", "#FF5FAE", "#FF8AC8"]}
        start={{ x: 0, y: 0.5 }}
        end={{ x: 1, y: 0.5 }}
        style={styles.card}
      >
        <View style={styles.contentRow}>
          <View style={styles.leftCol}>
            <Text style={styles.balanceLabel}>Available Balance</Text>
            <Text style={styles.balanceAmount} numberOfLines={1} adjustsFontSizeToFit>
              {formatBalance(balanceInr)}
            </Text>

            <View style={styles.statusPill}>
              <Ionicons name="checkmark-circle" size={14} color="#14AE5C" />
              <Text style={styles.statusText}>Ready for withdrawal</Text>
            </View>

            <Pressable style={styles.withdrawBtn} onPress={onWithdraw}>
              <Ionicons name="arrow-up-circle-outline" size={18} color="#F92E8E" />
              <Text style={styles.withdrawText}>Withdraw Now</Text>
              <Ionicons name="chevron-forward" size={16} color="#F92E8E" />
            </Pressable>
          </View>
        </View>

        <View
          style={[
            styles.artCol,
            { width: artWidth, height: artHeight, marginTop: -artHeight / 2 },
          ]}
          pointerEvents="none"
        >
          <Image
            source={WALLET_ILLUSTRATION}
            style={{ width: artWidth, height: artHeight }}
            resizeMode="contain"
          />
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    width: "100%",
    ...Platform.select({
      ios: {
        shadowColor: "#F92E8E",
        shadowOpacity: 0.22,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: 8 },
      },
      android: {
        elevation: 6,
      },
      default: {},
    }),
  },
  card: {
    width: "100%",
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingVertical: 20,
    overflow: "visible",
    minHeight: 168,
    position: "relative",
  },
  contentRow: {
    zIndex: 1,
    maxWidth: "58%",
  },
  leftCol: {
    gap: 8,
    minWidth: 0,
  },
  balanceLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "rgba(255, 255, 255, 0.92)",
  },
  balanceAmount: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 32,
    lineHeight: 38,
    color: colors.text.white,
    letterSpacing: 0.2,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
  },
  statusText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 11,
    lineHeight: 14,
    color: colors.text.white,
  },
  withdrawBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginTop: 2,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 22,
    backgroundColor: colors.background.white,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.1,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 4 },
      },
      android: {
        elevation: 3,
      },
      default: {},
    }),
  },
  withdrawText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
    color: "#F92E8E",
  },
  artCol: {
    position: "absolute",
    right: -28,
    top: "50%",
    alignItems: "center",
    justifyContent: "center",
  },
});
