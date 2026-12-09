import React, { useEffect, useState } from "react";
import { View, Text, Modal, ScrollView } from 'react-native';
import { Ionicons } from "@expo/vector-icons";
import { AppMenuShell, appMenuStyles as styles } from "./AppMenuShell";
import { colors } from "../../theme/colors";
import { LANGUAGES } from "../../constants/languages";
import { useOnboardingStore, type Language } from "../../store/onboardingStore";
import {
  getFemaleProfileByUserId,
  getMaleProfileByUserId,
  saveFemaleProfileLanguages,
  upsertMaleProfile,
} from "../../services/supabase/onboarding.service";
import { Pressable } from "../HapticPressable";

type LanguageSettingsModalProps = {
  visible: boolean;
  onClose: () => void;
  userId: string | null;
  mode: "male" | "female";
};

function languageDisplayName(id: Language | string | null): string {
  if (!id) return "Not set";
  const match = LANGUAGES.find((l) => l.id === id);
  return match?.nameEnglish ?? String(id);
}

export function LanguageSettingsModal({
  visible,
  onClose,
  userId,
  mode,
}: LanguageSettingsModalProps) {
  const isMale = mode === "male";
  const title = isMale ? "My language" : "My Languages";

  const {
    language,
    nickname,
    avatarId,
    secondaryLanguages,
    setLanguage,
    toggleSecondaryLanguage,
    clearSecondaryLanguages,
  } = useOnboardingStore();

  const [picker, setPicker] = useState<"none" | "primary" | "secondary">("none");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) {
      setPicker("none");
      return;
    }
    setError(null);
    if (!userId) return;

    let cancelled = false;
    (async () => {
      try {
        if (isMale) {
          const profile = await getMaleProfileByUserId(userId);
          if (cancelled || !profile?.primary_language) return;
          setLanguage(profile.primary_language as Language);
          return;
        }
        const profile = await getFemaleProfileByUserId(userId);
        if (cancelled || !profile) return;
        setLanguage((profile.primary_language as Language) ?? null);
        clearSecondaryLanguages();
        const dbSecondary = Array.isArray(profile.secondary_languages)
          ? profile.secondary_languages
          : [];
        dbSecondary.forEach((lang) => toggleSecondaryLanguage(lang as Language));
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : "Failed to load languages.");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    visible,
    userId,
    isMale,
    setLanguage,
    clearSecondaryLanguages,
    toggleSecondaryLanguage,
  ]);

  const handleSave = async () => {
    if (!userId || saving || !language) return;
    setSaving(true);
    setError(null);
    try {
      if (isMale) {
        await upsertMaleProfile({
          userId,
          nickname: nickname.trim() || "User",
          avatarId,
          primaryLanguage: language,
        });
      } else {
        await saveFemaleProfileLanguages(userId, language, secondaryLanguages as string[]);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to save languages.");
    } finally {
      setSaving(false);
    }
  };

  const secondarySummary = secondaryLanguages.length
    ? secondaryLanguages.map(languageDisplayName).join(", ")
    : "Not set";

  return (
    <>
      <AppMenuShell
        visible={visible}
        title={title}
        onClose={onClose}
        footer={
          <Pressable
            style={[styles.primaryButton, (!userId || saving || !language) && styles.primaryButtonDisabled]}
            onPress={() => void handleSave()}
            disabled={!userId || saving || !language}
          >
            <Text style={styles.primaryButtonText}>
              {saving ? "Saving..." : isMale ? "Save Language" : "Save Languages"}
            </Text>
          </Pressable>
        }
      >
        {error ? <Text style={styles.fieldErrorText}>{error}</Text> : null}

        <Pressable style={styles.langCard} onPress={() => setPicker("primary")}>
          <View>
            <Text style={styles.langLabel}>Primary language</Text>
            <Text style={styles.langValue}>{languageDisplayName(language)}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.femaleHome.onSurfaceVariant} />
        </Pressable>

        {!isMale ? (
          <Pressable style={styles.langCard} onPress={() => setPicker("secondary")}>
            <View>
              <Text style={styles.langLabel}>Secondary language</Text>
              <Text style={styles.langValue}>{secondarySummary}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.femaleHome.onSurfaceVariant} />
          </Pressable>
        ) : null}
      </AppMenuShell>

      <Modal
        visible={picker !== "none"}
        transparent
        animationType="fade"
        onRequestClose={() => setPicker("none")}
      >
        <View style={styles.popupBackdrop}>
          <View style={styles.pickerCard}>
            <Text style={styles.popupTitle}>
              {picker === "primary" ? "Select primary language" : "Select secondary languages"}
            </Text>
            <ScrollView style={{ maxHeight: 280 }} contentContainerStyle={{ gap: 8 }}>
              {LANGUAGES.map((lang) => {
                const selected =
                  picker === "primary"
                    ? language === lang.id
                    : secondaryLanguages.includes(lang.id as Language);
                return (
                  <Pressable
                    key={lang.id}
                    style={[styles.pickerRow, selected && styles.pickerRowSelected]}
                    onPress={() => {
                      if (picker === "primary") {
                        setLanguage(lang.id as Language);
                      } else {
                        toggleSecondaryLanguage(lang.id as Language);
                      }
                    }}
                  >
                    <Text style={styles.pickerRowText}>{lang.nameEnglish}</Text>
                    {selected ? (
                      <Ionicons name="checkmark" size={18} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable onPress={() => setPicker("none")} style={styles.popupButton}>
              <Text style={styles.popupButtonText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
}
