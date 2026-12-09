import React from "react";
import { View, StyleSheet } from "react-native";

/** Symmetric bar heights (px) — waveform silhouette like voice message UIs. */
const BAR_HEIGHTS = [
  3, 4, 6, 8, 10, 14, 18, 22, 26, 28, 30, 28, 26, 24, 28, 30, 28, 26, 22, 18, 14, 10, 8, 6, 5, 4, 3,
];

type VoiceWaveformBackdropProps = {
  barColor?: string;
  backgroundColor?: string;
};

export function VoiceWaveformBackdrop({
  barColor = "rgba(255,255,255,0.25)",
  backgroundColor = "transparent",
}: VoiceWaveformBackdropProps) {
  return (
    <View style={[styles.canvas, { backgroundColor }]} pointerEvents="none">
      <View style={styles.barsRow}>
        {BAR_HEIGHTS.map((height, index) => (
          <View
            key={`bar-${index}`}
            style={[styles.bar, { height, backgroundColor: barColor }]}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  canvas: {
    ...StyleSheet.absoluteFillObject,
    borderRadius: 12,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 8,
    height: 36,
  },
  bar: {
    width: 3,
    borderRadius: 2,
    minHeight: 2,
  },
});
