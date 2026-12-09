import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { colors } from "../../theme/colors";

export function SessionBillingBanner({ message }: { message: string }) {
  return (
    <View style={styles.wrap} pointerEvents="none">
      <Text style={styles.text}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: 16,
    right: 16,
    top: 100,
    zIndex: 20,
    backgroundColor: "rgba(180, 60, 60, 0.92)",
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  text: {
    fontFamily: "Poppins_500Medium",
    fontSize: 13,
    lineHeight: 18,
    color: colors.text.white,
    textAlign: "center",
  },
});
