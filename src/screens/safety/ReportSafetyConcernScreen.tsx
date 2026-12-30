import React, { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useNavigation, useRoute } from "@react-navigation/native";
import type { RouteProp } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { AuthStackParamList } from "../../navigation/types";
import GradientBackground from "../../components/GradientBackground";
import { Pressable } from "../../components/HapticPressable";
import { colors } from "../../theme/colors";
import {
  SAFETY_REPORT_CATEGORIES,
  type SafetyReportCategory,
} from "../../constants/safetyReportCategories";
import { submitSafetyReport } from "../../services/supabase/safetyReports.service";

type Route = RouteProp<AuthStackParamList, "ReportSafetyConcern">;
type Nav = NativeStackNavigationProp<AuthStackParamList, "ReportSafetyConcern">;

export default function ReportSafetyConcernScreen() {
  const navigation = useNavigation<Nav>();
  const route = useRoute<Route>();
  const insets = useSafeAreaInsets();
  const submittedRef = useRef(false);

  const [category, setCategory] = useState<SafetyReportCategory | null>(null);
  const [description, setDescription] = useState("");
  const [referenceHint, setReferenceHint] = useState(
    route.params.reportedUserLabel?.trim() ?? ""
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successRef, setSuccessRef] = useState<string | null>(null);

  const descriptionValid = description.trim().length >= 10;

  const referenceLine = useMemo(() => {
    const parts: string[] = [];
    if (route.params.reportedUserId) parts.push(`User ID: ${route.params.reportedUserId}`);
    if (route.params.reportedContentId) {
      parts.push(`${route.params.reportedContentType ?? "Content"}: ${route.params.reportedContentId}`);
    }
    if (referenceHint.trim()) parts.push(`Note: ${referenceHint.trim()}`);
    return parts.join("\n");
  }, [route.params, referenceHint]);

  const onSubmit = async () => {
    if (submitting || submittedRef.current || successRef) return;
    if (!category) {
      setError("Select a report category.");
      return;
    }
    if (!descriptionValid) {
      setError("Describe what happened in at least 10 characters.");
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const fullDescription = referenceLine
        ? `${description.trim()}\n\n---\nContext:\n${referenceLine}`
        : description.trim();

      const result = await submitSafetyReport({
        category,
        description: fullDescription,
        reportedUserId: route.params.reportedUserId ?? null,
        reportedContentId: route.params.reportedContentId ?? null,
        reportedContentType: route.params.reportedContentType ?? null,
      });
      submittedRef.current = true;
      setSuccessRef(result.publicReference);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Submission failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (successRef) {
    return (
      <GradientBackground
        style={styles.root}
        gradientColors={[colors.gradient.femaleDashboard.start, colors.gradient.femaleDashboard.end]}
      >
        <View style={[styles.successWrap, { paddingTop: Math.max(insets.top, 40), paddingBottom: insets.bottom }]}>
          <Ionicons name="checkmark-circle" size={56} color={colors.primary} />
          <Text style={styles.successTitle}>Report received</Text>
          <Text style={styles.successBody}>
            Thank you. Our safety team will review this report. The other person was not notified.
          </Text>
          <Text style={styles.refLabel}>Reference ID</Text>
          <Text style={styles.refValue} selectable>
            {successRef}
          </Text>
          <Pressable style={styles.doneBtn} onPress={() => navigation.goBack()}>
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>
      </GradientBackground>
    );
  }

  return (
    <GradientBackground
      style={styles.root}
      gradientColors={[colors.gradient.femaleDashboard.start, colors.gradient.femaleDashboard.end]}
    >
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 8 : 0}
      >
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 12) }]}>
          <Pressable onPress={() => navigation.goBack()} style={styles.iconHit}>
            <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
          </Pressable>
          <Text style={styles.title}>Report a Safety Concern</Text>
          <View style={styles.iconHit} />
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 24) }]}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.lead}>
            Reports are confidential. The reported user will not be alerted.
          </Text>

          <Text style={styles.label}>Category</Text>
          {SAFETY_REPORT_CATEGORIES.map((item) => {
            const selected = category === item.value;
            return (
              <Pressable
                key={item.value}
                style={[styles.catRow, selected && styles.catRowSelected]}
                onPress={() => setCategory(item.value)}
              >
                <View style={styles.catText}>
                  <Text style={styles.catLabel}>{item.label}</Text>
                  <Text style={styles.catHint}>{item.hint}</Text>
                </View>
                {selected ? (
                  <Ionicons name="radio-button-on" size={22} color={colors.primary} />
                ) : (
                  <Ionicons name="radio-button-off" size={22} color={colors.femaleHome.onSurfaceVariant} />
                )}
              </Pressable>
            );
          })}

          <Text style={styles.label}>Describe what happened</Text>
          <TextInput
            style={styles.textArea}
            multiline
            textAlignVertical="top"
            placeholder="Include what occurred, when it happened, and any relevant details (minimum 10 characters)."
            placeholderTextColor={colors.femaleHome.onSurfaceVariant}
            value={description}
            onChangeText={setDescription}
            editable={!submitting}
            maxLength={4000}
            accessibilityLabel="Description of the incident"
          />

          <Text style={styles.label}>Optional — user or content reference</Text>
          <TextInput
            style={styles.input}
            placeholder="Profile name, chat, or call reference"
            placeholderTextColor={colors.femaleHome.onSurfaceVariant}
            value={referenceHint}
            onChangeText={setReferenceHint}
            editable={!submitting}
            maxLength={500}
          />

          {route.params.reportedUserLabel ? (
            <Text style={styles.prefill}>
              Reporting in context of: {route.params.reportedUserLabel}
            </Text>
          ) : null}

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <Pressable
            style={[styles.submitBtn, (submitting || !category) && styles.submitDisabled]}
            onPress={() => void onSubmit()}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.submitText}>Submit report</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  iconHit: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    color: colors.femaleHome.onSurface,
  },
  scroll: { paddingHorizontal: 20, paddingTop: 4 },
  lead: { fontSize: 13, color: colors.femaleHome.onSurfaceVariant, marginBottom: 16 },
  label: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.femaleHome.onSurface,
    marginBottom: 8,
    marginTop: 12,
  },
  catRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.88)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: "transparent",
  },
  catRowSelected: { borderColor: colors.primary },
  catText: { flex: 1, paddingRight: 8 },
  catLabel: { fontSize: 14, fontWeight: "600", color: colors.femaleHome.onSurface },
  catHint: { fontSize: 12, color: colors.femaleHome.onSurfaceVariant, marginTop: 2 },
  textArea: {
    minHeight: 120,
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: colors.femaleHome.onSurface,
  },
  input: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderRadius: 12,
    padding: 12,
    fontSize: 14,
    color: colors.femaleHome.onSurface,
  },
  prefill: { fontSize: 12, color: colors.primary, marginTop: 8 },
  error: { color: "#b91c1c", marginTop: 12, fontSize: 13 },
  submitBtn: {
    marginTop: 20,
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  submitDisabled: { opacity: 0.6 },
  submitText: { color: "#fff", fontWeight: "600", fontSize: 16 },
  successWrap: { flex: 1, alignItems: "center", paddingHorizontal: 28, justifyContent: "center" },
  successTitle: { fontSize: 22, fontWeight: "700", color: colors.femaleHome.onSurface, marginTop: 16 },
  successBody: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    color: colors.femaleHome.onSurfaceVariant,
    marginTop: 10,
  },
  refLabel: { marginTop: 24, fontSize: 12, color: colors.femaleHome.onSurfaceVariant },
  refValue: {
    fontSize: 18,
    fontWeight: "700",
    color: colors.femaleHome.onSurface,
    marginTop: 6,
    letterSpacing: 1,
  },
  doneBtn: {
    marginTop: 28,
    paddingHorizontal: 32,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: colors.primary,
  },
  doneBtnText: { color: "#fff", fontWeight: "600" },
});