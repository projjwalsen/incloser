import React, { useCallback, useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";

const DEFAULT_MESSAGES = [
  "100% Safe and Private",
  "End-to-end encrypted conversations",
  "Your identity stays protected",
];

const MESSAGE_INTERVAL_MS = 5000;
const TRANSITION_MS = 350;

type WaitScreenRotatingMessagesProps = {
  messages?: string[];
  variant?: "light" | "dark";
};

export function WaitScreenRotatingMessages({
  messages = DEFAULT_MESSAGES,
  variant = "light",
}: WaitScreenRotatingMessagesProps) {
  const [index, setIndex] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isAnimatingRef = useRef(false);

  const isDark = variant === "dark";
  const textColor = isDark ? colors.text.white : colors.femaleHome.onSurfaceVariant;
  const iconColor = isDark ? colors.femaleHome.specialGreen : colors.femaleHome.specialGreen;

  const animateToNext = useCallback(() => {
    if (messages.length <= 1 || isAnimatingRef.current) return;
    isAnimatingRef.current = true;

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: TRANSITION_MS,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: -14,
        duration: TRANSITION_MS,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setIndex((prev) => (prev + 1) % messages.length);
      translateY.setValue(14);

      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: TRANSITION_MS,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: 0,
          duration: TRANSITION_MS,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start(() => {
        isAnimatingRef.current = false;
      });
    });
  }, [messages.length, opacity, translateY]);

  useEffect(() => {
    if (messages.length <= 1) return;

    intervalRef.current = setInterval(animateToNext, MESSAGE_INTERVAL_MS);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [animateToNext, messages.length]);

  return (
    <View style={styles.wrap}>
      <Ionicons name="shield-checkmark" size={16} color={iconColor} />
      <View style={styles.textSlot}>
        <Animated.Text
          style={[
            styles.text,
            { color: textColor, opacity, transform: [{ translateY }] },
          ]}
          numberOfLines={2}
        >
          {messages[index]}
        </Animated.Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
    minHeight: 40,
  },
  textSlot: {
    flexShrink: 1,
    overflow: "hidden",
  },
  text: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    textAlign: "center",
  },
});
