import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Dimensions,
  Image,
  NativeSyntheticEvent,
  NativeScrollEvent,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { colors } from "../../theme/colors";
import { Pressable } from "../HapticPressable";
import type { FemaleNoticeItem } from "../../constants/femaleHomeContent";
import { resolveGrowthTipIcon } from "../../utils/growthTipIcons";
import { GrowthTipDetailModal } from "./GrowthTipDetailModal";

const SCREEN_WIDTH = Dimensions.get("window").width;
const CARD_WIDTH = SCREEN_WIDTH - 32;
const HOME_CARD_GAP = 12;
/** Slightly narrower so the next card peeks on the right. */
const HOME_CARD_WIDTH = SCREEN_WIDTH - 32 - 52;
const GROWTH_GREEN = "#059669";
const GROWTH_GREEN_LIGHT = "#D1FAE5";

type NoticeBoardCarouselProps = {
  items?: FemaleNoticeItem[];
  layout?: "default" | "home";
};

export function NoticeBoardCarousel({
  items = [],
  layout = "default",
}: NoticeBoardCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [detailItem, setDetailItem] = useState<FemaleNoticeItem | null>(null);
  const isHome = layout === "home";

  if (items.length === 0) return null;

  const openDetail = (item: FemaleNoticeItem) => setDetailItem(item);
  const closeDetail = () => setDetailItem(null);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const x = e.nativeEvent.contentOffset.x;
    const cardStep = (isHome ? HOME_CARD_WIDTH : CARD_WIDTH) + (isHome ? HOME_CARD_GAP : 12);
    const idx = Math.round(x / cardStep);
    setActiveIndex(Math.max(0, Math.min(items.length - 1, idx)));
  };

  const renderModal = (
    <GrowthTipDetailModal item={detailItem} visible={detailItem !== null} onClose={closeDetail} />
  );

  if (isHome) {
    return (
      <View style={styles.homeSection}>
        <View style={styles.homeHeader}>
          <View style={styles.homeHeaderLeft}>
            <Ionicons name="bulb-outline" size={18} color={GROWTH_GREEN} />
            <Text style={styles.homeHeaderTitle}>Growth Tips</Text>
          </View>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          decelerationRate="fast"
          snapToInterval={HOME_CARD_WIDTH + HOME_CARD_GAP}
          snapToAlignment="start"
          contentContainerStyle={styles.homeScrollContent}
        >
          {items.map((item) => {
            const iconName = resolveGrowthTipIcon(item.iconKey);
            const ctaLabel = item.cardCtaLabel?.trim() || "Learn more";
            return (
              <View key={item.id} style={[styles.homeCard, { width: HOME_CARD_WIDTH }]}>
                {item.imageUrl ? (
                  <Image source={{ uri: item.imageUrl }} style={styles.homeBannerImage} resizeMode="cover" />
                ) : (
                  <View style={[styles.homeIconWrap, { backgroundColor: `${item.accent}22` }]}>
                    <Ionicons name={iconName} size={22} color={item.accent} />
                  </View>
                )}
                <View style={styles.homeTextCol}>
                  <Text style={styles.homeCardTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  {item.subtitle ? (
                    <Text style={styles.homeCardSubtitle} numberOfLines={3}>
                      {item.subtitle}
                    </Text>
                  ) : null}
                </View>
                <Pressable style={styles.learnBtn} onPress={() => openDetail(item)}>
                  <Text style={styles.learnBtnText}>{ctaLabel}</Text>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
        <View style={styles.dotsRow}>
          {items.map((item, i) => (
            <View
              key={item.id}
              style={[styles.dot, i === activeIndex && styles.dotActive]}
            />
          ))}
        </View>
        {renderModal}
      </View>
    );
  }

  const compactWidth = Math.min(240, Dimensions.get("window").width * 0.62);

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>Notice board</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        decelerationRate="fast"
        snapToInterval={compactWidth + 12}
      >
        {items.map((item) => {
          const iconName = resolveGrowthTipIcon(item.iconKey);
          return (
            <Pressable
              key={item.id}
              style={[styles.card, { width: compactWidth, borderLeftColor: item.accent }]}
              onPress={() => openDetail(item)}
            >
              {item.imageUrl ? (
                <Image source={{ uri: item.imageUrl }} style={styles.bannerImage} resizeMode="cover" />
              ) : (
                <View style={[styles.iconWrap, { backgroundColor: `${item.accent}22` }]}>
                  <Ionicons name={iconName} size={20} color={item.accent} />
                </View>
              )}
              <View style={styles.textCol}>
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                {item.subtitle ? (
                  <Text style={styles.cardSubtitle} numberOfLines={2}>
                    {item.subtitle}
                  </Text>
                ) : null}
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.femaleHome.onSurfaceVariant}
              />
            </Pressable>
          );
        })}
      </ScrollView>
      {renderModal}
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
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 10,
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.femaleHome.outlineMuted,
    borderLeftWidth: 4,
    overflow: "hidden",
  },
  bannerImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  cardTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurface,
  },
  cardSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 15,
    color: colors.femaleHome.onSurfaceVariant,
  },
  homeSection: {
    marginTop: 14,
    gap: 10,
  },
  homeHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  homeHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  homeHeaderTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    color: colors.femaleHome.onSurface,
  },
  homeScrollContent: {
    gap: HOME_CARD_GAP,
    paddingRight: 4,
  },
  homeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "rgba(5, 150, 105, 0.12)",
  },
  homeBannerImage: {
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  homeIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: GROWTH_GREEN_LIGHT,
  },
  homeTextCol: {
    flex: 1,
    gap: 4,
  },
  homeCardTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 14,
    lineHeight: 18,
    color: colors.femaleHome.onSurface,
  },
  homeCardSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 15,
    color: colors.femaleHome.onSurfaceVariant,
  },
  learnBtn: {
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: GROWTH_GREEN,
  },
  learnBtnText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: colors.text.white,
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
    backgroundColor: GROWTH_GREEN,
  },
});