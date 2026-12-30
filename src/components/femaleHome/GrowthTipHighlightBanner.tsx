import React, { useState } from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { FemaleNoticeItem } from "../../constants/femaleHomeContent";
import { Pressable } from "../HapticPressable";
import { colors } from "../../theme/colors";
import { resolveGrowthTipIcon } from "../../utils/growthTipIcons";
import { GrowthTipDetailModal } from "./GrowthTipDetailModal";

type Props = {
  item: FemaleNoticeItem;
};

/** Full-width CMS banner (e.g. Join WhatsApp community). */
export function GrowthTipHighlightBanner({ item }: Props) {
  const [detailOpen, setDetailOpen] = useState(false);
  const iconName = resolveGrowthTipIcon(item.iconKey);
  const isWhatsApp = iconName === "logo-whatsapp" || item.iconKey === "logo-whatsapp";
  const bg = isWhatsApp ? "#DCFCE7" : "#ECFDF5";
  const border = isWhatsApp ? "rgba(37, 211, 102, 0.35)" : "rgba(5, 150, 105, 0.2)";

  const open = () => setDetailOpen(true);
  const cta = item.cardCtaLabel?.trim() || "Learn more";

  return (
    <>
      <Pressable style={[styles.wrap, { backgroundColor: bg, borderColor: border }]} onPress={open}>
        <View style={styles.row}>
          {item.imageUrl ? (
            <Image source={{ uri: item.imageUrl }} style={styles.thumb} />
          ) : (
            <View style={[styles.iconWrap, isWhatsApp && styles.iconWhatsApp]}>
              <Ionicons name={iconName} size={28} color={isWhatsApp ? "#128C7E" : "#059669"} />
            </View>
          )}
          <View style={styles.textCol}>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            {item.subtitle ? (
              <Text style={styles.subtitle} numberOfLines={2}>
                {item.subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable style={[styles.cta, isWhatsApp && styles.ctaWhatsApp]} onPress={open}>
            <Text style={styles.ctaText}>{cta}</Text>
          </Pressable>
        </View>
      </Pressable>
      <GrowthTipDetailModal item={item} visible={detailOpen} onClose={() => setDetailOpen(false)} />
    </>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 12,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  thumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
  },
  iconWrap: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "rgba(5, 150, 105, 0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  iconWhatsApp: {
    backgroundColor: "rgba(37, 211, 102, 0.15)",
  },
  textCol: {
    flex: 1,
    gap: 4,
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.femaleHome.onSurface,
  },
  subtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
  },
  cta: {
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#059669",
  },
  ctaWhatsApp: {
    backgroundColor: "#25D366",
  },
  ctaText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 11,
    color: colors.text.white,
  },
});