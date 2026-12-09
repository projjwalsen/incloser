import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  View,
  Text,
  StyleSheet,
  BackHandler,
  Alert,
  Dimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "../../navigation/types";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";

import { CallSetupProgressIndicator } from "../../components/femaleHome/CallSetupProgressIndicator";
import { CallOnlineTopGradientAnimation } from "../../components/femaleHome/CallOnlineTopGradientAnimation";
import { FemaleTopHeader } from "../../components/femaleHome/FemaleTopHeader";
import { ModelSessionEarningsModal } from "../../components/billing/ModelSessionEarningsModal";
import { WaitScreenAvatarPulse } from "../../components/call/WaitScreenAvatarPulse";
import { WaitScreenRotatingMessages } from "../../components/call/WaitScreenRotatingMessages";
import { fetchModelLedgerSummary } from "../../services/supabase/walletHistory.service";
import {
  getFemaleVerificationStatus,
  type FemaleVerificationSnapshot,
} from "../../services/supabase/femaleVerification.service";
import { colors } from "../../theme/colors";
import { useOnboardingStore } from "../../store/onboardingStore";
import { FEMALE_AVATARS } from "../../constants/avatarsFemale";
import {
  useFemaleCallStore,
  type FemaleCallSessionPhase,
} from "../../store/femaleCallStore";
import {
  useFemaleChatStore,
  type FemaleChatSessionPhase,
} from "../../store/femaleChatStore";
import { useAuthStore } from "../../store/authStore";
import { ensureModelDiscoverableAfterCall } from "../../services/supabase/femaleCallBusy.service";
import { MODEL_ONLINE_STATUS } from "../../services/supabase/femaleOnlineStatus.service";
import { setModelOfflineFromApp } from "../../services/supabase/femalePresence.service";
import { useModelPresenceHeartbeat } from "../../hooks/useModelPresenceHeartbeat";
import { useModelAppBackgroundOffline } from "../../hooks/useModelAppBackgroundOffline";
import { useFemaleIncomingSignaling } from "../../hooks/useFemaleIncomingSignaling";
import {
  getCallerProfileForSession,
  getOngoingCallSessionForReceiver,
  type CallSessionRow,
} from "../../services/supabase/callSessions.service";
import {
  getOngoingChatSessionForReceiver,
  type ChatSessionRow,
} from "../../services/supabase/chatSessions.service";

const MOCK_AVATAR_URI =
  "https://www.figma.com/api/mcp/asset/f8a5bfbf-bcb4-461c-805a-4a37cd7ac24e";

const SETUP_DURATION_MS = 3000;
const STATUS_CARD_WIDTH = 317;
const BACKGROUND_GRACE_MS = 2 * 60 * 1000;

export type FemaleOnlineActiveMode = "call" | "chat";

type FemaleOnlineActiveScreenProps = {
  mode: FemaleOnlineActiveMode;
};

type Nav = NativeStackNavigationProp<AuthStackParamList>;

export function FemaleOnlineActiveScreen({ mode }: FemaleOnlineActiveScreenProps) {
  const navigation = useNavigation<Nav>();
  const insets = useSafeAreaInsets();
  const { avatarId } = useOnboardingStore();
  const sessionUserId = useAuthStore((s) => s.session?.userId ?? null);

  const callPhase = useFemaleCallStore((s) => s.phase);
  const setCallPhase = useFemaleCallStore((s) => s.setCallPhase);
  const endCallSession = useFemaleCallStore((s) => s.endCallSession);
  const onlineAllowsVideo = useFemaleCallStore((s) => s.onlineAllowsVideo);
  const statusBeforeCall = useFemaleCallStore((s) => s.statusBeforeCall);
  const pendingCallEarnings = useFemaleCallStore((s) => s.pendingEarnings);
  const setPendingCallEarnings = useFemaleCallStore((s) => s.setPendingEarnings);

  const chatPhase = useFemaleChatStore((s) => s.phase);
  const setChatPhase = useFemaleChatStore((s) => s.setChatPhase);
  const endChatSession = useFemaleChatStore((s) => s.endChatSession);
  const statusBeforeChat = useFemaleChatStore((s) => s.statusBeforeChat);
  const pendingChatEarnings = useFemaleChatStore((s) => s.pendingEarnings);
  const setPendingChatEarnings = useFemaleChatStore((s) => s.setPendingEarnings);

  const pendingEarnings = mode === "call" ? pendingCallEarnings : pendingChatEarnings;
  const handleDismissEarnings = useCallback(() => {
    if (mode === "call") {
      setPendingCallEarnings(null);
    } else {
      setPendingChatEarnings(null);
    }
  }, [mode, setPendingCallEarnings, setPendingChatEarnings]);

  const phase: FemaleCallSessionPhase | FemaleChatSessionPhase =
    mode === "call" ? callPhase : chatPhase;
  const setPhase = mode === "call" ? setCallPhase : setChatPhase;
  const endSession = mode === "call" ? endCallSession : endChatSession;

  const setupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** Skip "Go offline" confirm when leaving for incoming session or confirmed offline. */
  const allowLeaveWithoutConfirmRef = useRef(false);
  const [incomingChatResetKey, setIncomingChatResetKey] = useState(0);
  const [incomingCallResetKey, setIncomingCallResetKey] = useState(0);
  const [walletBalance, setWalletBalance] = useState(0);
  const [verification, setVerification] = useState<FemaleVerificationSnapshot | null>(null);

  const avatarSource = useMemo(() => {
    const local = FEMALE_AVATARS.find((avatar) => avatar.id === avatarId);
    return local?.source ?? { uri: MOCK_AVATAR_URI };
  }, [avatarId]);

  const clearSetupTimer = useCallback(() => {
    if (setupTimerRef.current) {
      clearTimeout(setupTimerRef.current);
      setupTimerRef.current = null;
    }
  }, []);

  const handleGoOffline = useCallback(() => {
    clearSetupTimer();
    if (sessionUserId) {
      void setModelOfflineFromApp(sessionUserId);
    }
    endSession();
    allowLeaveWithoutConfirmRef.current = true;
    navigation.goBack();
  }, [clearSetupTimer, endSession, navigation, sessionUserId]);

  const confirmGoOffline = useCallback(() => {
    Alert.alert("Go offline", "Do you want to go offline?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Confirm",
        style: "destructive",
        onPress: handleGoOffline,
      },
    ]);
  }, [handleGoOffline]);

  const isWaitingOnline = phase === "online";
  const isInSessionUi = phase === "in_call" || phase === "in_chat";

  useModelPresenceHeartbeat(
    sessionUserId,
    isWaitingOnline || isInSessionUi
  );

  // Only mark offline on background while on the waiting screen — not during
  // incoming/active session (mic permission / AppState "inactive" would pop modals).
  const handleGoOfflineRef = useRef(handleGoOffline);
  handleGoOfflineRef.current = handleGoOffline;

  useModelAppBackgroundOffline(sessionUserId, isWaitingOnline, () => {
    handleGoOfflineRef.current();
  }, BACKGROUND_GRACE_MS);

  const handleIncomingCall = useCallback(
    (session: CallSessionRow) => {
      void (async () => {
        const profile = await getCallerProfileForSession(session.caller_user_id);
        allowLeaveWithoutConfirmRef.current = true;
        navigation.replace("FemaleIncomingCall", {
          sessionId: session.id,
          channelName: session.channel_name,
          callerName: profile?.nickname?.trim() || "User",
          callerAvatarId: profile?.avatar_url ?? null,
          callType: session.call_type,
        });
      })();
    },
    [navigation]
  );

  useFocusEffect(
    useCallback(() => {
      if (mode !== "call" || !sessionUserId) return;

      setIncomingCallResetKey((key) => key + 1);

      void (async () => {
        const ongoing = await getOngoingCallSessionForReceiver(sessionUserId);
        const store = useFemaleCallStore.getState();

        if (!ongoing && store.phase === "in_call") {
          setCallPhase("online");
        }

        const fallback =
          store.statusBeforeCall ??
          (store.onlineAllowsVideo
            ? MODEL_ONLINE_STATUS.VOICE_AND_VIDEO
            : MODEL_ONLINE_STATUS.VOICE_CALL);

        await ensureModelDiscoverableAfterCall(sessionUserId, fallback);
      })();
    }, [mode, sessionUserId, setCallPhase])
  );

  const handleIncomingChat = useCallback(
    (session: ChatSessionRow) => {
      void (async () => {
        const profile = await getCallerProfileForSession(session.caller_user_id);
        allowLeaveWithoutConfirmRef.current = true;
        navigation.replace("FemaleIncomingChat", {
          sessionId: session.id,
          callerName: profile?.nickname?.trim() || "User",
          callerAvatarId: profile?.avatar_url ?? null,
        });
      })();
    },
    [navigation]
  );

  useFocusEffect(
    useCallback(() => {
      if (mode !== "chat" || !sessionUserId) return;

      setIncomingChatResetKey((key) => key + 1);

      void (async () => {
        const ongoing = await getOngoingChatSessionForReceiver(sessionUserId);
        const store = useFemaleChatStore.getState();

        if (!ongoing && store.phase === "in_chat") {
          setChatPhase("online");
        }

        await ensureModelDiscoverableAfterCall(
          sessionUserId,
          store.statusBeforeChat ?? MODEL_ONLINE_STATUS.TEXT
        );
      })();
    }, [mode, sessionUserId, setChatPhase])
  );

  useFemaleIncomingSignaling(
    sessionUserId,
    mode,
    true,
    handleIncomingCall,
    handleIncomingChat,
    mode === "call" ? incomingCallResetKey : incomingChatResetKey
  );

  useEffect(() => {
    if (!sessionUserId) return;

    void (async () => {
      if (mode === "call") {
        const ongoing = await getOngoingCallSessionForReceiver(sessionUserId);
        if (!ongoing) setCallPhase("online");
      } else {
        const ongoing = await getOngoingChatSessionForReceiver(sessionUserId);
        if (!ongoing) setChatPhase("online");
      }
    })();
  }, [mode, sessionUserId, setCallPhase, setChatPhase]);

  useEffect(() => {
    if (phase !== "online" || !sessionUserId) return;

    const fallback =
      mode === "call"
        ? statusBeforeCall ??
          (onlineAllowsVideo
            ? MODEL_ONLINE_STATUS.VOICE_AND_VIDEO
            : MODEL_ONLINE_STATUS.VOICE_CALL)
        : statusBeforeChat ?? MODEL_ONLINE_STATUS.TEXT;

    const syncDiscoverable = () => {
      void ensureModelDiscoverableAfterCall(sessionUserId, fallback);
    };

    syncDiscoverable();
    const id = setInterval(syncDiscoverable, 4000);
    return () => clearInterval(id);
  }, [
    mode,
    onlineAllowsVideo,
    phase,
    sessionUserId,
    statusBeforeCall,
    statusBeforeChat,
  ]);

  useEffect(() => {
    if (phase !== "setting_up") return;

    clearSetupTimer();
    setupTimerRef.current = setTimeout(() => {
      setPhase("online");
      setupTimerRef.current = null;
    }, SETUP_DURATION_MS);

    return clearSetupTimer;
  }, [phase, setPhase, clearSetupTimer]);

  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      confirmGoOffline();
      return true;
    });
    return () => sub.remove();
  }, [confirmGoOffline]);

  useEffect(() => {
    const unsub = navigation.addListener("beforeRemove", (event) => {
      if (allowLeaveWithoutConfirmRef.current) {
        allowLeaveWithoutConfirmRef.current = false;
        return;
      }

      const currentPhase =
        mode === "call"
          ? useFemaleCallStore.getState().phase
          : useFemaleChatStore.getState().phase;
      if (currentPhase === "idle") {
        return;
      }

      event.preventDefault();
      confirmGoOffline();
    });
    return unsub;
  }, [confirmGoOffline, mode, navigation]);

  const isSettingUp = phase === "setting_up";
  const isChat = mode === "chat";

  const refreshHeaderData = useCallback(async () => {
    if (!sessionUserId) {
      setWalletBalance(0);
      setVerification(null);
      return;
    }
    try {
      const [summary, verify] = await Promise.all([
        fetchModelLedgerSummary(sessionUserId),
        getFemaleVerificationStatus(sessionUserId),
      ]);
      setWalletBalance(summary.redeemableBalanceInr);
      setVerification(verify);
    } catch {
      setWalletBalance(0);
    }
  }, [sessionUserId]);

  useFocusEffect(
    useCallback(() => {
      void refreshHeaderData();
    }, [refreshHeaderData])
  );

  return (
    <View style={[styles.root, { paddingBottom: insets.bottom }]}>
      <StatusBar style="light" />
      {!isSettingUp ? <CallOnlineTopGradientAnimation /> : null}

      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 12) }]}>
        <FemaleTopHeader
          variant="dark"
          avatarSource={avatarSource}
          balance={walletBalance}
          onMenuPress={confirmGoOffline}
          onPressWallet={() => {}}
          showVerified={verification?.isFullyVerified === true}
        />
      </View>

      <View style={styles.main}>
        <View style={styles.sessionContainer}>
          <View style={styles.sessionDetails}>
            <View style={styles.avatarOuter}>
              <WaitScreenAvatarPulse
                avatarSource={avatarSource}
                size={150}
                ringColor={
                  isSettingUp ? colors.primary : colors.callCommunication.onlineStatus
                }
                active={phase === "online" || isSettingUp}
                avatarRingBackground={colors.callCommunication.surface}
              />
            </View>

            {isSettingUp ? (
              <Text style={styles.youLabel}>You</Text>
            ) : (
              <View style={styles.youRow}>
                <Text style={styles.youLabel}>You</Text>
                <View style={styles.onlineBadge}>
                  <View style={styles.onlineBadgeDot} />
                  <Text style={styles.onlineBadgeText}>Online</Text>
                </View>
              </View>
            )}

            {!isSettingUp && isChat ? (
              <View style={styles.chatModePill}>
                <View style={styles.chatModePillIcon}>
                  <Ionicons name="chatbubbles" size={24} color={colors.text.white} />
                </View>
                <View style={styles.chatModePillLabel}>
                  <Text style={styles.chatModePillText}>Chat Mode</Text>
                </View>
              </View>
            ) : null}
            {!isSettingUp && mode === "call" && onlineAllowsVideo ? (
              <View style={styles.chatModePill}>
                <View style={[styles.chatModePillIcon, styles.videoModePillIcon]}>
                  <Ionicons name="videocam" size={24} color={colors.text.white} />
                </View>
                <View style={[styles.chatModePillLabel, styles.videoModePillLabel]}>
                  <Text style={styles.chatModePillText}>Video enabled</Text>
                </View>
              </View>
            ) : null}
          </View>

          {isSettingUp ? (
            <View style={styles.statusCard}>
              <View style={styles.statusRow}>
                <CallSetupProgressIndicator />
                <Text style={styles.settingUpTitle}>Setting up...</Text>
              </View>
              <Text style={styles.settingUpSubtitle}>
                Please wait, it won&apos;t take long.
              </Text>
            </View>
          ) : (
            <View style={[styles.statusCard, styles.statusCardOnline]}>
              <View style={styles.onlineStatusDot} />
              <Text style={styles.onlineTitle}>You are Online</Text>
            </View>
          )}
        </View>

        {!isSettingUp ? (
          <View style={styles.messagesFooter}>
            <WaitScreenRotatingMessages variant="dark" />
          </View>
        ) : null}
      </View>

      <ModelSessionEarningsModal
        visible={pendingEarnings != null}
        summary={pendingEarnings}
        onDismiss={handleDismissEarnings}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.callCommunication.surface,
  },
  topBar: {
    paddingHorizontal: 16,
    zIndex: 2,
  },
  main: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  sessionContainer: {
    alignItems: "center",
    gap: 48,
    width: "100%",
    maxWidth: STATUS_CARD_WIDTH,
  },
  sessionDetails: {
    alignItems: "center",
    gap: 16,
  },
  avatarOuter: {
    alignItems: "center",
    justifyContent: "center",
  },
  youRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  youLabel: {
    fontFamily: "Poppins_400Regular",
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: 0.5,
    color: colors.text.white,
  },
  onlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.callCommunication.whiteContainer,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 50,
  },
  onlineBadgeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.callCommunication.onlineStatus,
  },
  onlineBadgeText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.callCommunication.onSurface,
  },
  chatModePill: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
  },
  chatModePillIcon: {
    width: 38,
    height: 38,
    borderRadius: 99,
    backgroundColor: colors.primary,
    borderWidth: 4,
    borderColor: "#F6F6F8",
    alignItems: "center",
    justifyContent: "center",
    marginRight: -16,
    zIndex: 2,
  },
  chatModePillLabel: {
    backgroundColor: colors.primary,
    paddingLeft: 30,
    paddingRight: 16,
    paddingVertical: 8,
    borderTopRightRadius: 50,
    borderBottomRightRadius: 50,
    minHeight: 38,
    justifyContent: "center",
  },
  chatModePillText: {
    fontFamily: "Poppins_500Medium",
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0.5,
    color: colors.text.white,
  },
  videoModePillIcon: {
    backgroundColor: colors.callCommunication.primary,
  },
  videoModePillLabel: {
    backgroundColor: colors.callCommunication.primary,
  },
  statusCard: {
    width: Math.min(STATUS_CARD_WIDTH, Dimensions.get("window").width - 32),
    minHeight: 106,
    backgroundColor: colors.callCommunication.statusCard,
    borderRadius: 12,
    padding: 16,
    gap: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  statusCardOnline: {
    flexDirection: "row",
    gap: 16,
  },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 19,
  },
  settingUpTitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: colors.callCommunication.primary,
  },
  settingUpSubtitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 16,
    lineHeight: 18,
    letterSpacing: 0.5,
    color: colors.text.white,
    textAlign: "center",
    alignSelf: "stretch",
  },
  onlineStatusDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.callCommunication.onlineStatus,
  },
  onlineTitle: {
    fontFamily: "Poppins_400Regular",
    fontSize: 24,
    lineHeight: 32,
    color: colors.callCommunication.onlineStatus,
  },
  messagesFooter: {
    position: "absolute",
    bottom: 48,
    left: 16,
    right: 16,
  },
});
