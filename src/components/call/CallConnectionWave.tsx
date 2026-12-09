import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import { colors } from "../../theme/colors";

const DOTS = [0, 1, 2];

export function CallConnectionWave() {
  const phase = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(phase, {
        toValue: 1,
        duration: 1200,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [phase]);

  return (
    <View style={styles.row}>
      {DOTS.map((i) => {
        const opacity = phase.interpolate({
          inputRange: [0, 0.33, 0.66, 1],
          outputRange:
            i === 0
              ? [0.35, 1, 0.35, 0.35]
              : i === 1
                ? [0.35, 0.35, 1, 0.35]
                : [1, 0.35, 0.35, 1],
        });
        const scale = phase.interpolate({
          inputRange: [0, 0.33, 0.66, 1],
          outputRange:
            i === 0
              ? [0.85, 1.15, 0.85, 0.85]
              : i === 1
                ? [0.85, 0.85, 1.15, 0.85]
                : [1.15, 0.85, 0.85, 1.15],
        });
        return (
          <Animated.View
            key={i}
            style={[styles.dot, { opacity, transform: [{ scale }] }]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 4,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.callCommunication.onlineStatus,
  },
});
