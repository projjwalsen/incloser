import React from "react";
import { View, Text, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../../theme/colors";
import { typography } from "../../theme/typography";

export default function FemaleRequestsScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.root, { paddingTop: Math.max(insets.top, 16), paddingHorizontal: 20 }]}>
      <Text style={styles.title}>Female Home</Text>
      <Text style={styles.subtitle}>Requests</Text>
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Request history</Text>
        <Text style={styles.placeholder}>No requests yet — placeholder list will load from the API.</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background.white },
  title: { ...typography.display.small, fontSize: 24, marginBottom: 4 },
  subtitle: { ...typography.body.medium, color: colors.text.secondary, marginBottom: 20 },
  card: {
    backgroundColor: "#F9FAFB",
    borderRadius: 16,
    padding: 16,
  },
  cardTitle: { ...typography.body.medium, fontWeight: "600", marginBottom: 8 },
  placeholder: { ...typography.body.small, color: colors.text.secondary },
});
