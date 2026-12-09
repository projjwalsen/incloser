import React from "react";
import { View, Text, StyleSheet, Image, Platform, type ImageSourcePropType } from 'react-native';
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../theme/colors";
import { Pressable } from '../components/HapticPressable';

const TAB_ICONS: Record<string, ImageSourcePropType> = {
  CallTab: require("../../assets/images/call_icon.png"),
  ChatTab: require("../../assets/images/chat_icon.png"),
  HistoryTab: require("../../assets/images/history_icon.png"),
};

const TAB_LABELS: Record<string, string> = {
  CallTab: "Call",
  ChatTab: "Chat",
  HistoryTab: "History",
};

/** Space screens should reserve above the bottom tab bar (excluding safe-area inset). */
export const MALE_TAB_BAR_RESERVED_HEIGHT = 86;

export function MaleGlassTabBar({
  state,
  navigation,
}: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, 10);

  return (
    <View style={[styles.wrapper, { paddingBottom: bottomInset }]}>
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const active = state.index === index;
          const label = TAB_LABELS[route.name] ?? route.name;
          const icon = TAB_ICONS[route.name];
          const tint = active ? colors.primary : colors.femaleHome.onSurfaceVariant;

          const handlePress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!active && !event.defaultPrevented) {
              navigation.navigate(route.name as never);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={handlePress}
              style={styles.tab}
              accessibilityRole="button"
              accessibilityLabel={label}
              accessibilityState={{ selected: active }}
              android_ripple={{ color: "rgba(255, 79, 163, 0.12)", borderless: true }}
            >
              {icon ? (
                <Image
                  source={icon}
                  style={[styles.icon, { tintColor: tint }]}
                  resizeMode="contain"
                />
              ) : null}
              <Text
                style={[
                  styles.label,
                  {
                    color: active
                      ? colors.femaleHome.onSurface
                      : colors.femaleHome.onSurfaceVariant,
                    fontFamily: active
                      ? "Poppins_600SemiBold"
                      : "Poppins_500Medium",
                  },
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
              {active ? <View style={styles.activeDot} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.femaleHome.surfaceGlassNav,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.femaleHome.outline,
    ...Platform.select({
      ios: {
        shadowColor: "#1A1A1A",
        shadowOpacity: 0.08,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: -4 },
      },
      android: {
        elevation: 16,
      },
    }),
  },
  bar: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "stretch",
    paddingTop: 10,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 4,
  },
  icon: {
    width: 22,
    height: 22,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
    marginTop: 2,
  },
});
