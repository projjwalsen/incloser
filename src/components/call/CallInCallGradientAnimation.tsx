import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors } from "../../theme/colors";

const SCREEN_HEIGHT = Dimensions.get("window").height;
const GRADIENT_HEIGHT = SCREEN_HEIGHT * 0.58;

const PURPLE_GRADIENT = ["rgba(88, 55, 140, 0.9)", "rgba(88, 55, 140, 0)"] as const;
const PINK_GRADIENT = ["rgba(229, 73, 132, 0.8)", "rgba(229, 73, 132, 0)"] as const;
const BLUE_GRADIENT = ["rgba(66, 129, 202, 0.8)", "rgba(66, 129, 202, 0)"] as const;

const LOOP_MS = 5000;

type CallInCallGradientAnimationProps = {
  /** Female in-call: purple ↔ pink. Male in-call: purple ↔ blue. */
  variant: "female" | "male";
};

export function CallInCallGradientAnimation({ variant }: CallInCallGradientAnimationProps) {
  const phase = useRef(new Animated.Value(0)).current;
  const accent = variant === "female" ? PINK_GRADIENT : BLUE_GRADIENT;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: LOOP_MS,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [phase]);

  const purpleOpacity = phase.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 1],
  });

  const accentOpacity = phase.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 1, 0],
  });

  return (
    <View style={styles.host} pointerEvents="none">
      <View style={styles.baseTint} />
      <Animated.View style={[styles.layer, { opacity: purpleOpacity }]}>
        <LinearGradient
          colors={[...PURPLE_GRADIENT]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.gradient}
        />
      </Animated.View>
      <Animated.View style={[styles.layer, { opacity: accentOpacity }]}>
        <LinearGradient
          colors={[...accent]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.gradient}
        />
      </Animated.View>
      <LinearGradient
        colors={["transparent", colors.callCommunication.surface]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={styles.bottomFade}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    ...StyleSheet.absoluteFillObject,
    overflow: "hidden",
  },
  baseTint: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(88, 55, 140, 0.12)",
  },
  layer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: GRADIENT_HEIGHT,
  },
  gradient: {
    flex: 1,
  },
  bottomFade: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: SCREEN_HEIGHT * 0.35,
  },
});
