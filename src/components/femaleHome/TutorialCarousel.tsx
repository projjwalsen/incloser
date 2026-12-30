import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  Image,
  Alert,
  Linking,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";
import type { FemaleTutorialItem } from "../../constants/femaleHomeContent";

const CARD_WIDTH = Dimensions.get("window").width - 32;

type TutorialCarouselProps = {
  items?: FemaleTutorialItem[];
  layout?: "default" | "home";
};

function normalizeTutorialVideoUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function TutorialCarousel({
  items = [],
  layout = "default",
}: TutorialCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const isHome = layout === "home";

  if (items.length === 0) return null;

  const handlePress = async (item: FemaleTutorialItem) => {
    const url = item.videoUrl ? normalizeTutorialVideoUrl(item.videoUrl) : null;
    if (!url) {
      Alert.alert(
        item.title,
        "No video link is set yet. Add a YouTube URL in the admin panel under CMS → Model videos."
      );
      return;
    }
    try {
      const canOpen = await Linking.canOpenURL(url);
      if (!canOpen) {
        Alert.alert(item.title, "This video link cannot be opened on your device.");
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert(item.title, "Could not open the video link. Try again later.");
    }
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const idx = Math.round(x / (CARD_WIDTH + 12));
    setActiveIndex(Math.max(0, Math.min(items.length - 1, idx)));
  };

  if (isHome) {
    return (
      <View style={styles.homeSection}>
        <ScrollView
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          decelerationRate="fast"
          snapToInterval={CARD_WIDTH + 12}
          contentContainerStyle={styles.homeScrollContent}
        >
          {items.map((item) => (
            <Pressable key={item.id} style={styles.homeCard} onPress={() => handlePress(item)}>
              <View style={styles.homeCardInner}>
                <View style={styles.homeCardLeft}>
                  <View style={styles.homeTag}>
                    <Ionicons name="school-outline" size={14} color="#7C3AED" />
                    <Text style={styles.homeTagText}>Tutorial</Text>
                  </View>
                  <Text style={styles.homeTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <View style={styles.homeDurationRow}>
                    <Ionicons name="time-outline" size={12} color="#7C3AED" />
                    <Text style={styles.homeDuration}>2 min</Text>
                  </View>
                  <View style={styles.watchBtn}>
                    <Ionicons name="play" size={14} color={colors.text.white} />
                    <Text style={styles.watchBtnText}>Watch Now</Text>
                  </View>
                </View>
                <View style={styles.homeThumbWrap}>
                  {item.thumbnailUrl ? (
                    <Image source={{ uri: item.thumbnailUrl }} style={styles.homeThumb} resizeMode="cover" />
                  ) : (
                    <View style={styles.homeThumbPlaceholder}>
                      <Ionicons name="phone-portrait-outline" size={36} color="#C4B5FD" />
                    </View>
                  )}
                </View>
              </View>
            </Pressable>
          ))}
        </ScrollView>
        <View style={styles.dotsRow}>
          {items.map((item, i) => (
            <View
              key={item.id}
              style={[styles.dot, i === activeIndex && styles.dotActive]}
            />
          ))}
        </View>
      </View>
    );
  }

  const compactWidth = Math.min(200, Dimensions.get("window").width * 0.52);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Tutorial</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        decelerationRate="fast"
        snapToInterval={compactWidth + 12}
      >
        {items.map((item) => (
          <Pressable
            key={item.id}
            style={[styles.card, { width: compactWidth }]}
            onPress={() => handlePress(item)}
          >
            <View style={[styles.thumb, { width: compactWidth }]}>
              {item.thumbnailUrl ? (
                <Image
                  source={{ uri: item.thumbnailUrl }}
                  style={styles.thumbImage}
                  resizeMode="cover"
                />
              ) : null}
              <View style={styles.playCircle}>
                <Ionicons name="play" size={22} color={colors.text.white} />
              </View>
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {item.title}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    width: "100%",
    marginTop: 16,
    gap: 10,
  },
  sectionTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
  },
  scrollContent: {
    gap: 12,
    paddingRight: 4,
  },
  card: {
    gap: 8,
  },
  thumb: {
    height: 112,
    borderRadius: 10,
    backgroundColor: "rgba(66, 129, 202, 0.15)",
    borderWidth: 1,
    borderColor: colors.femaleHome.outlineMuted,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImage: {
    ...StyleSheet.absoluteFillObject,
  },
  playCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(66, 129, 202, 0.85)",
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 3,
    zIndex: 1,
  },
  cardTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurface,
  },
  homeSection: {
    marginTop: 14,
    gap: 10,
  },
  homeScrollContent: {
    gap: 12,
  },
  homeCard: {
    width: CARD_WIDTH,
    borderRadius: 18,
    backgroundColor: "#EDE9FE",
    overflow: "hidden",
  },
  homeCardInner: {
    flexDirection: "row",
    padding: 16,
    minHeight: 150,
    alignItems: "center",
  },
  homeCardLeft: {
    flex: 1,
    gap: 8,
    paddingRight: 8,
  },
  homeTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  homeTagText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 12,
    color: "#7C3AED",
  },
  homeTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
  },
  homeDurationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  homeDuration: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    color: "#7C3AED",
  },
  watchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#7C3AED",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginTop: 4,
  },
  watchBtnText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    color: colors.text.white,
  },
  homeThumbWrap: {
    width: 100,
    height: 110,
    alignItems: "center",
    justifyContent: "center",
  },
  homeThumb: {
    width: 90,
    height: 100,
    borderRadius: 12,
  },
  homeThumbPlaceholder: {
    width: 90,
    height: 100,
    borderRadius: 12,
    backgroundColor: "rgba(124, 58, 237, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D1D5DB",
  },
  dotActive: {
    width: 18,
    backgroundColor: "#7C3AED",
  },
});
