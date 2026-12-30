import React from "react";
import { View, Text, StyleSheet, Modal, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Pressable } from "../HapticPressable";
import { colors } from "../../theme/colors";
import {
  MODEL_REVERIFICATION_MAILTO,
  MODEL_REVERIFICATION_SUPPORT_EMAIL,
} from "../../constants/modelSupport";

type Props = {
  visible: boolean;
  onDismiss: () => void;
};

export function FemaleAccountRejectedModal({ visible, onDismiss }: Props) {
  const openEmail = () => {
    void Linking.openURL(MODEL_REVERIFICATION_MAILTO);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.iconWrap}>
            <Ionicons name="close-circle" size={48} color="#DC2626" />
          </View>
          <Text style={styles.title}>Account not approved</Text>
          <Text style={styles.body}>
            Your account has been rejected by the system admin. You cannot go online or earn until
            reverification is complete.
          </Text>
          <Text style={styles.body}>
            Email us at{" "}
            <Text style={styles.email} onPress={openEmail}>
              {MODEL_REVERIFICATION_SUPPORT_EMAIL}
            </Text>{" "}
            for reverification.
          </Text>
          <Pressable style={styles.primaryBtn} onPress={openEmail}>
            <Text style={styles.primaryBtnText}>Contact support</Text>
          </Pressable>
          <Pressable style={styles.secondaryBtn} onPress={onDismiss}>
            <Text style={styles.secondaryBtnText}>I understand</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.55)",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    alignItems: "center",
  },
  iconWrap: {
    marginBottom: 12,
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
    marginBottom: 12,
  },
  body: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 21,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
    marginBottom: 10,
  },
  email: {
    fontFamily: "Poppins_600SemiBold",
    color: "#7C3AED",
  },
  primaryBtn: {
    marginTop: 16,
    width: "100%",
    backgroundColor: "#7C3AED",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  primaryBtnText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.text.white,
  },
  secondaryBtn: {
    marginTop: 10,
    paddingVertical: 10,
  },
  secondaryBtnText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.femaleHome.onSurfaceVariant,
  },
});