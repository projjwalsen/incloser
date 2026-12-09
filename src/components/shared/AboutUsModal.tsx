import React from "react";
import { ScrollView, Text, View } from "react-native";
import { AppMenuShell, appMenuStyles as styles } from "./AppMenuShell";
import { ABOUT_US_POINTS } from "../../constants/legalContent";

type AboutUsModalProps = {
  visible: boolean;
  onClose: () => void;
};

export function AboutUsModal({ visible, onClose }: AboutUsModalProps) {
  return (
    <AppMenuShell visible={visible} title="About Us" onClose={onClose}>
      <ScrollView contentContainerStyle={styles.scrollBody}>
        <View style={styles.settingCard}>
          <Text style={styles.settingTitle}>Incloser</Text>
          <Text style={styles.settingBody}>
            Incloser connects people through trusted, secure and meaningful conversations.
          </Text>
        </View>
        {ABOUT_US_POINTS.map((item) => (
          <View key={item} style={styles.staticBulletRow}>
            <Text style={styles.staticBulletDot}>•</Text>
            <Text style={styles.staticBodyText}>{item}</Text>
          </View>
        ))}
      </ScrollView>
    </AppMenuShell>
  );
}
