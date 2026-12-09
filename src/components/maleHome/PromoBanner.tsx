import React from "react";
import { View, Text, StyleSheet, Image } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { colors } from "../../theme/colors";
import { formatRateInr } from "../../services/supabase/billing.service";
import { Pressable } from "../HapticPressable";

interface PromoBannerProps {
  mode?: "voice" | "text";
  rateInrPerMin?: number;
  onPressRandom: () => void;
}

export default function PromoBanner({
  mode = "voice",
  rateInrPerMin,
  onPressRandom,
}: PromoBannerProps) {
  const isChat = mode === "text";
  const ctaLabel = isChat ? "Random Chat" : "Random Call";
  const rate = rateInrPerMin ?? (isChat ? 2 : 5);
  const rateLabel = `@ ₹${formatRateInr(rate)} / Min`;

  return (
    <View style={styles.container}>
      <View style={styles.contentRow}>
        <View style={styles.illustrationContainer}>
          <Image
            source={require("../../../assets/images/randomSection_img.png")}
            style={styles.illustration}
            resizeMode="contain"
          />
        </View>

        <View style={styles.textContainer}>
          <Text style={styles.titleLine1}>Stay Connected &</Text>
          <Text style={styles.titleLine2}>Make friends</Text>
          <Text style={styles.subtitle}>{rateLabel} Only!</Text>
        </View>

        <Pressable
          onPress={onPressRandom}
          style={({ pressed }) => [styles.buttonWrap, pressed && styles.buttonPressed]}
        >
          <LinearGradient
            colors={[colors.primary, colors.primaryDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.button}
          >
            <Text style={styles.buttonText} numberOfLines={1}>
              {ctaLabel}
            </Text>
            <Image
              source={require("../../../assets/images/random_icon.png")}
              style={styles.buttonIcon}
              resizeMode="contain"
            />
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.background.white,
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 12,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  contentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  illustrationContainer: {
    width: 48,
    height: 48,
    marginRight: 8,
    justifyContent: "center",
    alignItems: "center",
    flexShrink: 0,
  },
  illustration: {
    width: 48,
    height: 48,
  },
  textContainer: {
    flex: 1,
    justifyContent: "center",
    minWidth: 0,
    paddingRight: 6,
  },
  titleLine1: {
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 0.3,
    color: colors.femaleHome.logoBlue,
  },
  titleLine2: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.2,
    color: colors.femaleHome.logoPink,
    marginTop: 1,
  },
  subtitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 10,
    lineHeight: 14,
    letterSpacing: 0.3,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 1,
  },
  buttonWrap: {
    flexShrink: 0,
    minWidth: 118,
  },
  button: {
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 14,
    minHeight: 40,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  buttonPressed: {
    opacity: 0.88,
  },
  buttonText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.white,
    flexShrink: 0,
  },
  buttonIcon: {
    width: 14,
    height: 14,
    tintColor: colors.text.white,
    flexShrink: 0,
  },
});
