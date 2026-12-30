import React from "react";
import {
  View,
  Text,
  StyleSheet,
  Modal,
  ScrollView,
  Linking,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { FemaleNoticeItem } from "../../constants/femaleHomeContent";
import { Pressable } from "../HapticPressable";
import { colors } from "../../theme/colors";
import { resolveGrowthTipIcon } from "../../utils/growthTipIcons";

type Props = {
  item: FemaleNoticeItem | null;
  visible: boolean;
  onClose: () => void;
};

export function GrowthTipDetailModal({ item, visible, onClose }: Props) {
  const [opening, setOpening] = React.useState(false);

  if (!item) return null;

  const iconName = resolveGrowthTipIcon(item.iconKey);
  const detailText =
    item.detailBody?.trim() ||
    item.subtitle?.trim() ||
    "More information will be available soon.";
  const hasExternalCta = Boolean(item.detailCtaUrl?.trim() && item.detailCtaLabel?.trim());

  const openExternal = async () => {
    const raw = item.detailCtaUrl?.trim();
    if (!raw) return;
    const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    setOpening(true);
    try {
      const can = await Linking.canOpenURL(url);
      if (can) await Linking.openURL(url);
    } finally {
      setOpening(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.iconRow}>
            {item.imageUrl ? null : (
              <View style={[styles.iconCircle, { backgroundColor: `${item.accent}22` }]}>
                <Ionicons name={iconName} size={26} color={item.accent} />
              </View>
            )}
            <Text style={styles.title}>{item.title}</Text>
          </View>
          <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
            <Text style={styles.body}>{detailText}</Text>
          </ScrollView>
          {hasExternalCta ? (
            <Pressable
              style={[styles.primaryBtn, { backgroundColor: item.accent }]}
              onPress={() => void openExternal()}
              disabled={opening}
            >
              {opening ? (
                <ActivityIndicator color={colors.text.white} />
              ) : (
                <Text style={styles.primaryBtnText}>{item.detailCtaLabel}</Text>
              )}
            </Pressable>
          ) : null}
          <Pressable style={styles.secondaryBtn} onPress={onClose}>
            <Text style={styles.secondaryBtnText}>Close</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 22,
    paddingTop: 20,
    paddingBottom: 28,
    maxHeight: "82%",
  },
  iconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    flex: 1,
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    lineHeight: 24,
    color: colors.femaleHome.onSurface,
  },
  scroll: {
    maxHeight: 280,
    marginBottom: 16,
  },
  body: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 22,
    color: colors.femaleHome.onSurfaceVariant,
  },
  primaryBtn: {
    backgroundColor: "#059669",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 8,
  },
  primaryBtnText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.text.white,
  },
  secondaryBtn: {
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryBtnText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.onSurfaceVariant,
  },
});