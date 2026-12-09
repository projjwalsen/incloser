import React, { useMemo } from "react";
import { ScrollView, Text, View } from "react-native";
import { AppMenuShell, appMenuStyles as styles } from "./AppMenuShell";
import {
  FAQS,
  PRIVACY_CONTENT,
  REFUND_CONTENT,
  TERMS_CONTENT,
  type LegalScreen,
} from "../../constants/legalContent";

type LegalInfoModalProps = {
  visible: boolean;
  screen: LegalScreen | null;
  onClose: () => void;
};

export function LegalInfoModal({ visible, screen, onClose }: LegalInfoModalProps) {
  const title = useMemo(() => {
    if (screen === "terms") return "Terms & Conditions";
    if (screen === "privacy") return "Privacy Policy";
    if (screen === "refund") return "Refund Policy";
    if (screen === "faq") return "FAQ's";
    return "";
  }, [screen]);

  const paragraphs = useMemo(() => {
    if (screen === "terms") return TERMS_CONTENT;
    if (screen === "privacy") return PRIVACY_CONTENT;
    if (screen === "refund") return REFUND_CONTENT;
    return [];
  }, [screen]);

  if (!screen) return null;

  return (
    <AppMenuShell visible={visible} title={title} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.scrollBody}>
        {screen === "faq"
          ? FAQS.map((item) => (
              <View key={item.question} style={styles.staticCard}>
                <Text style={styles.staticCardTitle}>{item.question}</Text>
                <Text style={styles.staticBodyText}>{item.answer}</Text>
              </View>
            ))
          : paragraphs.map((item) => (
              <View key={item} style={styles.staticBulletRow}>
                <Text style={styles.staticBulletDot}>•</Text>
                <Text style={styles.staticBodyText}>{item}</Text>
              </View>
            ))}
      </ScrollView>
    </AppMenuShell>
  );
}
