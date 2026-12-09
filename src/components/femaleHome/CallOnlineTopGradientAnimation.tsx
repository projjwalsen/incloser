import React, { useEffect, useRef } from "react";
import { Animated, Dimensions, Easing, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const SCREEN_HEIGHT = Dimensions.get("window").height;
const TOP_HALF_HEIGHT = SCREEN_HEIGHT * 0.5;

const PINK_GRADIENT = ["rgba(255, 79, 163, 0.75)", "rgba(255, 79, 163, 0)"] as const;
const BLUE_GRADIENT = ["rgba(66, 129, 202, 0.75)", "rgba(66, 129, 202, 0)"] as const;

const LOOP_MS = 5000;

/**
 * Top-half ambient gradient: pink (0.75→0) ↔ blue (0.75→0), loops continuously.
 */
export function CallOnlineTopGradientAnimation() {
  const phase = useRef(new Animated.Value(0)).current;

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

  const pinkOpacity = phase.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0, 1],
  });

  const blueOpacity = phase.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, 1, 0],
  });

  return (
    <View style={styles.host} pointerEvents="none">
      <Animated.View style={[styles.layer, { opacity: pinkOpacity }]}>
        <LinearGradient
          colors={[...PINK_GRADIENT]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.gradient}
        />
      </Animated.View>
      <Animated.View style={[styles.layer, { opacity: blueOpacity }]}>
        <LinearGradient
          colors={[...BLUE_GRADIENT]}
          start={{ x: 0.5, y: 0 }}
          end={{ x: 0.5, y: 1 }}
          style={styles.gradient}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: TOP_HALF_HEIGHT,
    overflow: "hidden",
  },
  layer: {
    ...StyleSheet.absoluteFillObject,
  },
  gradient: {
    flex: 1,
  },
});
