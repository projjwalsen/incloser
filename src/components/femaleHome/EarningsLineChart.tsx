import React, { useMemo } from "react";
import { View, StyleSheet } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors } from "../../theme/colors";

type EarningsLineChartProps = {
  /** Raw cumulative INR values or empty for placeholder */
  points: number[];
  width: number;
  height?: number;
};

type Point = { x: number; y: number };

function normalizePoints(values: number[], width: number, height: number): Point[] {
  const fallback = [0.15, 0.28, 0.22, 0.38, 0.32, 0.52, 0.46, 0.68];
  const source = values.length === 0 ? fallback : values;
  const scaled =
    source.length === 1
      ? [source[0] * 0.55, source[0]]
      : (() => {
          const max = Math.max(...source, 0.01);
          return source.map((v) => v / max);
        })();

  const padY = height * 0.14;
  const plotH = height - padY * 2;
  const step = scaled.length <= 1 ? width : width / (scaled.length - 1);

  return scaled.map((v, i) => ({
    x: i * step,
    y: padY + (1 - Math.min(1, Math.max(0, v))) * plotH,
  }));
}

function LineSegment({
  from,
  to,
}: {
  from: Point;
  to: Point;
}) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.sqrt(dx * dx + dy * dy);
  if (length < 0.5) return null;

  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const centerY = (from.y + to.y) / 2;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.segment,
        {
          width: length,
          left: from.x,
          top: centerY - 1,
          transform: [{ rotate: `${angle}deg` }],
        },
      ]}
    />
  );
}

export function EarningsLineChart({ points, width, height = 88 }: EarningsLineChartProps) {
  const coords = useMemo(
    () => normalizePoints(points, width, height),
    [points, width, height]
  );

  const fillHeights = useMemo(() => {
    return coords.map((p) => Math.max(0, height - p.y));
  }, [coords, height]);

  return (
    <View style={[styles.wrap, { width, height }]}>
      <LinearGradient
        pointerEvents="none"
        colors={["rgba(255, 79, 163, 0.32)", "rgba(255, 79, 163, 0.04)"]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFillObject}
      />
      <View style={styles.fillRow} pointerEvents="none">
        {fillHeights.map((h, i) => (
          <View
            key={`fill-${i}`}
            style={[
              styles.fillCol,
              {
                height: h,
                opacity: 0.35 + (i / Math.max(fillHeights.length - 1, 1)) * 0.25,
              },
            ]}
          />
        ))}
      </View>
      {coords.slice(1).map((to, i) => (
        <LineSegment key={`seg-${i}`} from={coords[i]} to={to} />
      ))}
      {coords.map((p, i) => (
        <View
          key={`dot-${i}`}
          pointerEvents="none"
          style={[
            styles.dot,
            {
              left: p.x - 3,
              top: p.y - 3,
              opacity: i === coords.length - 1 ? 1 : 0.85,
            },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    overflow: "hidden",
    borderRadius: 10,
    backgroundColor: "rgba(255, 79, 163, 0.06)",
  },
  fillRow: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  fillCol: {
    flex: 1,
    backgroundColor: "rgba(255, 79, 163, 0.18)",
    marginHorizontal: 1,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  segment: {
    position: "absolute",
    height: 2.5,
    backgroundColor: colors.primary,
    transformOrigin: "left center",
  },
  dot: {
    position: "absolute",
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
    borderWidth: 1.5,
    borderColor: colors.background.white,
  },
});
