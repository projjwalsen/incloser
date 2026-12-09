import React, { useEffect, useRef, useState } from "react";
import { View, Text, StyleSheet, Modal, Animated, PanResponder, type LayoutChangeEvent } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from '../HapticPressable';
import { hapticModeSwitch } from "../../utils/haptics";

const THUMB_SIZE = 46;
const TRACK_PADDING = 4;

type VideoSwitchOnlineModalProps = {
  visible: boolean;
  onClose: () => void;
  onConfirm: (videoSwitchEnabled: boolean) => void;
};

export function VideoSwitchOnlineModal({
  visible,
  onClose,
  onConfirm,
}: VideoSwitchOnlineModalProps) {
  const slide = useRef(new Animated.Value(0)).current;
  const slideRef = useRef(0);
  const lastVideoEnabledRef = useRef(false);
  const maxTranslateRef = useRef(170);
  const [maxTranslate, setMaxTranslate] = useState(170);

  const setSlideValue = (value: number, animate = false, fromUser = false) => {
    const clamped = Math.min(1, Math.max(0, value));
    const nextVideo = clamped >= 0.5;
    if (fromUser && nextVideo !== lastVideoEnabledRef.current) {
      hapticModeSwitch();
    }
    lastVideoEnabledRef.current = nextVideo;
    slideRef.current = clamped;
    if (animate) {
      Animated.spring(slide, {
        toValue: clamped,
        useNativeDriver: true,
        friction: 8,
        tension: 80,
      }).start();
    } else {
      slide.setValue(clamped);
    }
  };

  useEffect(() => {
    if (!visible) {
      lastVideoEnabledRef.current = false;
      setSlideValue(0);
    }
  }, [visible]);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        slide.stopAnimation((v) => {
          slideRef.current = typeof v === "number" ? v : slideRef.current;
        });
      },
      onPanResponderMove: (_, gesture) => {
        const max = maxTranslateRef.current;
        const next = slideRef.current + gesture.dx / max;
        setSlideValue(next);
      },
      onPanResponderRelease: () => {
        setSlideValue(slideRef.current >= 0.5 ? 1 : 0, true, true);
      },
      onPanResponderTerminate: () => {
        setSlideValue(slideRef.current >= 0.5 ? 1 : 0, true, true);
      },
    })
  ).current;

  const thumbTranslateX = slide.interpolate({
    inputRange: [0, 1],
    outputRange: [TRACK_PADDING, maxTranslate + TRACK_PADDING],
  });

  const callIconOpacity = slide.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [1, 0.35, 0.35],
  });
  const videoIconOpacity = slide.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.35, 0.35, 1],
  });

  const [videoEnabled, setVideoEnabled] = useState(false);

  useEffect(() => {
    const id = slide.addListener(({ value }) => {
      setVideoEnabled(value >= 0.5);
    });
    return () => slide.removeListener(id);
  }, [slide]);

  const modeLabel = videoEnabled ? "Video Mode" : "Call Mode";
  const modeIcon = videoEnabled ? "videocam" : "call";

  const onTrackLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > THUMB_SIZE) {
      const nextMax = w - THUMB_SIZE - TRACK_PADDING * 2;
      maxTranslateRef.current = nextMax;
      setMaxTranslate(nextMax);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.card}>
          <View style={styles.sliderSection}>
            <View
              style={styles.modeTrack}
              onLayout={onTrackLayout}
              {...panResponder.panHandlers}
            >
              <View style={styles.trackInner} pointerEvents="none">
                <Animated.View style={[styles.staticIcon, { opacity: callIconOpacity }]}>
                  <Ionicons name="call" size={22} color={colors.femaleHome.onSurfaceVariant} />
                </Animated.View>
                <View style={styles.chevronGroup}>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.femaleHome.disabledControl}
                  />
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.femaleHome.disabledControl}
                    style={styles.chevronMid}
                  />
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.femaleHome.disabledControl}
                  />
                </View>
                <Animated.View style={[styles.staticIcon, { opacity: videoIconOpacity }]}>
                  <Ionicons name="videocam" size={22} color={colors.femaleHome.onSurfaceVariant} />
                </Animated.View>
              </View>
              <Animated.View
                style={[styles.thumb, { transform: [{ translateX: thumbTranslateX }] }]}
              >
                <Ionicons
                  name={videoEnabled ? "videocam" : "call"}
                  size={22}
                  color={colors.text.white}
                />
              </Animated.View>
            </View>

            <View style={styles.modeLabels}>
              <Pressable onPress={() => setSlideValue(0, true, true)} hitSlop={12}>
                <Text style={[styles.modeHint, !videoEnabled && styles.modeHintActive]}>Audio</Text>
              </Pressable>
              <Pressable onPress={() => setSlideValue(1, true, true)} hitSlop={12}>
                <Text style={[styles.modeHint, videoEnabled && styles.modeHintActive]}>Video</Text>
              </Pressable>
            </View>
          </View>

          <Text style={styles.title}>Go Online with switching option</Text>
          <Text style={styles.body}>
            When friends switch from voice to video, your call will automatically switch too.
            You&apos;ll also earn more with video call rates.
          </Text>

          <Text style={styles.goOnlineLabel}>Go Online in</Text>
          <Pressable
            style={styles.modeButton}
            onPress={() => onConfirm(videoEnabled)}
          >
            <View style={styles.modeButtonIcon}>
              <Ionicons name={modeIcon} size={22} color={colors.text.white} />
            </View>
            <View style={styles.modeButtonTextWrap}>
              <Text style={styles.modeButtonText}>{modeLabel}</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(50, 44, 44, 0.35)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    maxWidth: 343,
    backgroundColor: colors.callCommunication.whiteContainer,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 36,
    gap: 32,
    alignItems: "center",
  },
  sliderSection: {
    width: "100%",
    alignItems: "center",
    gap: 10,
  },
  modeTrack: {
    width: 220,
    height: THUMB_SIZE + TRACK_PADDING * 2,
    backgroundColor: "#CBCBCB",
    borderRadius: 100,
    paddingHorizontal: TRACK_PADDING,
    position: "relative",
    justifyContent: "center",
  },
  trackInner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 2,
  },
  staticIcon: {
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    alignItems: "center",
    justifyContent: "center",
  },
  chevronGroup: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 4,
    zIndex: 1,
  },
  chevronMid: {
    marginHorizontal: -6,
  },
  thumb: {
    position: "absolute",
    left: 0,
    top: TRACK_PADDING,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: "#F6F6F8",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 3,
    elevation: 4,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
  },
  modeLabels: {
    width: 220,
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  modeHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
  },
  modeHintActive: {
    fontFamily: "Poppins_500Medium",
    color: colors.primary,
  },
  title: {
    fontFamily: "Poppins_400Regular",
    fontSize: 16,
    lineHeight: 18,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
  },
  body: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
    maxWidth: 290,
  },
  goOnlineLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  modeButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 16,
  },
  modeButtonIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: "#F6F6F8",
    alignItems: "center",
    justifyContent: "center",
    marginRight: -16,
    zIndex: 2,
  },
  modeButtonTextWrap: {
    backgroundColor: colors.primary,
    paddingLeft: 30,
    paddingRight: 16,
    paddingVertical: 8,
    borderTopRightRadius: 50,
    borderBottomRightRadius: 50,
    minHeight: 46,
    justifyContent: "center",
  },
  modeButtonText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.text.white,
  },
});
