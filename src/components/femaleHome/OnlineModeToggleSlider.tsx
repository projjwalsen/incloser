import React, { useCallback, useEffect, useMemo, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  PanResponder,
  Dimensions,
  Easing,
  Platform,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { colors } from "../../theme/colors";
import {
  TOGGLE_PADDING,
  TOGGLE_THUMB_SIZE,
  TOGGLE_TRACK_WIDTH,
} from "./toggleLayout";
import { hapticModeToggle, hapticOnlineModeEnabled } from "../../utils/haptics";

export type OnlineModeKind = "call" | "chat";

const FULL_SLIDE_THRESHOLD = 0.94;
const HERO_PINK = colors.primary;
const HERO_PINK_SOFT = "#FF9FD4";
const HERO_GREEN = colors.femaleHome.specialGreen;

const MODE_CONFIG: Record<
  OnlineModeKind,
  {
    title: string;
    thumbIcon: React.ComponentProps<typeof Ionicons>["name"];
    headerIcon: React.ComponentProps<typeof Ionicons>["name"];
    onlineHint: string;
    offlineHint: string;
  }
> = {
  call: {
    title: "Call Mode",
    thumbIcon: "call",
    headerIcon: "call",
    onlineHint: "Slide left to go offline",
    offlineHint: "Slide right to go online",
  },
  chat: {
    title: "Chat Mode",
    thumbIcon: "chatbubble",
    headerIcon: "chatbubbles",
    onlineHint: "Slide left to stop receiving chats",
    offlineHint: "Slide right to go online",
  },
};

export type OnlineModeToggleSliderProps = {
  mode: OnlineModeKind;
  disabled: boolean;
  isOnline: boolean;
  onToggle: (next: boolean) => void;
  cardStyle?: StyleProp<ViewStyle>;
  variant?: "default" | "compact" | "hero";
  /** Shown under call-mode hero card, e.g. "150" for ₹150/hr */
  earnRateInrPerHour?: number;
  /** Increment to force thumb position to re-sync with `isOnline`. */
  syncKey?: number;
};

const HERO_RADIAL_SIZE = 172;
const HERO_RADIAL_LAYERS: { size: number; color: string }[] = [
  { size: 172, color: "#FFFFFF" },
  { size: 148, color: "#FFFBFD" },
  { size: 124, color: "#FFF6FA" },
  { size: 100, color: "#FFF0F6" },
  { size: 76, color: "#FFE8F2" },
  { size: 52, color: "#FFDEEE" },
];

function HeroIconRadialGlow() {
  const offset = (64 - HERO_RADIAL_SIZE) / 2;

  return (
    <View
      style={[
        styles.heroIconRadialGlow,
        {
          width: HERO_RADIAL_SIZE,
          height: HERO_RADIAL_SIZE,
          top: offset,
          left: offset,
        },
      ]}
      pointerEvents="none"
    >
      {HERO_RADIAL_LAYERS.map((layer) => (
        <View
          key={layer.size}
          style={[
            styles.heroRadialLayer,
            {
              width: layer.size,
              height: layer.size,
              borderRadius: layer.size / 2,
              backgroundColor: layer.color,
              top: (HERO_RADIAL_SIZE - layer.size) / 2,
              left: (HERO_RADIAL_SIZE - layer.size) / 2,
            },
          ]}
        />
      ))}
    </View>
  );
}

function HeroIconPulse({
  isOnline,
  iconName,
  iconBgColor,
}: {
  isOnline: boolean;
  iconName: React.ComponentProps<typeof Ionicons>["name"];
  iconBgColor: Animated.AnimatedInterpolation<string | number>;
}) {
  const pulseA = useRef(new Animated.Value(0)).current;
  const pulseB = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const runLoop = (value: Animated.Value, delayMs: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delayMs),
          Animated.timing(value, {
            toValue: 1,
            duration: 2000,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(value, {
            toValue: 0,
            duration: 0,
            useNativeDriver: true,
          }),
        ])
      );

    const loopA = runLoop(pulseA, 0);
    const loopB = runLoop(pulseB, 900);
    loopA.start();
    loopB.start();

    return () => {
      loopA.stop();
      loopB.stop();
      pulseA.setValue(0);
      pulseB.setValue(0);
    };
  }, [pulseA, pulseB]);

  const ringColor = isOnline ? HERO_GREEN : HERO_PINK;

  const renderRing = (pulse: Animated.Value) => {
    const ringScale = pulse.interpolate({
      inputRange: [0, 1],
      outputRange: [1, 2.4],
    });
    const ringOpacity = pulse.interpolate({
      inputRange: [0, 0.12, 0.55, 1],
      outputRange: [0.55, 0.45, 0.18, 0],
    });

    return (
      <Animated.View
        pointerEvents="none"
        style={[
          styles.heroPulseRing,
          {
            borderColor: ringColor,
            backgroundColor: isOnline
              ? "rgba(20, 174, 92, 0.14)"
              : "rgba(255, 79, 163, 0.14)",
            opacity: ringOpacity,
            transform: [{ scale: ringScale }],
          },
        ]}
      />
    );
  };

  return (
    <View style={styles.heroIconColumn}>
      <HeroIconRadialGlow />
      <View style={styles.heroIconPulseWrap}>
        {renderRing(pulseA)}
        {renderRing(pulseB)}
        <Animated.View style={[styles.heroBigIcon, { backgroundColor: iconBgColor }]}>
          <Ionicons name={iconName} size={26} color={colors.text.white} />
        </Animated.View>
      </View>
    </View>
  );
}

export function OnlineModeToggleSlider({
  mode,
  disabled,
  isOnline,
  onToggle,
  cardStyle,
  variant = "default",
  earnRateInrPerHour,
  syncKey = 0,
}: OnlineModeToggleSliderProps) {
  const config = MODE_CONFIG[mode];
  const isCompact = variant === "compact";
  const isHero = variant === "hero";
  const screenWidth = Dimensions.get("window").width;
  const fullCompactTrackWidth = screenWidth - 32 - 28;
  const heroTrackWidth = screenWidth - 32 - 36;
  const trackWidth = isHero ? heroTrackWidth : isCompact ? fullCompactTrackWidth : TOGGLE_TRACK_WIDTH;
  const thumbSize = isHero ? 46 : TOGGLE_THUMB_SIZE;
  const trackPadding = isHero ? 4 : TOGGLE_PADDING;
  const thumbTravel = trackWidth - trackPadding * 2 - thumbSize;
  const trackHeight = thumbSize + trackPadding * 2 + 6;

  const thumbX = useRef(new Animated.Value(isOnline ? thumbTravel : 0)).current;
  const dragStartX = useRef(0);
  const isOnlineRef = useRef(isOnline);
  const disabledRef = useRef(disabled);
  const onToggleRef = useRef(onToggle);
  const thumbTravelRef = useRef(thumbTravel);
  const isCompactRef = useRef(isCompact);
  const isHeroRef = useRef(isHero);

  isOnlineRef.current = isOnline;
  disabledRef.current = disabled;
  onToggleRef.current = onToggle;
  thumbTravelRef.current = thumbTravel;
  isCompactRef.current = isCompact;
  isHeroRef.current = isHero;

  const animateThumb = useCallback(
    (online: boolean, options?: { fromDrag?: boolean }) => {
      const travel = thumbTravelRef.current;
      const useNative = !isHeroRef.current;
      Animated.spring(thumbX, {
        toValue: online ? travel : 0,
        useNativeDriver: useNative,
        friction: options?.fromDrag ? 9 : 7,
        tension: options?.fromDrag ? 70 : 90,
      }).start();
    },
    [thumbX]
  );

  useEffect(() => {
    animateThumb(isOnline);
  }, [isOnline, animateThumb, thumbTravel, syncKey]);

  const heroTrackBg = useMemo(
    () =>
      thumbX.interpolate({
        inputRange: [0, Math.max(thumbTravel, 1)],
        outputRange: [HERO_PINK, HERO_GREEN],
      }),
    [thumbX, thumbTravel]
  );

  const heroAccentColor = useMemo(
    () =>
      thumbX.interpolate({
        inputRange: [0, Math.max(thumbTravel, 1)],
        outputRange: [HERO_PINK, HERO_GREEN],
      }),
    [thumbX, thumbTravel]
  );

  const heroIconBgColor = useMemo(
    () =>
      thumbX.interpolate({
        inputRange: [0, Math.max(thumbTravel, 1)],
        outputRange: [HERO_PINK_SOFT, HERO_GREEN],
      }),
    [thumbX, thumbTravel]
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabledRef.current,
        onStartShouldSetPanResponderCapture: () => !disabledRef.current,
        onMoveShouldSetPanResponder: () => !disabledRef.current,
        onMoveShouldSetPanResponderCapture: () => !disabledRef.current,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: () => {
          thumbX.stopAnimation((value) => {
            dragStartX.current = value;
          });
        },
        onPanResponderMove: (_, gesture) => {
          const travel = thumbTravelRef.current;
          const next = Math.min(
            travel,
            Math.max(0, dragStartX.current + gesture.dx)
          );
          thumbX.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          const travel = thumbTravelRef.current;
          const releaseX = Math.min(
            travel,
            Math.max(0, dragStartX.current + gesture.dx)
          );
          const isTap = Math.abs(gesture.dx) < 8 && Math.abs(gesture.dy) < 8;
          const compact = isCompactRef.current || isHeroRef.current;
          const minTravel = travel * FULL_SLIDE_THRESHOLD;

          if (compact) {
            if (isOnlineRef.current) {
              if (releaseX <= travel - minTravel) {
                hapticModeToggle();
                onToggleRef.current(false);
              } else {
                animateThumb(true, { fromDrag: true });
              }
              return;
            }

            if (releaseX >= minTravel) {
              hapticOnlineModeEnabled();
              onToggleRef.current(true);
            } else {
              animateThumb(false, { fromDrag: true });
            }
            return;
          }

          const snapOn = releaseX > travel / 2;

          if (isTap) {
            const next = !isOnlineRef.current;
            if (next) {
              hapticOnlineModeEnabled();
            } else {
              hapticModeToggle();
            }
            onToggleRef.current(next);
            animateThumb(next);
            return;
          }

          if (snapOn !== isOnlineRef.current) {
            if (snapOn) {
              hapticOnlineModeEnabled();
            } else {
              hapticModeToggle();
            }
            onToggleRef.current(snapOn);
          } else {
            animateThumb(snapOn, { fromDrag: true });
          }
        },
      }),
    [animateThumb, thumbX]
  );

  const trackHint = disabled
    ? "Available after verification"
    : isOnline
      ? isHero
        ? "Slide left to go offline"
        : isCompact
          ? "Slide left to go offline"
          : config.onlineHint
      : isHero
        ? "Slide to Go Online"
        : isCompact
          ? "Slide right to go online"
          : config.offlineHint;

  const statusLabel = isOnline ? "You are online" : "You are offline";
  const modeTag = mode === "call" ? "CALL MODE" : "CHAT MODE";
  const heroSubtitle = isOnline
    ? mode === "call"
      ? "You are receiving calls"
      : "You are receiving chats"
    : mode === "call"
      ? "Go online to start receiving calls"
      : "Go online to start receiving chats";

  const renderHeroTrack = () => (
    <Animated.View
      style={[
        styles.track,
        styles.heroTrack,
        {
          width: trackWidth,
          height: trackHeight,
          borderRadius: trackHeight / 2,
          padding: trackPadding,
          backgroundColor: heroTrackBg,
        },
        disabled && styles.trackDisabled,
      ]}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOnline, disabled }}
      {...panResponder.panHandlers}
    >
        <LinearGradient
          pointerEvents="none"
          colors={[
            "rgba(0, 0, 0, 0.16)",
            "rgba(0, 0, 0, 0.04)",
            "rgba(0, 0, 0, 0)",
            "rgba(0, 0, 0, 0.1)",
          ]}
          locations={[0, 0.22, 0.72, 1]}
          style={[
            styles.heroTrackInsetShadow,
            { borderRadius: trackHeight / 2 },
          ]}
        />
        <View style={styles.heroTrackHintWrap} pointerEvents="none">
          <Text
            style={[
              styles.heroTrackHint,
              disabled && styles.trackHintDisabled,
            ]}
            numberOfLines={1}
          >
            {trackHint}
          </Text>
        </View>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.thumbTouchTarget,
            { width: thumbSize, height: thumbSize },
            { transform: [{ translateX: thumbX }] },
          ]}
        >
          <View
            style={[
              styles.thumb,
              styles.heroThumb,
              {
                width: thumbSize,
                height: thumbSize,
                borderRadius: thumbSize / 2,
              },
              disabled && styles.thumbDisabled,
            ]}
          >
            <Ionicons name="chevron-forward" size={22} color={isOnline ? HERO_GREEN : HERO_PINK} />
          </View>
        </Animated.View>
      </Animated.View>
  );

  const renderCompactTrack = () => (
    <View
      style={[
        styles.track,
        {
          width: trackWidth,
          height: trackHeight,
          borderRadius: trackHeight / 2,
          padding: trackPadding,
          alignSelf: "stretch",
        },
        isOnline && styles.trackOn,
        disabled && styles.trackDisabled,
      ]}
      accessibilityRole="switch"
      accessibilityState={{ checked: isOnline, disabled }}
      {...panResponder.panHandlers}
    >
      <View style={styles.trackHintWrap} pointerEvents="none">
        <Text
          style={[
            styles.trackHint,
            isOnline && styles.trackHintOn,
            disabled && styles.trackHintDisabled,
          ]}
          numberOfLines={1}
        >
          {trackHint}
        </Text>
      </View>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.thumbTouchTarget,
          { width: thumbSize, height: thumbSize },
          { transform: [{ translateX: thumbX }] },
        ]}
      >
        <View
          style={[
            styles.thumb,
            {
              width: thumbSize,
              height: thumbSize,
              borderRadius: thumbSize / 2,
            },
            isOnline && styles.thumbOn,
            disabled && styles.thumbDisabled,
          ]}
        >
          <Ionicons name={config.thumbIcon} size={20} color={colors.text.white} />
        </View>
      </Animated.View>
    </View>
  );

  if (isHero) {
    return (
      <View style={[styles.heroCardShell, cardStyle]}>
        <LinearGradient
          colors={["#FFFFFF", "#FFFFFF", "#FFFAFD", "#FFFFFF"]}
          locations={[0, 0.55, 0.82, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.cardHero}
        >
          <View style={styles.heroHeaderRow}>
            <View style={styles.heroModeTag}>
              <Ionicons name={config.headerIcon} size={14} color={colors.primary} />
              <Text style={styles.heroModeTagText}>{modeTag}</Text>
            </View>
            <View style={styles.heroStatusRow}>
              <View style={[styles.heroDot, isOnline && styles.heroDotOn]} />
              <Text style={[styles.heroStatusText, isOnline && styles.heroStatusTextOn]}>
                {statusLabel}
              </Text>
            </View>
          </View>
          <View style={styles.heroBodyRow}>
            <View style={styles.heroBodyText}>
              <Animated.Text style={[styles.heroBigLabel, { color: heroAccentColor }]}>
                {isOnline ? "ONLINE" : "OFFLINE"}
              </Animated.Text>
              <Text style={styles.heroSubtitle}>{heroSubtitle}</Text>
            </View>
            <HeroIconPulse
              isOnline={isOnline}
              iconName={config.thumbIcon}
              iconBgColor={heroIconBgColor}
            />
          </View>
          {renderHeroTrack()}
          {mode === "call" && earnRateInrPerHour != null && earnRateInrPerHour > 0 ? (
            <View style={styles.heroFooter}>
              <Ionicons name="star" size={14} color="#FBBF24" />
              <Text style={styles.heroFooterText}>
                Earn up to ₹{Math.round(earnRateInrPerHour)} / hr today
              </Text>
            </View>
          ) : null}
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={[isCompact ? styles.cardCompact : styles.card, cardStyle]}>
      {isCompact ? (
        <>
          <View style={styles.compactHeaderRow}>
            <View style={styles.compactTitleRow}>
              <Ionicons
                name={config.headerIcon}
                size={18}
                color={colors.primary}
              />
              <Text style={styles.compactTitle}>{config.title}</Text>
            </View>
            <Text
              style={[styles.compactStatus, isOnline && styles.compactStatusOn]}
            >
              {statusLabel}
            </Text>
          </View>
          {renderCompactTrack()}
        </>
      ) : (
        <>
          <View style={styles.iconCircle}>
            <Ionicons name={config.headerIcon} size={28} color={colors.text.white} />
          </View>
          <Text style={styles.title}>{config.title}</Text>
          <Text style={[styles.status, isOnline && styles.statusOn]}>
            {statusLabel}
          </Text>
          <View
            style={[
              styles.track,
              {
                width: trackWidth,
                height: trackHeight,
                borderRadius: trackHeight / 2,
                padding: trackPadding,
              },
              isOnline && styles.trackOn,
              disabled && styles.trackDisabled,
            ]}
            accessibilityRole="switch"
            accessibilityState={{ checked: isOnline, disabled }}
            {...panResponder.panHandlers}
          >
            <Animated.View
              style={[
                styles.thumbTouchTarget,
                { width: thumbSize, height: thumbSize },
                { transform: [{ translateX: thumbX }] },
              ]}
            >
              <View
                style={[
                  styles.thumb,
                  {
                    width: thumbSize,
                    height: thumbSize,
                    borderRadius: thumbSize / 2,
                  },
                  isOnline && styles.thumbOn,
                  disabled && styles.thumbDisabled,
                ]}
              >
                <Ionicons
                  name={config.thumbIcon}
                  size={20}
                  color={colors.text.white}
                />
              </View>
            </Animated.View>
          </View>
          <Text style={styles.hint}>{trackHint}</Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    maxWidth: 320,
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 28,
    marginTop: 12,
    gap: 12,
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    borderRadius: 6,
  },
  cardCompact: {
    width: "100%",
    alignSelf: "stretch",
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 10,
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    borderRadius: 10,
  },
  cardHero: {
    width: "100%",
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 18,
    gap: 14,
    overflow: "visible",
  },
  heroCardShell: {
    width: "100%",
    borderRadius: 20,
    overflow: "visible",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.95)",
    shadowColor: "#1A1A1A",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  heroIconColumn: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    overflow: "visible",
  },
  heroIconRadialGlow: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 0,
  },
  heroRadialLayer: {
    position: "absolute",
  },
  heroIconPulseWrap: {
    width: 64,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 1,
  },
  heroPulseRing: {
    position: "absolute",
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
  },
  heroHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroModeTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroModeTagText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    letterSpacing: 0.8,
    color: colors.femaleHome.onSurfaceVariant,
  },
  heroStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  heroDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D1D5DB",
  },
  heroDotOn: {
    backgroundColor: colors.femaleHome.specialGreen,
  },
  heroStatusText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
  },
  heroStatusTextOn: {
    color: colors.femaleHome.specialGreen,
    fontFamily: "Poppins_500Medium",
  },
  heroBodyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    overflow: "visible",
    paddingVertical: 8,
    marginVertical: -8,
  },
  heroBodyText: {
    flex: 1,
    gap: 4,
  },
  heroBigLabel: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: 1,
  },
  heroSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurfaceVariant,
  },
  heroBigIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: colors.text.white,
  },
  heroTrack: {
    borderWidth: 0,
    overflow: "visible",
  },
  heroTrackInsetShadow: {
    ...StyleSheet.absoluteFillObject,
  },
  heroTrackHintWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 54,
  },
  heroTrackHint: {
    color: colors.text.white,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
  },
  heroThumb: {
    backgroundColor: colors.background.white,
    borderWidth: 0,
    ...Platform.select({
      ios: {
        shadowColor: "#1A1A1A",
        shadowOpacity: 0.22,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
      },
      android: {
        elevation: 6,
      },
      default: {},
    }),
  },
  heroFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 2,
  },
  heroFooterText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    color: colors.femaleHome.onSurfaceVariant,
  },
  compactHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  compactTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 1,
  },
  compactTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    lineHeight: 20,
    color: colors.femaleHome.onSurface,
    textTransform: "capitalize",
  },
  compactStatus: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "right",
    flexShrink: 0,
  },
  compactStatusOn: {
    color: colors.femaleHome.specialGreen,
    fontFamily: "Poppins_500Medium",
  },
  iconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  title: {
    fontFamily: "Poppins_500Medium",
    fontSize: 18,
    lineHeight: 24,
    color: colors.femaleHome.onSurface,
  },
  status: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurfaceVariant,
    marginBottom: 8,
  },
  statusOn: {
    color: colors.femaleHome.specialGreen,
    fontFamily: "Poppins_500Medium",
  },
  track: {
    backgroundColor: colors.femaleHome.disabledControl,
    borderWidth: 2,
    borderColor: colors.femaleHome.callModeTrack,
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  trackOn: {
    backgroundColor: "#FFD6E8",
    borderColor: colors.primary,
  },
  trackDisabled: {
    opacity: 0.45,
  },
  trackHintWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: TOGGLE_THUMB_SIZE + TOGGLE_PADDING,
  },
  trackHint: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.2,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
  },
  trackHintOn: {
    color: colors.primary,
  },
  trackHintDisabled: {
    fontSize: 11,
  },
  thumbTouchTarget: {
    width: TOGGLE_THUMB_SIZE,
    height: TOGGLE_THUMB_SIZE,
    zIndex: 2,
  },
  thumb: {
    width: TOGGLE_THUMB_SIZE,
    height: TOGGLE_THUMB_SIZE,
    borderRadius: TOGGLE_THUMB_SIZE / 2,
    borderWidth: 3,
    backgroundColor: colors.femaleHome.disabledControl,
    borderColor: colors.femaleHome.callModeTrack,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbOn: {
    backgroundColor: colors.primary,
    borderColor: "#FFD6E8",
  },
  thumbDisabled: {
    backgroundColor: colors.femaleHome.disabledControl,
    borderColor: colors.femaleHome.callModeTrack,
  },
  hint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.3,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
    marginTop: 4,
    paddingHorizontal: 8,
  },
});
