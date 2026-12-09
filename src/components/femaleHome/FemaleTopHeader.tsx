import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  type ImageSourcePropType,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";

type FemaleTopHeaderProps = {
  avatarSource: ImageSourcePropType;
  balance: number;
  onMenuPress: () => void;
  onPressWallet: () => void;
  onPressAvatar?: () => void;
  showVerified?: boolean;
  variant?: "light" | "dark";
};

export function FemaleTopHeader({
  avatarSource,
  balance,
  onMenuPress,
  onPressWallet,
  onPressAvatar,
  showVerified = false,
  variant = "light",
}: FemaleTopHeaderProps) {
  const isDark = variant === "dark";
  const ink = isDark ? colors.text.white : colors.femaleHome.onSurface;
  const logoBlue = isDark ? "#93C5FD" : colors.femaleHome.logoBlue;
  const logoPink = isDark ? "#F9A8D4" : colors.femaleHome.logoPink;

  return (
    <View style={styles.header}>
      <View style={styles.headerLeft}>
        <Pressable
          onPress={onMenuPress}
          style={styles.iconHit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Open menu"
        >
          <Ionicons name="menu" size={24} color={ink} />
        </Pressable>
        <View style={styles.logoRow}>
          <Text style={[styles.logoIn, { color: logoBlue }]}>In</Text>
          <Text style={[styles.logoCloser, { color: logoPink }]}>closer</Text>
        </View>
      </View>

      <View style={styles.headerRight}>
        <Pressable
          onPress={onPressWallet}
          style={[
            styles.walletChip,
            isDark && styles.walletChipDark,
          ]}
          accessibilityRole="button"
          accessibilityLabel="Open wallet"
        >
          <Text style={[styles.walletText, isDark && styles.walletTextDark]}>
            ₹ {balance.toFixed(2)}
          </Text>
          <View style={[styles.walletIconBtn, isDark && styles.walletIconBtnDark]}>
            <Ionicons name="wallet-outline" size={16} color={colors.primary} />
          </View>
        </Pressable>
        <Pressable
          onPress={onPressAvatar}
          disabled={!onPressAvatar}
          accessibilityRole="button"
          accessibilityLabel="Profile"
        >
          <View style={styles.avatarWrap}>
            <Image
              source={avatarSource}
              style={[styles.avatar, isDark && styles.avatarDark]}
              resizeMode="cover"
            />
            {showVerified ? (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={colors.femaleHome.specialGreen} />
              </View>
            ) : null}
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 56,
    marginBottom: 8,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 10 },
  iconHit: { padding: 4, marginLeft: -4 },
  logoRow: { flexDirection: "row", alignItems: "baseline" },
  logoIn: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
  },
  logoCloser: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
  },
  walletChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255, 79, 163, 0.14)",
    borderRadius: 20,
    paddingLeft: 10,
    paddingRight: 4,
    paddingVertical: 4,
    gap: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 79, 163, 0.35)",
  },
  walletChipDark: {
    backgroundColor: "rgba(255, 79, 163, 0.22)",
    borderColor: "rgba(255, 79, 163, 0.45)",
  },
  walletText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    color: colors.primary,
  },
  walletTextDark: {
    color: "#FFD6E8",
  },
  walletIconBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.background.white,
    alignItems: "center",
    justifyContent: "center",
  },
  walletIconBtnDark: {
    backgroundColor: "rgba(255, 255, 255, 0.92)",
  },
  avatarWrap: {
    position: "relative",
  },
  avatar: {
    width: 35,
    height: 35,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.femaleHome.outline,
  },
  avatarDark: {
    borderColor: "rgba(255, 255, 255, 0.45)",
  },
  verifiedBadge: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.background.white,
    alignItems: "center",
    justifyContent: "center",
  },
});
