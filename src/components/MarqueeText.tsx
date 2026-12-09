import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";

const MARQUEE_GAP = 32;
/** Higher = slower scroll */
const MS_PER_PIXEL = 45;

type MarqueeTextProps = {
  text: string;
  style?: StyleProp<TextStyle>;
  containerStyle?: StyleProp<ViewStyle>;
  /** Set when inside a row (e.g. next to icons) */
  flex?: boolean;
};

export default function MarqueeText({
  text,
  style,
  containerStyle,
  flex = false,
}: MarqueeTextProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const [textWidth, setTextWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;
  const loopRef = useRef<Animated.CompositeAnimation | null>(null);

  const shouldMarquee =
    containerWidth > 0 && textWidth > 0 && textWidth > containerWidth;

  useEffect(() => {
    loopRef.current?.stop();
    translateX.setValue(0);

    if (!shouldMarquee) return;

    const distance = textWidth + MARQUEE_GAP;
    const duration = Math.max(distance * MS_PER_PIXEL, 4000);

    const loop = Animated.loop(
      Animated.timing(translateX, {
        toValue: -distance,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );

    loopRef.current = loop;
    loop.start();

    return () => {
      loop.stop();
    };
  }, [shouldMarquee, textWidth, containerWidth, translateX, text]);

  return (
    <View
      style={[styles.clip, flex && styles.clipFlex, containerStyle]}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <Text
        style={[style, styles.measure]}
        onLayout={(e) => setTextWidth(e.nativeEvent.layout.width)}
        allowFontScaling={false}
      >
        {text}
      </Text>

      {shouldMarquee ? (
        <Animated.View
          style={[styles.track, { transform: [{ translateX }] }]}
        >
          <Text style={[style, styles.segment]} allowFontScaling={false}>
            {text}
          </Text>
          <Text style={[style, styles.segment, styles.gap]} allowFontScaling={false}>
            {text}
          </Text>
        </Animated.View>
      ) : (
        <Text
          style={[style, styles.static]}
          numberOfLines={1}
          ellipsizeMode="tail"
          allowFontScaling={false}
        >
          {text}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: {
    overflow: "hidden",
    width: "100%",
    minWidth: 0,
    justifyContent: "center",
  },
  measure: {
    position: "absolute",
    opacity: 0,
    left: -9999,
    top: 0,
  },
  track: {
    flexDirection: "row",
    alignItems: "center",
  },
  segment: {
    flexShrink: 0,
  },
  gap: {
    marginLeft: MARQUEE_GAP,
  },
  static: {
    width: "100%",
  },
  clipFlex: {
    flex: 1,
    width: undefined,
  },
});
