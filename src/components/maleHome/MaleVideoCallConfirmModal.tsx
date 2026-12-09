import React from "react";
import { View, Text, StyleSheet, Modal, Image, type ImageSourcePropType } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { formatRateInr } from "../../services/supabase/billing.service";
import { colors } from "../../theme/colors";
import { Pressable } from '../HapticPressable';

type MaleVideoCallConfirmModalProps = {
  visible: boolean;
  modelName: string;
  modelAvatar: ImageSourcePropType;
  pricePerMin?: number;
  onCancel: () => void;
  onConfirm: () => void;
};

export function MaleVideoCallConfirmModal({
  visible,
  modelName,
  modelAvatar,
  pricePerMin = 10,
  onCancel,
  onConfirm,
}: MaleVideoCallConfirmModalProps) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View style={styles.card}>
          <View style={styles.iconHeader}>
            <View style={styles.videoIconCircle}>
              <Ionicons name="videocam" size={28} color={colors.text.white} />
            </View>
          </View>

          <Text style={styles.title}>Start a video call?</Text>
          <Text style={styles.body}>
            You are about to request a video call with{" "}
            <Text style={styles.nameHighlight}>{modelName}</Text>. Video calls may use
            higher per-minute rates.
          </Text>

          <View style={styles.modelRow}>
            <Image source={modelAvatar} style={styles.avatar} resizeMode="cover" />
            <View style={styles.modelMeta}>
              <Text style={styles.modelName}>{modelName}</Text>
              <Text style={styles.rate}>₹{formatRateInr(pricePerMin)} / min (video)</Text>
            </View>
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={onCancel}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable style={styles.confirmBtn} onPress={onConfirm}>
              <Ionicons name="videocam" size={18} color={colors.text.white} />
              <Text style={styles.confirmText}>Start video call</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(22, 25, 38, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  card: {
    width: "100%",
    maxWidth: 343,
    backgroundColor: colors.callCommunication.whiteContainer,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    paddingHorizontal: 20,
    paddingTop: 28,
    paddingBottom: 24,
    gap: 16,
    alignItems: "center",
  },
  iconHeader: {
    alignItems: "center",
  },
  videoIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.callCommunication.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 20,
    lineHeight: 26,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
  },
  body: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
  },
  nameHighlight: {
    fontFamily: "Poppins_500Medium",
    color: colors.femaleHome.onSurface,
  },
  modelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    width: "100%",
    padding: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255, 79, 163, 0.08)",
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  modelMeta: {
    flex: 1,
    gap: 4,
  },
  modelName: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
  },
  rate: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 4,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.femaleHome.outlineMuted,
    alignItems: "center",
  },
  cancelText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 15,
    color: colors.femaleHome.onSurfaceVariant,
  },
  confirmBtn: {
    flex: 1.2,
    flexDirection: "row",
    gap: 6,
    paddingVertical: 14,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 15,
    color: colors.text.white,
  },
});
