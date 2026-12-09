import React, { useEffect, useRef } from "react";
import { View, Text, StyleSheet, Modal, ScrollView, Image, Animated, Easing, Dimensions, Platform } from 'react-native';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { Feather } from "@expo/vector-icons";
import GradientBackground from "../GradientBackground";
import { colors } from "../../theme/colors";
import {
  MALE_SIDE_MENU_ITEMS,
  type MaleMenuIcon,
  type MaleMenuItemKey,
} from "../../constants/maleSideMenu";
import { Pressable } from "../HapticPressable";

function MenuRowIcon({ icon, destructive }: { icon: MaleMenuIcon; destructive?: boolean }) {
  const color = destructive ? "#DE2828" : colors.femaleHome.onSurface;
  const size = 18;
  if (icon.set === "ionicons") {
    return <Ionicons name={icon.name} size={size} color={color} />;
  }
  return <Feather name={icon.name} size={size} color={color} />;
}

type MaleSideMenuProps = {
  visible: boolean;
  onClose: () => void;
  nickname: string;
  avatarSource: number;
  walletBalance: number;
  onItemPress: (key: MaleMenuItemKey) => void;
  onProfilePress: () => void;
  onPressAddMoney: () => void;
};

export default function MaleSideMenu({
  visible,
  onClose,
  nickname,
  avatarSource,
  walletBalance,
  onItemPress,
  onProfilePress,
  onPressAddMoney,
}: MaleSideMenuProps) {
  const insets = useSafeAreaInsets();
  const screenWidth = Dimensions.get("window").width;
  const translateX = useRef(new Animated.Value(-screenWidth)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    translateX.setValue(-screenWidth);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, screenWidth, translateX, visible]);

  const closeWithAnimation = (then?: () => void) => {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: -screenWidth,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        onClose();
        then?.();
      }
    });
  };

  const handleMenuItemPress = (key: MaleMenuItemKey) => {
    closeWithAnimation(() => setTimeout(() => onItemPress(key), 180));
  };

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={() => closeWithAnimation()}>
      <Animated.View style={[styles.menuBackdrop, { opacity: backdropOpacity }]}>
        <Pressable style={styles.menuBackdropPressable} onPress={() => closeWithAnimation()} />
      </Animated.View>
      <Animated.View
        style={[
          styles.menuPanel,
          {
            width: screenWidth,
            transform: [{ translateX }],
            paddingTop: Math.max(insets.top, 12),
          },
        ]}
      >
        <GradientBackground
          style={styles.root}
          gradientColors={[
            colors.gradient.femaleDashboard.start,
            colors.gradient.femaleDashboard.end,
          ]}
        >
          <View style={styles.menuScreen}>
            <View style={styles.menuTopBar}>
              <Pressable onPress={() => closeWithAnimation()} style={styles.menuIcon}>
                <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
              </Pressable>
              <Pressable
                style={styles.walletChip}
                onPress={() => closeWithAnimation(() => setTimeout(onPressAddMoney, 180))}
              >
                <Text style={styles.walletText}>₹ {walletBalance.toFixed(2)}</Text>
                <View style={styles.addButton}>
                  <Text style={styles.addIcon}>+</Text>
                </View>
              </Pressable>
            </View>

            <ScrollView
              contentContainerStyle={styles.menuScroll}
              showsVerticalScrollIndicator={false}
            >
              <Pressable
                style={styles.profileRow}
                onPress={() => closeWithAnimation(() => setTimeout(onProfilePress, 180))}
              >
                <Image source={avatarSource} style={styles.profileAvatar} />
                <View style={styles.profileTextWrap}>
                  <View style={styles.profileNameRow}>
                    <Text style={styles.profileName}>{nickname || "Guest"}</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={20}
                      color={colors.femaleHome.onSurface}
                    />
                  </View>
                  <Text style={styles.memberSince}>Member since 04 October, 2025</Text>
                </View>
              </Pressable>

              {MALE_SIDE_MENU_ITEMS.map((item) => (
                <Pressable
                  key={item.key}
                  style={styles.menuItem}
                  onPress={() => handleMenuItemPress(item.key)}
                >
                  <View style={styles.menuItemLeft}>
                    <MenuRowIcon icon={item.icon} destructive={item.destructiveIcon} />
                    <Text style={styles.menuItemLabel}>{item.label}</Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>

            <View style={styles.safeFooter}>
              <Ionicons
                name="shield-checkmark"
                size={16}
                color={colors.femaleHome.specialGreen}
              />
              <Text style={styles.safeFooterText}>100% Safe, Secure and Private</Text>
            </View>
          </View>
        </GradientBackground>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  menuScreen: { flex: 1, paddingHorizontal: 16, paddingBottom: 24 },
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  menuBackdropPressable: { flex: 1 },
  menuPanel: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    overflow: "hidden",
  },
  menuTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 48,
    marginBottom: 8,
  },
  menuIcon: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
  },
  walletChip: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.primary,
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
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 18,
    color: colors.primary,
  },
  menuScroll: { gap: 10, paddingBottom: 16 },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    marginBottom: 6,
    padding: 12,
    borderRadius: 16,
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    ...Platform.select({
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.04,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 2 },
      },
      android: { elevation: 2 },
    }),
  },
  profileAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: colors.femaleHome.outline,
  },
  profileTextWrap: { flex: 1 },
  profileNameRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  profileName: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  memberSince: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  menuItem: {
    backgroundColor: "rgba(255, 255, 255, 0.65)",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: colors.femaleHome.outlineMuted,
  },
  menuItemLeft: { flexDirection: "row", alignItems: "center", gap: 16 },
  menuItemLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  safeFooter: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  safeFooterText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.specialGreen,
  },
});
