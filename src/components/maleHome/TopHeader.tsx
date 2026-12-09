import React from "react";
import { View, Text, StyleSheet, Image, ImageSourcePropType } from 'react-native';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from '../HapticPressable';

const WALLET_BLUE = "#3B82F6";

interface TopHeaderProps {
  balance: number;
  avatarSource: ImageSourcePropType;
  onPressMenu: () => void;
  onPressAddMoney: () => void;
  onPressAvatar: () => void;
}

export default function TopHeader({
  balance,
  avatarSource,
  onPressMenu,
  onPressAddMoney,
  onPressAvatar,
}: TopHeaderProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top, 12) }]}>
      <View style={styles.headerLeft}>
        <Pressable
          onPress={onPressMenu}
          style={styles.iconHit}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Open menu"
        >
          <Ionicons name="menu" size={24} color={colors.femaleHome.onSurface} />
        </Pressable>
        <View style={styles.logoRow}>
          <Text style={styles.logoIn}>In</Text>
          <Text style={styles.logoCloser}>closer</Text>
        </View>
      </View>

      <View style={styles.headerRight}>
        <Pressable
          onPress={onPressAddMoney}
          style={styles.walletChip}
          accessibilityRole="button"
          accessibilityLabel="Add money to wallet"
        >
          <Text style={styles.walletText}>₹ {balance.toFixed(2)}</Text>
          <View style={styles.addButton}>
            <Text style={styles.addIcon}>+</Text>
          </View>
        </Pressable>
        <Pressable
          onPress={onPressAvatar}
          accessibilityRole="button"
          accessibilityLabel="Profile"
        >
          <Image source={avatarSource} style={styles.avatar} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 8,
    minHeight: 56,
    marginBottom: 8,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
    minWidth: 0,
  },
  iconHit: {
    padding: 4,
    marginLeft: -4,
  },
  logoRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  logoIn: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: colors.femaleHome.logoBlue,
  },
  logoCloser: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: colors.femaleHome.logoPink,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  walletChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: WALLET_BLUE,
    borderRadius: 20,
    paddingVertical: 6,
    paddingLeft: 12,
    paddingRight: 4,
    gap: 6,
  },
  walletText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: colors.text.white,
  },
  addButton: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.text.white,
    justifyContent: "center",
    alignItems: "center",
  },
  addIcon: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    lineHeight: 17,
    color: WALLET_BLUE,
  },
  avatar: {
    width: 35,
    height: 35,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.femaleHome.outline,
  },
});
