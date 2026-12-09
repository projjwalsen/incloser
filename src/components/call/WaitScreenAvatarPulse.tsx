import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  View,
  type ImageSourcePropType,
} from "react-native";
import { colors } from "../../theme/colors";

type WaitScreenAvatarPulseProps = {
  avatarSource: ImageSourcePropType;
  size?: number;
  ringColor?: string;
  active?: boolean;
  avatarRingBackground?: string;
};

const RIPPLE_DELAYS = [0, 800, 1600];

function RippleRing({
  size,
  color,
  delay,
  active,
}: {
  size: number;
  color: string;
  delay: number;
  active: boolean;
}) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active) {
      progress.stopAnimation();
      progress.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(delay),
        Animated.timing(progress, {
          toValue: 1,
          duration: 2600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(progress, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );

    loop.start();
    return () => loop.stop();
  }, [active, delay, progress]);

  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.5],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.15, 1],
    outputRange: [0.5, 0.35, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.ripple,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: color,
          opacity,
          transform: [{ scale }],
        },
      ]}
    />
  );
}

export function WaitScreenAvatarPulse({
  avatarSource,
  size = 160,
  ringColor = colors.primary,
  active = true,
  avatarRingBackground = colors.background.white,
}: WaitScreenAvatarPulseProps) {
  const spin = useRef(new Animated.Value(0)).current;
  const outerSize = size + 24;
  const spinRingSize = size + 18;

  useEffect(() => {
    if (!active) {
      spin.stopAnimation();
      spin.setValue(0);
      return;
    }

    const loop = Animated.loop(
      Animated.timing(spin, {
        toValue: 1,
        duration: 7000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [active, spin]);

  const rotation = spin.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={[styles.wrap, { width: outerSize, height: outerSize }]}>
      {RIPPLE_DELAYS.map((delay) => (
        <RippleRing
          key={delay}
          size={size + 6}
          color={ringColor}
          delay={delay}
          active={active}
        />
      ))}

      <Animated.View
        pointerEvents="none"
        style={[
          styles.spinRing,
          {
            width: spinRingSize,
            height: spinRingSize,
            borderRadius: spinRingSize / 2,
            borderTopColor: ringColor,
            borderRightColor: `${ringColor}99`,
            transform: [{ rotate: rotation }],
          },
        ]}
      />

      <View
        style={[
          styles.avatarRing,
          {
            width: size + 8,
            height: size + 8,
            borderRadius: (size + 8) / 2,
            borderColor: ringColor,
            backgroundColor: avatarRingBackground,
          },
        ]}
      >
        <Image
          source={avatarSource}
          style={{
            width: size,
            height: size,
            borderRadius: size / 2,
          }}
          resizeMode="cover"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  ripple: {
    position: "absolute",
    borderWidth: 2,
  },
  spinRing: {
    position: "absolute",
    borderWidth: 3,
    borderColor: "transparent",
  },
  avatarRing: {
    padding: 3,
    borderWidth: 3,
    alignItems: "center",
    justifyContent: "center",
  },
});