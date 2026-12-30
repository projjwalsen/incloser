import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { View, Text, StyleSheet, Image, ScrollView, Platform, Modal, TextInput, Animated, Easing, Dimensions, Alert, ActivityIndicator } from 'react-native';
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons, MaterialIcons, Feather } from "@expo/vector-icons";

import GradientBackground from "../../components/GradientBackground";
import { colors } from "../../theme/colors";
import { useOnboardingStore } from "../../store/onboardingStore";
import { FEMALE_AVATARS } from "../../constants/avatarsFemale";
import { clearLocalUserSession } from "../../services/supabase/session.service";
import { useAuthStore } from "../../store/authStore";
import {
  getFemaleProfileByUserId,
  saveFemaleProfileInterests,
  saveFemaleProfileUpiDetails,
} from "../../services/supabase/onboarding.service";
import {
  getFemaleVerificationStatus,
  type FemaleVerificationSnapshot,
} from "../../services/supabase/femaleVerification.service";
import { OnlineModeToggleSlider } from "../../components/femaleHome/OnlineModeToggleSlider";
import { FemaleTopHeader } from "../../components/femaleHome/FemaleTopHeader";
import { FemaleAccountRejectedModal } from "../../components/femaleHome/FemaleAccountRejectedModal";
import { TutorialCarousel } from "../../components/femaleHome/TutorialCarousel";
import { NoticeBoardCarousel } from "../../components/femaleHome/NoticeBoardCarousel";
import { GrowthTipHighlightBanner } from "../../components/femaleHome/GrowthTipHighlightBanner";
import { splitFemaleNotices } from "../../constants/femaleHomeContent";
import { FemaleHomeStatsRow } from "../../components/femaleHome/FemaleHomeStatsRow";
import { FemaleLevelProgressCard } from "../../components/femaleHome/FemaleLevelProgressCard";
import { FemaleEarningsTrendCard } from "../../components/femaleHome/FemaleEarningsTrendCard";
import { FemaleEarningsWalletTab } from "../../components/femaleHome/FemaleEarningsWalletTab";
import { FemaleSessionHistoryTab } from "../../components/femaleHome/FemaleSessionHistoryTab";
import { VideoSwitchOnlineModal } from "../../components/femaleHome/VideoSwitchOnlineModal";
import { WithdrawalRequestModal } from "../../components/femaleHome/WithdrawalRequestModal";
import { AboutUsModal } from "../../components/shared/AboutUsModal";
import { LegalInfoModal } from "../../components/shared/LegalInfoModal";
import { LanguageSettingsModal } from "../../components/shared/LanguageSettingsModal";
import type { LegalScreen } from "../../constants/legalContent";
import { useFemaleCallStore } from "../../store/femaleCallStore";
import { useFemaleChatStore } from "../../store/femaleChatStore";
import {
  refreshCallTabPermissions,
  requestCameraPermission,
} from "../../services/callPermissions.service";
import {
  MODEL_ONLINE_STATUS,
  getFemaleOnlineStatus,
  isVoiceOnlineStatus,
  updateFemaleOnlineStatus,
  type ModelOnlineStatus,
} from "../../services/supabase/femaleOnlineStatus.service";
import {
  setModelOfflineFromApp,
  touchModelOnlineHeartbeat,
} from "../../services/supabase/femalePresence.service";
import type { AuthStackParamList } from "../../navigation/types";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { openContactUs, rateApp, shareApp } from "../../utils/maleMenuActions";
import { navigateAuthStack } from "../../navigation/navigateAuthStack";
import { hapticOnlineModeEnabled } from "../../utils/haptics";
import { Pressable } from '../../components/HapticPressable';
import {
  fetchModelLedgerSummary,
  listModelLedger,
  type ModelLedgerItem,
  type ModelLedgerSummary,
} from "../../services/supabase/walletHistory.service";
import {
  modelLedgerLineMeta,
  modelLedgerLineTitle,
} from "../../utils/modelLedgerDisplay";
import {
  formatLedgerDate,
  formatSessionTime,
} from "../../utils/sessionDisplay";
import { useFemaleHomeCms } from "../../hooks/useFemaleHomeCms";
import { useFemaleHomeStats } from "../../hooks/useFemaleHomeStats";
import { useFemaleModelTier } from "../../hooks/useFemaleModelTier";
import { FemaleTierProgressModal } from "../../components/femaleHome/FemaleTierProgressModal";
import { useBillingSettings } from "../../hooks/useBillingSettings";

type HomeTab = "chat" | "call" | "wallet" | "history";
function VerificationStatusCard({
  verification,
}: {
  verification: FemaleVerificationSnapshot | null;
}) {
  if (verification?.isFullyVerified) {
    return null;
  }

  if (verification?.isRejected) {
    return (
      <View style={[styles.glassCard, styles.verifyCard, styles.verifyCardRejected]}>
        <View style={styles.verifyLeft}>
          <View style={[styles.verifyIconWrap, styles.verifyIconWrapRejected]}>
            <Ionicons name="close-circle-outline" size={28} color="#DC2626" />
          </View>
          <View style={styles.verifyTextCol}>
            <Text style={styles.verifyTitle}>Account rejected</Text>
            <Text style={styles.verifySubtitle}>
              Contact support@incloser.in for reverification. You cannot go online until approved.
            </Text>
          </View>
        </View>
      </View>
    );
  }

  if (verification?.isPendingReview) {
    return (
      <View style={[styles.glassCard, styles.verifyCard]}>
        <View style={styles.verifyLeft}>
          <View style={[styles.verifyIconWrap, styles.verifyIconWrapPending]}>
            <Ionicons name="timer-outline" size={28} color="#FB8100" />
          </View>
          <View>
            <Text style={styles.verifyTitle}>Verification is in Progress</Text>
            <Text style={styles.verifySubtitle}>This may typically take 24 hours</Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.glassCard, styles.verifyCard]}>
      <View style={styles.verifyLeft}>
        <View style={styles.verifyIconWrap}>
          <MaterialIcons name="verified" size={28} color={colors.text.white} />
        </View>
        <View>
          <Text style={styles.verifyTitle}>Verification Needed</Text>
          <Text style={styles.verifySubtitle}>This may typically take only 2 mins</Text>
        </View>
      </View>
      <Ionicons name="chevron-forward" size={22} color={colors.femaleHome.chevron} />
    </View>
  );
}

const MOCK_AVATAR_URI =
  "https://www.figma.com/api/mcp/asset/f8a5bfbf-bcb4-461c-805a-4a37cd7ac24e";

const SIDE_MENU_ITEMS: Array<{
  key: string;
  label: string;
  icon: React.ComponentProps<typeof Feather>["name"];
  value?: string;
  valueColor?: string;
}> = [
  { key: "upi", label: "UPI Details", icon: "credit-card" },
  { key: "ledger", label: "Ledger", icon: "book-open" },
  { key: "interests", label: "My interests", icon: "grid" },
  {
    key: "language",
    label: "My Languages",
    icon: "globe",
  },
  { key: "helpSafety", label: "Help & Safety", icon: "shield" },
  { key: "contact", label: "Contact Us", icon: "mail" },
  { key: "share", label: "Share App", icon: "share-2" },
  { key: "rate", label: "Love Friends? Rate us", icon: "star" },
  { key: "about", label: "About Us", icon: "info" },
];

function SideMenu({
  visible,
  onClose,
  onUpiPress,
  onLedgerPress,
  onInterestsPress,
  onLanguagesPress,
  onAboutPress,
  onSettingsPress,
  onHelpSafetyPress,
  onContactPress,
  onSharePress,
  onRatePress,
  languageSummary,
  interestsSummary,
  avatarSource,
  nickname,
  verification,
}: {
  visible: boolean;
  onClose: () => void;
  onUpiPress: () => void;
  onLedgerPress: () => void;
  onInterestsPress: () => void;
  onLanguagesPress: () => void;
  onAboutPress: () => void;
  onSettingsPress: () => void;
  onHelpSafetyPress: () => void;
  onContactPress: () => void;
  onSharePress: () => void;
  onRatePress: () => void;
  languageSummary: string;
  interestsSummary: string;
  avatarSource: any;
  nickname: string;
  verification: FemaleVerificationSnapshot | null;
}) {
  const insets = useSafeAreaInsets();
  const screenWidth = Dimensions.get("window").width;
  const translateX = useRef(new Animated.Value(-screenWidth)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    translateX.setValue(-screenWidth);
    backdropOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdropOpacity, screenWidth, translateX, visible]);

  const closeWithAnimation = () => {
    Animated.parallel([
      Animated.timing(translateX, {
        toValue: -screenWidth,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) onClose();
    });
  };

  const onMenuItemPress = (key: string) => {
    if (key === "upi") {
      closeWithAnimation();
      setTimeout(onUpiPress, 180);
      return;
    }
    if (key === "language") {
      closeWithAnimation();
      setTimeout(onLanguagesPress, 180);
      return;
    }
    if (key === "ledger") {
      closeWithAnimation();
      setTimeout(onLedgerPress, 180);
      return;
    }
    if (key === "interests") {
      closeWithAnimation();
      setTimeout(onInterestsPress, 180);
      return;
    }
    if (key === "about") {
      closeWithAnimation();
      setTimeout(onAboutPress, 180);
      return;
    }
    if (key === "helpSafety") {
      closeWithAnimation();
      setTimeout(onHelpSafetyPress, 180);
      return;
    }
    if (key === "contact") {
      closeWithAnimation();
      setTimeout(onContactPress, 180);
      return;
    }
    if (key === "share") {
      closeWithAnimation();
      setTimeout(() => void onSharePress(), 180);
      return;
    }
    if (key === "rate") {
      closeWithAnimation();
      setTimeout(onRatePress, 180);
      return;
    }
    closeWithAnimation();
  };

  return (
    <Modal visible={visible} animationType="none" transparent onRequestClose={closeWithAnimation}>
      <Animated.View style={[styles.menuBackdrop, { opacity: backdropOpacity }]}>
        <Pressable style={styles.menuBackdropPressable} onPress={closeWithAnimation} />
      </Animated.View>
      <Animated.View
        style={[
          styles.menuPanel,
          {
            width: screenWidth,
            transform: [{ translateX }],
            paddingTop: Math.max(insets.top, 12),
          },
        ]}
      >
        <GradientBackground
          style={styles.root}
          gradientColors={[
            colors.gradient.femaleDashboard.start,
            colors.gradient.femaleDashboard.end,
          ]}
        >
          <View style={styles.menuScreen}>
          <View style={styles.menuTopBar}>
            <Pressable onPress={closeWithAnimation} style={styles.menuIcon}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <Pressable
              style={styles.menuIcon}
              onPress={() => {
                closeWithAnimation();
                setTimeout(onSettingsPress, 180);
              }}
            >
              <Ionicons name="settings-outline" size={20} color={colors.femaleHome.onSurface} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.menuScroll}>
            <View style={styles.profileRow}>
              <Image source={avatarSource} style={styles.profileAvatar} />
              <View style={styles.profileTextWrap}>
                <View style={styles.profileNameRow}>
                  <Text style={styles.profileName}>{nickname || "Ankita"}</Text>
                  <Ionicons
                    name="chevron-forward"
                    size={20}
                    color={colors.femaleHome.onSurface}
                  />
                </View>
                <Text style={styles.memberSince}>Member since 04 October, 2025</Text>
              </View>
            </View>

            <VerificationStatusCard verification={verification} />

            <View style={styles.talkTime}>
              <Text style={styles.talkTimeLabel}>Total Talk time</Text>
              <Text style={styles.talkTimeValue}>0.0 mins</Text>
            </View>

            {SIDE_MENU_ITEMS.map((item) => (
              <Pressable key={item.key} style={styles.menuItem} onPress={() => onMenuItemPress(item.key)}>
                <View style={styles.menuItemLeft}>
                  <Feather name={item.icon} size={18} color={colors.femaleHome.onSurface} />
                  <Text style={styles.menuItemLabel}>{item.label}</Text>
                </View>
                {item.key === "language" ? (
                  <Text style={[styles.menuItemValue, { color: colors.primary }]}>
                    {languageSummary}
                  </Text>
                ) : item.key === "interests" ? (
                  <Text style={[styles.menuItemValue, { color: colors.primary }]}>
                    {interestsSummary}
                  </Text>
                ) : item.value ? (
                  <Text
                    style={[
                      styles.menuItemValue,
                      item.valueColor ? { color: item.valueColor } : null,
                    ]}
                  >
                    {item.value}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </ScrollView>

          <View style={styles.safeFooter}>
            <Ionicons
              name="shield-checkmark"
              size={16}
              color={colors.femaleHome.specialGreen}
            />
            <Text style={styles.safeFooterText}>100% Safe , Secure and Private</Text>
          </View>
        </View>
        </GradientBackground>
      </Animated.View>
    </Modal>
  );
}

function UpiDetailsModal({
  visible,
  onClose,
  userId,
}: {
  visible: boolean;
  onClose: () => void;
  userId: string | null;
}) {
  const insets = useSafeAreaInsets();
  const [upiId, setUpiId] = useState("");
  const [pan, setPan] = useState("");
  const [panName, setPanName] = useState("");
  const [successVisible, setSuccessVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const cleanedUpi = upiId.trim().toLowerCase();
  const cleanedPan = pan.trim().toUpperCase();
  const cleanedName = panName.trim().replace(/\s+/g, " ");

  const isUpiValid = /^[a-z0-9._-]{2,}@[a-z0-9.-]{2,}$/i.test(cleanedUpi);
  const isPanValid = /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(cleanedPan);
  const isPanNameValid = /^[A-Za-z][A-Za-z .'-]{2,}$/.test(cleanedName);

  const hasUpiError = cleanedUpi.length > 0 && !isUpiValid;
  const hasPanError = cleanedPan.length > 0 && !isPanValid;
  const hasNameError = cleanedName.length > 0 && !isPanNameValid;
  const canSave = isUpiValid && isPanValid && isPanNameValid;

  useEffect(() => {
    if (!visible || !userId) return;
    let cancelled = false;

    (async () => {
      try {
        setLoadError(null);
        const profile = await getFemaleProfileByUserId(userId);
        if (cancelled || !profile) return;
        setUpiId(profile.upi_id ?? "");
        setPan(profile.pan_number ?? "");
        setPanName(profile.pan_name ?? "");
      } catch (e) {
        if (!cancelled) {
          const message = e instanceof Error ? e.message : "Failed to load UPI details.";
          setLoadError(message);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [visible, userId]);

  const closeAll = () => {
    setSuccessVisible(false);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <GradientBackground
        style={styles.root}
        gradientColors={[
          colors.gradient.femaleDashboard.start,
          colors.gradient.femaleDashboard.end,
        ]}
      >
        <View style={[styles.formScreen, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.formHeader}>
            <Pressable onPress={onClose} style={styles.menuIcon}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <Text style={styles.formTitle}>UPI Details</Text>
            <View style={styles.menuIcon} />
          </View>

          <View style={styles.formBody}>
            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Your UPI ID</Text>
              <TextInput
                value={upiId}
                onChangeText={setUpiId}
                placeholder="name@bank"
                placeholderTextColor={colors.femaleHome.onSurfaceVariant}
                autoCapitalize="none"
                style={[
                  styles.formInput,
                  hasUpiError ? styles.formInputError : null,
                  isUpiValid ? styles.formInputValid : null,
                ]}
              />
              <Text style={styles.fieldHint}>
                {hasUpiError ? "Use format like ankita5412@ybl or name@oksbi" : "Format: username@bank"}
              </Text>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Your PAN</Text>
              <TextInput
                value={pan}
                onChangeText={(txt) => setPan(txt.toUpperCase())}
                placeholder="ABCDE1234F"
                placeholderTextColor={colors.femaleHome.onSurfaceVariant}
                autoCapitalize="characters"
                maxLength={10}
                style={[
                  styles.formInput,
                  hasPanError ? styles.formInputError : null,
                  isPanValid ? styles.formInputValid : null,
                ]}
              />
              <Text style={styles.fieldHint}>
                {hasPanError ? "PAN should be in format: ABCDE1234F" : "Format: ABCDE1234F"}
              </Text>
            </View>

            <View style={styles.fieldBlock}>
              <Text style={styles.fieldLabel}>Your Name (as per PAN card)</Text>
              <TextInput
                value={panName}
                onChangeText={setPanName}
                placeholder="First Name Last Name"
                placeholderTextColor={colors.femaleHome.onSurfaceVariant}
                style={[
                  styles.formInput,
                  hasNameError ? styles.formInputError : null,
                  isPanNameValid ? styles.formInputValid : null,
                ]}
              />
              <Text style={styles.fieldHint}>
                {hasNameError
                  ? "Name should contain only letters and spaces"
                  : "Enter full name as per PAN card"}
              </Text>
            </View>

            {loadError ? <Text style={styles.fieldErrorText}>{loadError}</Text> : null}
            <Text style={styles.safeHelper}>Your details will be 100% safe with us</Text>
          </View>

          <View style={styles.formFooter}>
            <Text style={styles.footerHint}>You cannot edit your details once submitted</Text>
            <Pressable
              onPress={async () => {
                if (!canSave || !userId || saving) return;
                try {
                  setSaving(true);
                  await saveFemaleProfileUpiDetails({
                    userId,
                    upiId: cleanedUpi,
                    panNumber: cleanedPan,
                    panName: cleanedName,
                  });
                  setSuccessVisible(true);
                } catch (e) {
                  const message = e instanceof Error ? e.message : "Failed to save UPI details.";
                  setLoadError(message);
                } finally {
                  setSaving(false);
                }
              }}
              disabled={!canSave || !userId || saving}
              style={[
                styles.saveButton,
                (!canSave || !userId || saving) && styles.saveButtonDisabled,
              ]}
            >
              <Text style={styles.saveButtonText}>{saving ? "Saving..." : "Save"}</Text>
            </Pressable>
          </View>
        </View>
      </GradientBackground>

      <Modal
        visible={successVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setSuccessVisible(false)}
      >
        <View style={styles.popupBackdrop}>
          <View style={styles.popupCard}>
            <Ionicons name="checkmark-circle" size={40} color={colors.femaleHome.specialGreen} />
            <Text style={styles.popupTitle}>UPI details saved</Text>
            <Text style={styles.popupSubtitle}>Your payout details were submitted successfully.</Text>
            <Pressable onPress={closeAll} style={styles.popupButton}>
              <Text style={styles.popupButtonText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </Modal>
  );
}

const INTEREST_OPTIONS = [
  "Dancing",
  "Food",
  "Writing",
  "Poetry",
  "Pets",
  "Beaches",
  "Singing",
  "Travelling",
  "Mountains",
  "Cooking",
  "Reading",
  "Exploring",
] as const;

function InterestsModal({
  visible,
  onClose,
  userId,
  selectedInterests,
  onInterestsChange,
}: {
  visible: boolean;
  onClose: () => void;
  userId: string | null;
  selectedInterests: string[];
  onInterestsChange: (next: string[]) => void;
}) {
  const insets = useSafeAreaInsets();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible || !userId) return;
    let cancelled = false;
    (async () => {
      try {
        setError(null);
        const profile = await getFemaleProfileByUserId(userId);
        if (cancelled || !profile) return;
        const dbInterests = Array.isArray(profile.interests)
          ? profile.interests
          : [];
        onInterestsChange(dbInterests.slice(0, 2));
      } catch (e) {
        if (!cancelled) {
          const message = e instanceof Error ? e.message : "Failed to load interests.";
          setError(message);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, userId, onInterestsChange]);

  const toggleInterest = (interest: string) => {
    setSelectionError(null);
    const selected = selectedInterests.includes(interest);
    if (selected) {
      onInterestsChange(selectedInterests.filter((item) => item !== interest));
      return;
    }
    if (selectedInterests.length >= 2) {
      setSelectionError("You can select maximum 2 interests.");
      return;
    }
    onInterestsChange([...selectedInterests, interest]);
  };

  const persistInterests = async () => {
    if (!userId || saving || selectedInterests.length === 0) return;
    try {
      setSaving(true);
      setError(null);
      await saveFemaleProfileInterests(userId, selectedInterests);
      onClose();
    } catch (e) {
      const message = e instanceof Error ? e.message : "Failed to save interests.";
      setError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <GradientBackground
        style={styles.root}
        gradientColors={[
          colors.gradient.femaleDashboard.start,
          colors.gradient.femaleDashboard.end,
        ]}
      >
        <View style={[styles.formScreen, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.formHeader}>
            <Pressable onPress={onClose} style={styles.menuIcon}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <View style={styles.menuIcon} />
          </View>

          <View style={styles.formBody}>
            <View style={styles.interestHeaderBlock}>
              <Text style={styles.selectYour}>Select your</Text>
              <Text style={styles.onlineMode}>Interests</Text>
              <View style={styles.infoRow}>
                <Ionicons
                  name="information-circle-outline"
                  size={20}
                  color={colors.femaleHome.onSurfaceVariant}
                />
                <Text style={styles.infoText}>You can select maximum 2 nos interests</Text>
              </View>
            </View>

            {error ? <Text style={styles.fieldErrorText}>{error}</Text> : null}
            {selectionError ? <Text style={styles.fieldErrorText}>{selectionError}</Text> : null}

            <View style={styles.interestsGrid}>
              {INTEREST_OPTIONS.map((interest) => {
                const selected = selectedInterests.includes(interest);
                return (
                  <Pressable
                    key={interest}
                    style={[styles.interestCard, selected && styles.interestCardSelected]}
                    onPress={() => toggleInterest(interest)}
                  >
                    <Text style={[styles.interestCardText, selected && styles.interestCardTextSelected]}>
                      {interest}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.formFooter}>
            <Pressable
              onPress={persistInterests}
              disabled={!userId || saving || selectedInterests.length === 0}
              style={[
                styles.saveButton,
                (!userId || saving || selectedInterests.length === 0) && styles.saveButtonDisabled,
              ]}
            >
              <Text style={styles.popupButtonText}>{saving ? "Saving..." : "Save"}</Text>
            </Pressable>
          </View>
        </View>
      </GradientBackground>
    </Modal>
  );
}

function LedgerModal({
  visible,
  onClose,
  userId,
}: {
  visible: boolean;
  onClose: () => void;
  userId: string | null;
}) {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<"all" | "video" | "voice" | "chat" | "prize">("all");
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState<ModelLedgerSummary>({
    totalTalktimeMinutes: 0,
    redeemableBalanceInr: 0,
    totalPrizeMoneyInr: 0,
  });
  const [rows, setRows] = useState<ModelLedgerItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  const loadLedger = useCallback(async () => {
    if (!userId) {
      setRows([]);
      setSummary({ totalTalktimeMinutes: 0, redeemableBalanceInr: 0, totalPrizeMoneyInr: 0 });
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [summaryData, ledgerRows] = await Promise.all([
        fetchModelLedgerSummary(userId),
        listModelLedger(userId, activeTab),
      ]);
      setSummary(summaryData);
      setRows(ledgerRows);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load ledger");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, userId]);

  useEffect(() => {
    if (visible) {
      void loadLedger();
    }
  }, [visible, loadLedger]);

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <GradientBackground
        style={styles.root}
        gradientColors={[
          colors.gradient.femaleDashboard.start,
          colors.gradient.femaleDashboard.end,
        ]}
      >
        <View style={[styles.formScreen, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.formHeader}>
            <Pressable onPress={onClose} style={styles.menuIcon}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <View style={styles.ledgerHeaderCenter}>
              <Text style={styles.ledgerHeaderTitle}>Earnings Wallet</Text>
              <Text style={styles.ledgerHeaderSubtitle}>Track your income</Text>
            </View>
            <Pressable style={styles.menuIcon}>
              <Ionicons name="ellipsis-vertical" size={18} color={colors.femaleHome.onSurface} />
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.ledgerBody} showsVerticalScrollIndicator={false}>
            <View style={styles.ledgerStatsRow}>
              <View style={styles.ledgerStatCard}>
                <Text style={styles.ledgerStatValue}>{summary.totalTalktimeMinutes} min</Text>
                <Text style={styles.ledgerStatLabel}>Total Talktime</Text>
              </View>
              <View style={styles.ledgerStatCard}>
                <Text style={styles.ledgerStatValue}>
                  Rs {summary.redeemableBalanceInr.toFixed(2)}
                </Text>
                <View style={styles.ledgerBalanceLabelRow}>
                  <Text style={styles.ledgerStatLabel}>Redeemable Balance</Text>
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color={colors.femaleHome.onSurfaceVariant}
                  />
                </View>
              </View>
            </View>
            <View style={[styles.ledgerStatCard, { marginBottom: 12 }]}>
              <Text style={styles.ledgerStatValue}>Rs {summary.totalPrizeMoneyInr.toFixed(2)}</Text>
              <Text style={styles.ledgerStatLabel}>Total prize money</Text>
            </View>

            <View style={styles.ledgerTabsRow}>
              {[
                { key: "all" as const, label: "All" },
                { key: "video" as const, label: "Video Call" },
                { key: "voice" as const, label: "Voice Call" },
                { key: "chat" as const, label: "Chat" },
                { key: "prize" as const, label: "Prize" },
              ].map((tab) => (
                <Pressable key={tab.key} onPress={() => setActiveTab(tab.key)} style={styles.ledgerTab}>
                  <Text style={[styles.ledgerTabText, activeTab === tab.key && styles.ledgerTabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            {loading ? (
              <View style={styles.historyCenterState}>
                <ActivityIndicator color={colors.primary} />
              </View>
            ) : error ? (
              <View style={styles.historyCenterState}>
                <Text style={styles.placeholderText}>{error}</Text>
              </View>
            ) : rows.length === 0 ? (
              <View style={styles.historyCenterState}>
                <Text style={styles.placeholderText}>No earnings recorded yet.</Text>
              </View>
            ) : (
              rows.map((item) => (
                <View key={item.id} style={styles.ledgerEntryBlock}>
                  <View style={styles.ledgerEntryMeta}>
                    <Text style={styles.ledgerDateDot}>•</Text>
                    <Text style={styles.ledgerDateText}>{formatLedgerDate(item.occurredAt)}</Text>
                    <View style={styles.ledgerTimeChip}>
                      <Text style={styles.ledgerTimeChipText}>
                        {formatSessionTime(item.occurredAt)}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.ledgerListCard}>
                    <View style={styles.ledgerRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.ledgerRowTitle}>{modelLedgerLineTitle(item)}</Text>
                        <Text style={styles.ledgerRowTime}>
                          {modelLedgerLineMeta(item, formatSessionTime)}
                        </Text>
                      </View>
                      <Text style={[styles.ledgerAmount, { color: "#03A76B" }]}>
                        + Rs {item.amountInr.toFixed(2)}
                      </Text>
                    </View>
                  </View>
                </View>
              ))
            )}
          </ScrollView>
        </View>
      </GradientBackground>
    </Modal>
  );
}

function SettingsModal({
  visible,
  onClose,
  onLoggedOut,
  onOpenTerms,
  onOpenPrivacy,
  onOpenRefund,
  onOpenFaq,
  onOpenHelpSafety,
}: {
  visible: boolean;
  onClose: () => void;
  onLoggedOut: () => void;
  onOpenTerms: () => void;
  onOpenPrivacy: () => void;
  onOpenRefund: () => void;
  onOpenFaq: () => void;
  onOpenHelpSafety: () => void;
}) {
  const insets = useSafeAreaInsets();
  const clearSession = useAuthStore((s) => s.clearSession);
  const resetOnboarding = useOnboardingStore((s) => s.reset);
  const [loading, setLoading] = useState(false);

  const handleLogout = async () => {
    if (loading) return;
    setLoading(true);
    try {
      await clearLocalUserSession();
    } catch {
      // Even if storage cleanup fails, continue local logout state reset.
    } finally {
      clearSession();
      resetOnboarding();
      setLoading(false);
      onLoggedOut();
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <GradientBackground
        style={styles.root}
        gradientColors={[
          colors.gradient.femaleDashboard.start,
          colors.gradient.femaleDashboard.end,
        ]}
      >
        <View style={[styles.formScreen, { paddingTop: Math.max(insets.top, 12) }]}>
          <View style={styles.formHeader}>
            <Pressable onPress={onClose} style={styles.menuIcon}>
              <Ionicons name="chevron-back" size={22} color={colors.femaleHome.onSurface} />
            </Pressable>
            <Text style={styles.formTitle}>Settings</Text>
            <View style={styles.menuIcon} />
          </View>

          <View style={styles.formBody}>
            <View style={styles.settingCard}>
              <Text style={styles.settingTitle}>Account</Text>
              <Text style={styles.settingBody}>
                Manage account preferences and sign out securely.
              </Text>
            </View>
            <View style={styles.settingListCard}>
              <Pressable
                style={styles.settingListRow}
                onPress={() => {
                  onClose();
                  onOpenHelpSafety();
                }}
              >
                <Text style={styles.settingListText}>Help & Safety</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.settingListRow} onPress={onOpenTerms}>
                <Text style={styles.settingListText}>Terms & Conditions</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.settingListRow} onPress={onOpenPrivacy}>
                <Text style={styles.settingListText}>Privacy Policy</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.settingListRow} onPress={onOpenRefund}>
                <Text style={styles.settingListText}>Refund Policy</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
              <Pressable style={styles.settingListRow} onPress={onOpenFaq}>
                <Text style={styles.settingListText}>FAQ's</Text>
                <Ionicons name="chevron-forward" size={18} color={colors.femaleHome.onSurfaceVariant} />
              </Pressable>
            </View>
          </View>

          <View style={styles.formFooter}>
            <Pressable
              onPress={handleLogout}
              style={[styles.saveButton, styles.logoutButton, loading && styles.saveButtonDisabled]}
              disabled={loading}
            >
              <Text style={styles.logoutButtonText}>{loading ? "Logging out..." : "Logout"}</Text>
            </Pressable>
          </View>
        </View>
      </GradientBackground>
    </Modal>
  );
}

type DashboardNav = NativeStackNavigationProp<AuthStackParamList, "FemaleHome">;

export default function FemaleDashboardScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<DashboardNav>();
  const {
    nickname,
    avatarId,
    language,
    secondaryLanguages,
    setNickname,
    setAvatarId,
    setLanguage,
    toggleSecondaryLanguage,
    clearSecondaryLanguages,
  } = useOnboardingStore();
  const sessionUserId = useAuthStore((s) => s.session?.userId ?? null);
  const [activeTab, setActiveTab] = useState<HomeTab>("call");
  const [menuVisible, setMenuVisible] = useState(false);
  const [upiVisible, setUpiVisible] = useState(false);
  const [withdrawVisible, setWithdrawVisible] = useState(false);
  const [ledgerVisible, setLedgerVisible] = useState(false);
  const [languagesVisible, setLanguagesVisible] = useState(false);
  const [interestsVisible, setInterestsVisible] = useState(false);
  const [aboutVisible, setAboutVisible] = useState(false);
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [legalScreen, setLegalScreen] = useState<LegalScreen | null>(null);
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [verification, setVerification] = useState<FemaleVerificationSnapshot | null>(null);
  const [rejectedModalVisible, setRejectedModalVisible] = useState(false);
  const [callModeActive, setCallModeActive] = useState(false);
  const [chatModeActive, setChatModeActive] = useState(false);
  const [callSliderSyncKey, setCallSliderSyncKey] = useState(0);
  const [micPermissionGranted, setMicPermissionGranted] = useState(false);
  const [videoSwitchModalVisible, setVideoSwitchModalVisible] = useState(false);
  const [remoteOnlineStatus, setRemoteOnlineStatus] =
    useState<ModelOnlineStatus | null>(null);
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletSummary, setWalletSummary] = useState<ModelLedgerSummary>({
    totalTalktimeMinutes: 0,
    redeemableBalanceInr: 0,
    totalPrizeMoneyInr: 0,
  });
  const [walletLoading, setWalletLoading] = useState(false);
  const [tierProgressVisible, setTierProgressVisible] = useState(false);
  const startCallSession = useFemaleCallStore((s) => s.startCallSession);
  const endCallSession = useFemaleCallStore((s) => s.endCallSession);
  const setOnlineAllowsVideo = useFemaleCallStore((s) => s.setOnlineAllowsVideo);
  const callSessionPhase = useFemaleCallStore((s) => s.phase);
  const startChatSession = useFemaleChatStore((s) => s.startChatSession);
  const endChatSession = useFemaleChatStore((s) => s.endChatSession);
  const chatSessionPhase = useFemaleChatStore((s) => s.phase);
  const { tutorials, notices, refresh: refreshFemaleHomeCms } = useFemaleHomeCms();
  const { highlightBanners, growthCards } = useMemo(() => splitFemaleNotices(notices), [notices]);
  const { stats: homeStats, earningsTrendPercent } = useFemaleHomeStats(sessionUserId);
  const { progress: tierProgress } = useFemaleModelTier(sessionUserId);
  const billingSettings = useBillingSettings();

  const refreshCallPermissions = useCallback(async () => {
    const perms = await refreshCallTabPermissions();
    setMicPermissionGranted(perms.microphone);
    return perms;
  }, []);

  useFocusEffect(
    useCallback(() => {
      void refreshFemaleHomeCms();
    }, [refreshFemaleHomeCms])
  );

  const syncLocalOnlineFromRemote = useCallback(
    (status: ModelOnlineStatus | null) => {
      setRemoteOnlineStatus(status);

      // Dashboard sliders stay off while local session is idle — remote may still
      // report BUSY until the server reconciles after a call/chat ends.
      if (callSessionPhase === "idle" && chatSessionPhase === "idle") {
        setCallModeActive(false);
        setChatModeActive(false);
        return;
      }

      if (!status || status === MODEL_ONLINE_STATUS.OFFLINE) {
        setCallModeActive(false);
        setChatModeActive(false);
        return;
      }
      if (status === MODEL_ONLINE_STATUS.BLOCKED) {
        setCallModeActive(false);
        setChatModeActive(false);
        return;
      }
      if (status === MODEL_ONLINE_STATUS.TEXT) {
        setCallModeActive(false);
        setChatModeActive(true);
        return;
      }
      if (status === MODEL_ONLINE_STATUS.BUSY) {
        setCallModeActive(true);
        setChatModeActive(false);
        return;
      }
      if (isVoiceOnlineStatus(status)) {
        setCallModeActive(true);
        setChatModeActive(false);
      }
    },
    [callSessionPhase, chatSessionPhase]
  );

  const refreshRemoteOnlineStatus = useCallback(async () => {
    if (!sessionUserId) {
      setRemoteOnlineStatus(null);
      return;
    }
    // Do not overwrite UI while a local call/chat session is in progress.
    if (callSessionPhase !== "idle" || chatSessionPhase !== "idle") {
      return;
    }
    try {
      const status = await getFemaleOnlineStatus(sessionUserId);
      syncLocalOnlineFromRemote(status);
    } catch {
      setRemoteOnlineStatus(null);
    }
  }, [
    callSessionPhase,
    chatSessionPhase,
    sessionUserId,
    syncLocalOnlineFromRemote,
  ]);

  const resetCallSliderToOffline = useCallback(() => {
    setCallModeActive(false);
    setCallSliderSyncKey((key) => key + 1);
  }, []);

  const goCallOffline = useCallback(async () => {
    if (sessionUserId) {
      try {
        await setModelOfflineFromApp(sessionUserId);
      } catch {
        // keep local UI in sync even if remote update fails
      }
    }
    endCallSession();
    setCallModeActive(false);
    setRemoteOnlineStatus(MODEL_ONLINE_STATUS.OFFLINE);
  }, [endCallSession, sessionUserId]);

  const goChatOffline = useCallback(async () => {
    if (sessionUserId) {
      try {
        await setModelOfflineFromApp(sessionUserId);
      } catch {
        // keep local UI in sync even if remote update fails
      }
    }
    endChatSession();
    setChatModeActive(false);
    setRemoteOnlineStatus(MODEL_ONLINE_STATUS.OFFLINE);
  }, [endChatSession, sessionUserId]);

  const isBlockedOnline = remoteOnlineStatus === MODEL_ONLINE_STATUS.BLOCKED;

  const proceedGoOnlineChat = useCallback(() => {
    if (callModeActive) {
      endCallSession();
      setCallModeActive(false);
    }

    startChatSession();
    useFemaleChatStore.getState().setStatusBeforeChat(MODEL_ONLINE_STATUS.TEXT);
    setChatModeActive(true);
    setRemoteOnlineStatus(MODEL_ONLINE_STATUS.TEXT);
    navigateAuthStack(navigation, "FemaleChatActive");

    if (!sessionUserId) return;

    void (async () => {
      try {
        await updateFemaleOnlineStatus(sessionUserId, MODEL_ONLINE_STATUS.TEXT);
        await touchModelOnlineHeartbeat(sessionUserId);
      } catch (err) {
        if (__DEV__) {
          console.warn("[chat] Failed to sync online status", err);
        }
      }
    })();
  }, [
    callModeActive,
    endCallSession,
    navigation,
    sessionUserId,
    startChatSession,
  ]);

  const handleChatModeToggle = useCallback(
    (next: boolean) => {
      if (!next) {
        void goChatOffline();
        return;
      }
      if (isBlockedOnline) {
        setChatModeActive(false);
        return;
      }
      proceedGoOnlineChat();
    },
    [goChatOffline, isBlockedOnline, proceedGoOnlineChat]
  );

  const proceedGoOnline = useCallback(
    (videoSwitchEnabled: boolean) => {
      const onlineStatus: ModelOnlineStatus = videoSwitchEnabled
        ? MODEL_ONLINE_STATUS.VOICE_AND_VIDEO
        : MODEL_ONLINE_STATUS.VOICE_CALL;

      hapticOnlineModeEnabled();
      startCallSession();
      setOnlineAllowsVideo(videoSwitchEnabled);
      useFemaleCallStore.getState().setStatusBeforeCall(onlineStatus);
      setCallModeActive(true);
      setRemoteOnlineStatus(onlineStatus);
      navigateAuthStack(navigation, "FemaleCallActive");

      if (chatModeActive) {
        endChatSession();
        setChatModeActive(false);
      }

      if (!sessionUserId) return;

      void (async () => {
        try {
          await updateFemaleOnlineStatus(sessionUserId, onlineStatus);
          await touchModelOnlineHeartbeat(sessionUserId);
        } catch (err) {
          if (__DEV__) {
            console.warn("[call] Failed to sync online status", err);
          }
        }
      })();
    },
    [chatModeActive, endChatSession, navigation, sessionUserId, startCallSession]
  );

  const handleCallModeToggle = useCallback(
    async (next: boolean) => {
      if (!next) {
        await goCallOffline();
        return;
      }

      if (isBlockedOnline) {
        resetCallSliderToOffline();
        return;
      }

      const perms = await refreshCallPermissions();
      if (!perms.microphone) {
        resetCallSliderToOffline();
        return;
      }

      if (activeTab === "call") {
        setVideoSwitchModalVisible(true);
        return;
      }

      await proceedGoOnline(false);
    },
    [activeTab, goCallOffline, isBlockedOnline, proceedGoOnline, refreshCallPermissions, resetCallSliderToOffline]
  );

  useFocusEffect(
    useCallback(() => {
      void refreshRemoteOnlineStatus();
    }, [refreshRemoteOnlineStatus])
  );

  useEffect(() => {
    if (activeTab !== "call") {
      if (videoSwitchModalVisible) {
        resetCallSliderToOffline();
      }
      setVideoSwitchModalVisible(false);
    }
  }, [activeTab, resetCallSliderToOffline, videoSwitchModalVisible]);

  useFocusEffect(
    useCallback(() => {
      if (activeTab !== "call") return;
      void refreshCallPermissions();
    }, [activeTab, refreshCallPermissions])
  );

  useFocusEffect(
    useCallback(() => {
      if (callSessionPhase === "idle") {
        setCallModeActive(false);
      } else {
        setCallModeActive(true);
      }
    }, [callSessionPhase])
  );

  useFocusEffect(
    useCallback(() => {
      if (chatSessionPhase === "idle") {
        setChatModeActive(false);
      } else {
        setChatModeActive(true);
      }
    }, [chatSessionPhase])
  );

  const refreshVerification = useCallback(async () => {
    if (!sessionUserId) {
      setVerification(null);
      return;
    }
    try {
      const status = await getFemaleVerificationStatus(sessionUserId);
      setVerification(status);
      if (status?.isRejected) {
        setRejectedModalVisible(true);
      }
    } catch {
      setVerification(null);
    }
  }, [sessionUserId]);

  useFocusEffect(
    useCallback(() => {
      void refreshVerification();
    }, [refreshVerification])
  );

  useEffect(() => {
    if (!verification?.isFullyVerified) {
      endCallSession();
      endChatSession();
      setCallModeActive(false);
      setChatModeActive(false);
    }
  }, [verification?.isFullyVerified, endCallSession, endChatSession]);

  useEffect(() => {
    if (!sessionUserId) return;
    let cancelled = false;
    (async () => {
      try {
        const profile = await getFemaleProfileByUserId(sessionUserId);
        if (cancelled || !profile) return;
        if (profile.nickname) setNickname(profile.nickname);
        if (profile.avatar_id) setAvatarId(profile.avatar_id);
        setLanguage((profile.primary_language as any) ?? null);
        clearSecondaryLanguages();
        const dbSecondary = Array.isArray(profile.secondary_languages)
          ? profile.secondary_languages
          : [];
        dbSecondary.forEach((lang) => toggleSecondaryLanguage(lang as any));
        const dbInterests = Array.isArray(profile.interests) ? profile.interests : [];
        setSelectedInterests(dbInterests.slice(0, 2));
      } catch {
        // keep local fallback values when remote fetch fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    sessionUserId,
    setNickname,
    setAvatarId,
    setLanguage,
    clearSecondaryLanguages,
    toggleSecondaryLanguage,
  ]);

  const avatarSource = useMemo(() => {
    const local = FEMALE_AVATARS.find((avatar) => avatar.id === avatarId);
    return local?.source ?? { uri: MOCK_AVATAR_URI };
  }, [avatarId]);

  const earnRateInrPerHour = useMemo(() => {
    const ratePerMin =
      activeTab === "chat"
        ? billingSettings?.textRateInrPerMin ?? 2
        : billingSettings?.voiceRateInrPerMin ?? 5;
    const share = (billingSettings?.modelSharePercent ?? 85) / 100;
    return ratePerMin * 60 * share;
  }, [activeTab, billingSettings]);

  const languageSummary = useMemo(() => {
    if (language && secondaryLanguages.length) return `${language}, +${secondaryLanguages.length}`;
    if (language) return language;
    return "Not set";
  }, [language, secondaryLanguages]);

  const interestsSummary = useMemo(() => {
    if (!selectedInterests.length) return "Not set";
    if (selectedInterests.length === 1) return selectedInterests[0];
    return `${selectedInterests[0]}, +${selectedInterests.length - 1}`;
  }, [selectedInterests]);

  const refreshWalletSummary = useCallback(async () => {
    if (!sessionUserId) {
      setWalletBalance(0);
      setWalletSummary({ totalTalktimeMinutes: 0, redeemableBalanceInr: 0, totalPrizeMoneyInr: 0 });
      return;
    }
    setWalletLoading(true);
    try {
      const summary = await fetchModelLedgerSummary(sessionUserId);
      setWalletSummary(summary);
      setWalletBalance(summary.redeemableBalanceInr);
    } catch {
      setWalletBalance(0);
    } finally {
      setWalletLoading(false);
    }
  }, [sessionUserId]);

  useFocusEffect(
    useCallback(() => {
      void refreshWalletSummary();
    }, [refreshWalletSummary])
  );

  return (
    <GradientBackground
      style={styles.root}
      gradientColors={[
        colors.gradient.femaleDashboard.start,
        colors.gradient.femaleDashboard.end,
      ]}
    >
      <StatusBar style="dark" />
      <View style={[styles.main, { paddingTop: Math.max(insets.top, 12) }]}>
        <FemaleTopHeader
          avatarSource={avatarSource}
          balance={walletBalance}
          onMenuPress={() => setMenuVisible(true)}
          onPressWallet={() => setActiveTab("wallet")}
          showVerified={verification?.isFullyVerified === true}
        />

        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
        >
          {activeTab === "call" || activeTab === "chat" ? (
            <View style={styles.onlineTabLayout}>
              {isBlockedOnline ? (
                <View style={styles.blockedBanner}>
                  <Ionicons
                    name="information-circle-outline"
                    size={18}
                    color={colors.femaleHome.onSurfaceVariant}
                  />
                  <Text style={styles.blockedBannerText}>
                    Your account is blocked. You cannot go online until support restores access.
                  </Text>
                </View>
              ) : null}

              {!verification?.isFullyVerified && !verification?.isPendingReview ? (
                <VerificationStatusCard verification={verification} />
              ) : null}

              <OnlineModeToggleSlider
                variant="hero"
                mode={activeTab === "chat" ? "chat" : "call"}
                disabled={
                  isBlockedOnline ||
                  !verification?.isFullyVerified ||
                  (activeTab === "call" && !micPermissionGranted)
                }
                isOnline={activeTab === "chat" ? chatModeActive : callModeActive}
                syncKey={activeTab === "call" ? callSliderSyncKey : undefined}
                onToggle={
                  activeTab === "chat" ? handleChatModeToggle : handleCallModeToggle
                }
                earnRateInrPerHour={activeTab === "call" ? earnRateInrPerHour : undefined}
              />

              <FemaleHomeStatsRow stats={homeStats} />
              <TutorialCarousel items={tutorials} layout="home" />
              <FemaleLevelProgressCard
                progress={tierProgress}
                onPressProgress={() => setTierProgressVisible(true)}
              />
              {highlightBanners.map((item) => (
                <GrowthTipHighlightBanner key={item.id} item={item} />
              ))}
              <NoticeBoardCarousel items={growthCards} layout="home" />
              <FemaleEarningsTrendCard
                todayEarningsInr={homeStats.todayEarningsInr}
                trendPercent={earningsTrendPercent}
              />
            </View>
          ) : activeTab === "wallet" ? (
            <FemaleEarningsWalletTab
              userId={sessionUserId}
              summary={walletSummary}
              stats={homeStats}
              loading={walletLoading}
              onOpenFullLedger={() => setLedgerVisible(true)}
              onWithdraw={() => setWithdrawVisible(true)}
            />
          ) : (
            <FemaleSessionHistoryTab
              userId={sessionUserId}
              stats={homeStats}
              earningsTrendPercent={earningsTrendPercent}
            />
          )}

          <View style={styles.safeRow}>
            <Ionicons
              name="shield-checkmark"
              size={16}
              color={colors.femaleHome.specialGreen}
            />
            <Text style={styles.safeRowText}>100% Safe and Private</Text>
          </View>
        </ScrollView>
      </View>

      <View style={[styles.bottomNav, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        {[
          { key: "chat" as const, label: "Chat", icon: "chatbubble-outline" as const },
          { key: "call" as const, label: "Call", icon: "call" as const },
          { key: "wallet" as const, label: "Wallet", icon: "wallet-outline" as const },
          { key: "history" as const, label: "History", icon: "time-outline" as const },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={styles.bottomTab}
              onPress={() => setActiveTab(tab.key)}
            >
              <Ionicons
                name={tab.icon}
                size={20}
                color={active ? colors.primary : colors.femaleHome.onSurfaceVariant}
              />
              <Text
                style={[
                  styles.bottomTabLabel,
                  {
                    color: active
                      ? colors.femaleHome.onSurface
                      : colors.femaleHome.onSurfaceVariant,
                  },
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <SideMenu
        visible={menuVisible}
        onClose={() => setMenuVisible(false)}
        onUpiPress={() => setUpiVisible(true)}
        onLedgerPress={() => setLedgerVisible(true)}
        onInterestsPress={() => setInterestsVisible(true)}
        onLanguagesPress={() => setLanguagesVisible(true)}
        onAboutPress={() => setAboutVisible(true)}
        onSettingsPress={() => setSettingsVisible(true)}
        onHelpSafetyPress={() => navigation.navigate("HelpSafety")}
        onContactPress={() => openContactUs()}
        onSharePress={() => void shareApp()}
        onRatePress={() => rateApp()}
        languageSummary={languageSummary}
        interestsSummary={interestsSummary}
        avatarSource={avatarSource}
        nickname={nickname}
        verification={verification}
      />
      <UpiDetailsModal
        visible={upiVisible}
        onClose={() => setUpiVisible(false)}
        userId={sessionUserId}
      />
      <FemaleTierProgressModal
        visible={tierProgressVisible}
        progress={tierProgress}
        onClose={() => setTierProgressVisible(false)}
      />
      <WithdrawalRequestModal
        visible={withdrawVisible}
        onClose={() => setWithdrawVisible(false)}
        userId={sessionUserId}
        balanceInr={walletBalance}
        onNeedUpi={() => {
          setWithdrawVisible(false);
          setUpiVisible(true);
        }}
        onSuccess={() => {
          void refreshWalletSummary();
        }}
      />
      <LedgerModal
        visible={ledgerVisible}
        onClose={() => {
          setLedgerVisible(false);
          void refreshWalletSummary();
        }}
        userId={sessionUserId}
      />
      <LanguageSettingsModal
        visible={languagesVisible}
        onClose={() => setLanguagesVisible(false)}
        userId={sessionUserId}
        mode="female"
      />
      <InterestsModal
        visible={interestsVisible}
        onClose={() => setInterestsVisible(false)}
        userId={sessionUserId}
        selectedInterests={selectedInterests}
        onInterestsChange={setSelectedInterests}
      />
      <AboutUsModal visible={aboutVisible} onClose={() => setAboutVisible(false)} />
      <SettingsModal
        visible={settingsVisible}
        onClose={() => setSettingsVisible(false)}
        onOpenTerms={() => setLegalScreen("terms")}
        onOpenPrivacy={() => setLegalScreen("privacy")}
        onOpenRefund={() => setLegalScreen("refund")}
        onOpenFaq={() => setLegalScreen("faq")}
        onOpenHelpSafety={() => navigation.navigate("HelpSafety")}
        onLoggedOut={() => {
          setSettingsVisible(false);
          navigation.reset({ index: 0, routes: [{ name: "Welcome" }] });
        }}
      />
      <LegalInfoModal
        visible={legalScreen !== null}
        screen={legalScreen}
        onClose={() => setLegalScreen(null)}
      />
      {activeTab === "call" ? (
        <VideoSwitchOnlineModal
          visible={videoSwitchModalVisible}
          onClose={() => {
            setVideoSwitchModalVisible(false);
            resetCallSliderToOffline();
          }}
          onConfirm={async (videoSwitchEnabled) => {
            if (videoSwitchEnabled) {
              const cameraOk = await requestCameraPermission();
              if (!cameraOk) {
                Alert.alert(
                  "Camera required",
                  "Allow camera access to go online with video calls."
                );
                setVideoSwitchModalVisible(false);
                resetCallSliderToOffline();
                return;
              }
            }
            setVideoSwitchModalVisible(false);
            await proceedGoOnline(videoSwitchEnabled);
          }}
        />
      ) : null}
      <FemaleAccountRejectedModal
        visible={rejectedModalVisible}
        onDismiss={() => setRejectedModalVisible(false)}
      />
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  main: { flex: 1, paddingHorizontal: 16 },
  content: { paddingBottom: 120, flexGrow: 1, gap: 4 },
  onlineTabLayout: {
    width: "100%",
    gap: 0,
    paddingBottom: 8,
  },
  blockedBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: "rgba(229, 73, 132, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(229, 73, 132, 0.2)",
  },
  blockedBannerText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
  },
  walletTab: {
    gap: 14,
    paddingBottom: 24,
  },
  walletStatsRow: {
    flexDirection: "row",
    gap: 12,
  },
  walletStatCard: {
    flex: 1,
    minHeight: 96,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: colors.femaleHome.surfaceGlass,
    paddingHorizontal: 14,
    paddingVertical: 14,
    justifyContent: "center",
    gap: 6,
  },
  walletStatValue: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 20,
    lineHeight: 26,
    color: "#4281CA",
  },
  walletStatLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
  },
  walletLedgerButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
  },
  walletLedgerButtonText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 15,
    color: colors.text.white,
  },
  walletHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurfaceVariant,
  },
  pressed: { opacity: 0.86 },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: 56,
    marginBottom: 8,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconHit: { padding: 4, marginLeft: -4 },
  logoRow: { flexDirection: "row", alignItems: "baseline" },
  logoIn: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: colors.femaleHome.logoBlue,
  },
  logoCloser: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: colors.femaleHome.logoPink,
  },
  avatar: {
    width: 35,
    height: 35,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.femaleHome.outline,
  },
  glassCard: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    borderRadius: 6,
    ...Platform.select({
      android: { elevation: 2 },
      ios: {
        shadowColor: "#000",
        shadowOpacity: 0.06,
        shadowRadius: 10,
        shadowOffset: { width: 0, height: 3 },
      },
    }),
  },
  verifyCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 8,
    marginBottom: 16,
  },
  verifyLeft: { flexDirection: "row", alignItems: "center", gap: 16 },
  verifyIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 6,
    backgroundColor: colors.femaleHome.secondaryContainer,
    alignItems: "center",
    justifyContent: "center",
  },
  verifyIconWrapSuccess: {
    backgroundColor: colors.femaleHome.specialGreen,
  },
  verifyIconWrapPending: {
    backgroundColor: "rgba(251,129,0,0.15)",
  },
  verifyCardRejected: {
    borderWidth: 1,
    borderColor: "rgba(220, 38, 38, 0.25)",
    backgroundColor: "rgba(254, 226, 226, 0.35)",
  },
  verifyIconWrapRejected: {
    backgroundColor: "rgba(220, 38, 38, 0.12)",
  },
  verifyTextCol: {
    flex: 1,
    paddingRight: 8,
  },
  verifyTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  verifySubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  selectYour: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  onlineMode: {
    fontFamily: "Poppins_400Regular",
    fontSize: 28,
    lineHeight: 36,
    color: colors.femaleHome.onSurface,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 8,
    marginBottom: 20,
  },
  infoRowCallCentered: {
    width: "100%",
    maxWidth: 320,
    justifyContent: "center",
    alignItems: "center",
  },
  infoText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  infoTextCallCentered: {
    flex: 0,
    textAlign: "center",
    maxWidth: 280,
  },
  callCard: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 16,
    marginBottom: 20,
  },
  modesRow: {
    width: "100%",
    flexDirection: "row",
    gap: 12,
    justifyContent: "center",
  },
  modePill: {
    flex: 1,
    maxWidth: 168,
    flexDirection: "row",
    alignItems: "center",
    opacity: 1,
  },
  modePillActive: {
    opacity: 1,
  },
  modePillDisabled: {
    opacity: 0.5,
  },
  modePillIcon: {
    width: 46,
    height: 46,
    borderRadius: 99,
    backgroundColor: colors.femaleHome.disabledControl,
    borderWidth: 4,
    borderColor: colors.femaleHome.callModeTrack,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -16,
    zIndex: 2,
  },
  modePillIconActive: {
    backgroundColor: colors.primary,
    borderColor: "#FFD6E8",
  },
  modePillTextWrap: {
    flex: 1,
    backgroundColor: colors.femaleHome.disabledControl,
    paddingLeft: 30,
    paddingRight: 12,
    paddingVertical: 8,
    borderTopRightRadius: 50,
    borderBottomRightRadius: 50,
    minHeight: 46,
    justifyContent: "center",
  },
  modePillTextWrapActive: {
    backgroundColor: colors.primary,
  },
  modePillText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: colors.text.white,
  },
  modePillTextActive: {
    color: colors.text.white,
  },
  callCardLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  callPill: { flexDirection: "row", alignItems: "center", paddingRight: 16 },
  callPillDisabled: { opacity: 0.5 },
  callPillActive: { opacity: 1 },
  callPillIcon: {
    width: 46,
    height: 46,
    borderRadius: 99,
    backgroundColor: colors.femaleHome.disabledControl,
    borderWidth: 4,
    borderColor: colors.femaleHome.callModeTrack,
    alignItems: "center",
    justifyContent: "center",
    marginRight: -16,
    zIndex: 2,
  },
  callPillIconActive: {
    backgroundColor: colors.primary,
    borderColor: "#FFD6E8",
  },
  callPillTextWrap: {
    backgroundColor: colors.femaleHome.disabledControl,
    paddingLeft: 30,
    paddingRight: 16,
    paddingVertical: 8,
    borderTopRightRadius: 50,
    borderBottomRightRadius: 50,
  },
  callPillTextWrapActive: {
    backgroundColor: colors.primary,
  },
  callPillText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.text.white,
  },
  placeholder: {
    marginBottom: 20,
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    padding: 20,
  },
  placeholderTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
    marginBottom: 6,
  },
  placeholderText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    color: colors.femaleHome.onSurfaceVariant,
  },
  safeRow: {
    marginTop: "auto",
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  safeRowText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: colors.femaleHome.specialGreen,
  },
  bottomNav: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "stretch",
    minHeight: 82,
    backgroundColor: colors.femaleHome.surfaceGlassNav,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.femaleHome.outline,
    ...Platform.select({
      ios: {
        shadowColor: "#1A1A1A",
        shadowOpacity: 0.08,
        shadowRadius: 16,
        shadowOffset: { width: 0, height: -4 },
      },
      android: { elevation: 16 },
    }),
  },
  bottomTab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 10,
  },
  bottomTabLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
  },
  menuScreen: { flex: 1, paddingHorizontal: 16, paddingBottom: 24 },
  menuBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.25)",
  },
  menuBackdropPressable: {
    flex: 1,
  },
  menuPanel: {
    position: "absolute",
    left: 0,
    top: 0,
    bottom: 0,
    overflow: "hidden",
  },
  menuTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
    marginBottom: 8,
  },
  menuIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  menuScroll: { gap: 12, paddingBottom: 16 },
  profileRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  profileAvatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    borderWidth: 2,
    borderColor: colors.femaleHome.outline,
  },
  profileTextWrap: { flex: 1 },
  profileNameRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  profileName: {
    fontFamily: "Poppins_400Regular",
    fontSize: 16,
    lineHeight: 24,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  memberSince: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  talkTime: {
    backgroundColor: colors.background.white,
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  talkTimeLabel: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  talkTimeValue: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.femaleHome.logoBlue,
  },
  menuItem: {
    backgroundColor: colors.femaleHome.surfaceGlass,
    borderRadius: 6,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  menuItemLeft: { flexDirection: "row", alignItems: "center", gap: 16 },
  menuItemLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  menuItemValue: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  safeFooter: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  safeFooterText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: "#14AE5C",
  },
  formScreen: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 18,
  },
  formHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
    marginBottom: 10,
  },
  formTitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: colors.femaleHome.onSurface,
  },
  formBody: {
    gap: 18,
    flexGrow: 1,
    paddingTop: 8,
  },
  fieldBlock: {
    gap: 8,
  },
  fieldLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  formInput: {
    height: 40,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.femaleHome.outlineMuted,
    backgroundColor: colors.femaleHome.surfaceGlass,
    paddingHorizontal: 16,
    paddingVertical: 0,
    textAlignVertical: "center",
    fontFamily: "Poppins_400Regular",
    fontSize: 16,
    lineHeight: 18,
    color: colors.femaleHome.onSurface,
    includeFontPadding: false,
  },
  formInputFocused: {
    borderColor: colors.primary,
  },
  formInputError: {
    borderColor: "#E54984",
  },
  formInputValid: {
    borderColor: colors.primary,
  },
  fieldHint: {
    marginTop: 2,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
    color: colors.femaleHome.onSurfaceVariant,
  },
  fieldErrorText: {
    marginTop: -4,
    fontFamily: "Poppins_400Regular",
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
    color: "#E54984",
  },
  safeHelper: {
    marginTop: 6,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: "#14AE5C",
    textAlign: "center",
  },
  formFooter: {
    gap: 14,
    paddingBottom: 8,
  },
  footerHint: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
  },
  saveButton: {
    height: 44,
    borderRadius: 50,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonDisabled: {
    backgroundColor: "#C9A3B7",
  },
  saveButtonText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 18,
    letterSpacing: 0.5,
    color: colors.text.white,
  },
  popupBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.28)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  popupCard: {
    width: "100%",
    maxWidth: 330,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: "#FFFFFFF2",
    padding: 20,
    alignItems: "center",
    gap: 8,
  },
  popupTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 18,
    color: colors.femaleHome.onSurface,
  },
  popupSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
    marginBottom: 8,
  },
  popupButton: {
    minWidth: 110,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  popupButtonText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    color: colors.text.white,
  },
  langCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: colors.femaleHome.surfaceGlass,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  langLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    color: colors.femaleHome.onSurfaceVariant,
    marginBottom: 3,
  },
  langValue: {
    fontFamily: "Poppins_500Medium",
    fontSize: 15,
    color: colors.femaleHome.onSurface,
    textTransform: "capitalize",
  },
  pickerCard: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: "#FFFFFFF2",
    padding: 16,
    gap: 12,
  },
  pickerRow: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  pickerRowSelected: {
    borderColor: colors.primary,
    backgroundColor: "#FFF3F9",
  },
  pickerRowText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    color: colors.femaleHome.onSurface,
    textTransform: "capitalize",
  },
  interestHeaderBlock: {
    gap: 2,
  },
  interestsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
    columnGap: 12,
  },
  interestCard: {
    width: "48%",
    minHeight: 40,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: colors.femaleHome.surfaceGlass,
    justifyContent: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  interestCardSelected: {
    borderColor: colors.primary,
    backgroundColor: "#FFF3F9",
  },
  interestCardText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  interestCardTextSelected: {
    color: colors.femaleHome.onSurface,
  },
  settingCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: colors.femaleHome.surfaceGlass,
    padding: 16,
    gap: 6,
  },
  settingTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
  },
  settingBody: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurfaceVariant,
  },
  settingListCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: colors.femaleHome.surfaceGlass,
  },
  settingListRow: {
    minHeight: 48,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.5)",
  },
  settingListText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurface,
  },
  staticPageBody: {
    gap: 14,
    paddingBottom: 14,
  },
  staticBulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  staticBulletDot: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 20,
    color: colors.femaleHome.onSurface,
  },
  staticBodyText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.2,
    color: colors.femaleHome.onSurfaceVariant,
  },
  staticCard: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.femaleHome.outline,
    backgroundColor: colors.femaleHome.surfaceGlass,
    padding: 14,
    gap: 6,
  },
  staticCardTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 15,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
  },
  ledgerBody: {
    gap: 14,
    paddingBottom: 12,
  },
  ledgerHeaderCenter: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  ledgerHeaderTitle: {
    fontFamily: "Poppins_600SemiBold",
    fontSize: 18,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
    textAlign: "center",
  },
  ledgerHeaderSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
  },
  ledgerSearchWrap: {
    height: 42,
    borderRadius: 21,
    backgroundColor: "#FFFFFF99",
    borderWidth: 1,
    borderColor: "#FFFFFF80",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    gap: 10,
  },
  ledgerSearchText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 16,
    lineHeight: 22,
    color: "#A3A3A3",
  },
  ledgerStatsRow: {
    flexDirection: "row",
    gap: 12,
  },
  ledgerStatCard: {
    flex: 1,
    minHeight: 110,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FFFFFF",
    backgroundColor: colors.femaleHome.surfaceGlass,
    paddingHorizontal: 16,
    paddingVertical: 14,
    justifyContent: "center",
    gap: 8,
  },
  ledgerStatLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
  },
  ledgerStatValue: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: "#4281CA",
  },
  ledgerBalanceLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  withdrawButton: {
    height: 40,
    borderRadius: 30,
    backgroundColor: "#E04789",
    alignItems: "center",
    justifyContent: "center",
  },
  withdrawButtonText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 20,
    color: colors.text.white,
  },
  kycBanner: {
    minHeight: 56,
    borderRadius: 12,
    backgroundColor: "#F4C4DA",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    gap: 10,
  },
  kycBannerText: {
    flex: 1,
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 18,
    color: "#B01855",
  },
  ledgerTabsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  ledgerTab: {
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  ledgerTabText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "#A3A3A3",
  },
  ledgerTabTextActive: {
    color: "#E04789",
    fontFamily: "Poppins_500Medium",
  },
  ledgerEntryBlock: {
    gap: 6,
  },
  ledgerEntryMeta: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  ledgerDateDot: {
    fontSize: 16,
    lineHeight: 16,
    color: "#4E515D",
  },
  ledgerDateText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: "#4E515D",
  },
  ledgerTimeChip: {
    borderRadius: 4,
    backgroundColor: "#CBE1F5",
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  ledgerTimeChipText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 10,
    lineHeight: 14,
    color: "#4E515D",
  },
  ledgerListCard: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "#FFFFFF",
    backgroundColor: colors.femaleHome.surfaceGlass,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  ledgerRow: {
    minHeight: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ledgerRowTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 22,
    color: colors.femaleHome.onSurface,
  },
  ledgerStatusText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 22,
    marginTop: 2,
    marginBottom: 2,
  },
  ledgerRowTime: {
    fontFamily: "Poppins_400Regular",
    fontSize: 13,
    lineHeight: 18,
    color: colors.femaleHome.onSurfaceVariant,
  },
  ledgerAmount: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
  },
  logoutButton: {
    backgroundColor: "#E54984",
  },
  logoutButtonText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: colors.text.white,
  },
});
