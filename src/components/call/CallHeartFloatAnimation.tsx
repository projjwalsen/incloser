import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, StyleSheet, View, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";

const HEART_COLORS = [
  "rgba(255, 105, 180, 0.32)",
  "rgba(255, 159, 191, 0.28)",
  "rgba(255, 79, 163, 0.30)",
  "rgba(244, 114, 182, 0.26)",
  "rgba(255, 198, 222, 0.32)",
] as const;

type Heart = {
  id: number;
  startX: number;
  drift: number;
  size: number;
  delay: number;
  duration: number;
  color: string;
  rotate: number;
};

function makeHearts(seed: number, screenWidth: number): Heart[] {
  // Deterministic-ish per minute so re-renders inside the same burst stay stable.
  const rng = (n: number) => {
    const x = Math.sin(seed * 13 + n * 7.31) * 10000;
    return x - Math.floor(x);
  };

  const count = 8;
  const pad = 32;
  return Array.from({ length: count }, (_, i) => {
    const r = rng(i);
    const startX = pad + (screenWidth - pad * 2) * rng(i + 1);
    const drift = (rng(i + 2) - 0.5) * 60;
    const size = 26 + Math.floor(rng(i + 3) * 22);
    const delay = Math.floor(rng(i + 4) * 350);
    const duration = 2400 + Math.floor(rng(i + 5) * 1400);
    const color = HEART_COLORS[i % HEART_COLORS.length];
    const rotate = (r - 0.5) * 40;
    return { id: i, startX, drift, size, delay, duration, color, rotate };
  });
}

function FloatingHeart({
  heart,
  height,
}: {
  heart: Heart;
  height: number;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: heart.duration,
      delay: heart.delay,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [heart.delay, heart.duration, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -(height + heart.size + 40)],
  });
  const translateX = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, heart.drift, heart.drift * 1.6],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.1, 0.55, 1],
    outputRange: [0, 0.85, 0.55, 0],
  });
  const scale = progress.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.6, 1, 1.25],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.heartWrap,
        {
          left: heart.startX - heart.size / 2,
          bottom: -heart.size,
          transform: [
            { translateY },
            { translateX },
            { rotate: `${heart.rotate}deg` },
            { scale },
          ],
          opacity,
        },
      ]}
    >
      <Ionicons name="heart" size={heart.size} color={heart.color} />
    </Animated.View>
  );
}

type CallHeartFloatAnimationProps = {
  /**
   * A monotonically-increasing value (typically the elapsed minute count) — each
   * time the value changes, a new heart burst is rendered.
   */
  triggerKey: number;
  /** Container width for hearts to spread across. Falls back to a sensible default. */
  width?: number;
  /** Container height to compute how far hearts should float up. */
  height?: number;
  style?: ViewStyle;
};

export function CallHeartFloatAnimation({
  triggerKey,
  width = 360,
  height = 520,
  style,
}: CallHeartFloatAnimationProps) {
  const hearts = useMemo(() => makeHearts(triggerKey, width), [triggerKey, width]);

  if (triggerKey <= 0) return null;

  return (
    <View pointerEvents="none" style={[styles.root, style]}>
      {hearts.map((h) => (
        <FloatingHeart key={`${triggerKey}-${h.id}`} heart={h} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  heartWrap: {
    position: "absolute",
  },
});
