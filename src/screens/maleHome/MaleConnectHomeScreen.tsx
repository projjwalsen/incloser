import React, { useCallback, useMemo, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import GradientBackground from "../../components/GradientBackground";
import TopHeader from "../../components/maleHome/TopHeader";
import PromoBanner from "../../components/maleHome/PromoBanner";
import CategoryTabs, { type Category } from "../../components/maleHome/CategoryTabs";
import FriendCard from "../../components/maleHome/FriendCard";
import { colors } from "../../theme/colors";
import type { FriendItem } from "../../constants/mockFriends";
import { useOnlineModels } from "../../hooks/useOnlineModels";
import { useMaleDisplayName } from "../../hooks/useMaleDisplayName";
import { useMaleHomeMenu } from "../../context/MaleHomeMenuContext";
import type { OnlineModelsMode } from "../../services/supabase/onlineModels.service";
import type { AuthStackParamList } from "../../navigation/types";
import { useAuthStore } from "../../store/authStore";
import { useOnboardingStore } from "../../store/onboardingStore";
import { AVATARS } from "../../constants/avatars";
import { env } from "../../config/env";
import { createCallSession } from "../../services/supabase/callSessions.service";
import { createChatSession } from "../../services/supabase/chatSessions.service";
import {
  restoreModelAfterRemoteCallEnd,
  restoreModelAfterRemoteChatEnd,
} from "../../services/supabase/femaleCallBusy.service";
import {
  checkWalletCanStartSession,
  INSUFFICIENT_BALANCE_MESSAGE,
} from "../../services/supabase/billing.service";
import { useWalletBalance } from "../../hooks/useWalletBalance";
import { useBillingRate } from "../../hooks/useBillingSettings";
import { MALE_TAB_BAR_RESERVED_HEIGHT } from "../../navigation/MaleGlassTabBar";

type MaleConnectHomeScreenProps = {
  mode: OnlineModelsMode;
};

const COPY: Record<
  OnlineModelsMode,
  { sectionTitle: string; empty: string; random: string; cta: string }
> = {
  voice: {
    sectionTitle: "Select a friend to connect",
    empty: "No models are online for voice calls right now. Check back soon.",
    random: "Random voice call",
    cta: "call",
  },
  text: {
    sectionTitle: "Select a friend to chat",
    empty: "No models are online for text chat right now. Check back soon.",
    random: "Random chat",
    cta: "chat",
  },
};

type HomeNav = NativeStackNavigationProp<AuthStackParamList>;

export default function MaleConnectHomeScreen({ mode }: MaleConnectHomeScreenProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<HomeNav>();
  const listBottomPadding =
    MALE_TAB_BAR_RESERVED_HEIGHT + Math.max(insets.bottom, 10) + 16;
  const callerUserId = useAuthStore((s) => s.session?.userId);
  const { avatarId } = useOnboardingStore();
  const [selectedCategory, setSelectedCategory] = useState<Category>("All");
  const { balanceInr, refresh: refreshBalance } = useWalletBalance(callerUserId);
  const [placingCall, setPlacingCall] = useState(false);
  const [startingChat, setStartingChat] = useState(false);
  const { displayName } = useMaleDisplayName();
  const { openMenu } = useMaleHomeMenu();
  const { models, loading, refreshing, refresh } = useOnlineModels(mode);
  const rateInrPerMin = useBillingRate(mode === "text" ? "text" : "voice");
  const copy = COPY[mode];

  const filteredModels = useMemo(() => {
    if (selectedCategory === "All") return models;
    return models.filter((model) =>
      model.tags.some(
        (tag) => tag.toLowerCase() === selectedCategory.toLowerCase()
      )
    );
  }, [models, selectedCategory]);

  const avatarSource =
    AVATARS.find((a) => a.id === avatarId)?.source ?? AVATARS[0]?.source;

  const handlePressMenu = () => {
    openMenu();
  };

  const handlePressAvatar = () => {
    navigation.navigate("SelectAvatar", { from: "other" });
  };

  useFocusEffect(
    useCallback(() => {
      void refreshBalance();
    }, [refreshBalance])
  );

  const handlePressAddMoney = () => {
    navigation.navigate("MaleWalletTopUp");
  };

  const handlePressRandom = () => {
    if (!models.length) {
      Alert.alert(
        mode === "voice" ? "No voice calls" : "No chat",
        copy.empty
      );
      return;
    }
    const pick = models[Math.floor(Math.random() * models.length)];
    handleConnect(pick);
  };

  const startCall = async (friend: FriendItem, callType: "voice" | "video") => {
    if (!callerUserId) {
      Alert.alert("Sign in required", "Please verify your phone number first.");
      return;
    }
    if (!friend.userId) {
      Alert.alert("Unavailable", "This model cannot be called right now.");
      return;
    }
    if (placingCall) return;
    setPlacingCall(true);
    try {
      const billingMode = callType === "video" ? "video" : "voice";
      const walletCheck = await checkWalletCanStartSession(callerUserId, billingMode);
      if (!walletCheck.ok) {
        Alert.alert("Insufficient balance", INSUFFICIENT_BALANCE_MESSAGE, [
          { text: "Cancel", style: "cancel" },
          { text: "Add fund", onPress: () => navigation.navigate("MaleWalletTopUp") },
        ]);
        return;
      }
      await restoreModelAfterRemoteCallEnd(friend.userId);
      const session = await createCallSession({
        callerUserId,
        receiverUserId: friend.userId,
        callType,
      });
      navigation.navigate("MaleOutgoingCall", {
        sessionId: session.id,
        calleeName: friend.name,
        calleeAvatar: friend.avatar,
        callerAvatar: avatarSource,
        callType,
        modelUserId: friend.userId,
        calleeSupportsVideo: friend.supportsVideo,
      });
    } catch (e) {
      Alert.alert(
        "Call failed",
        e instanceof Error ? e.message : "Could not start the call."
      );
    } finally {
      setPlacingCall(false);
    }
  };

  const startChat = async (friend: FriendItem) => {
    if (!callerUserId) {
      Alert.alert("Sign in required", "Please verify your phone number first.");
      return;
    }
    if (!friend.userId) {
      Alert.alert("Unavailable", "This model cannot be chatted with right now.");
      return;
    }
    if (startingChat) return;
    setStartingChat(true);
    try {
      const walletCheck = await checkWalletCanStartSession(callerUserId, "text");
      if (!walletCheck.ok) {
        Alert.alert("Insufficient balance", INSUFFICIENT_BALANCE_MESSAGE, [
          { text: "Cancel", style: "cancel" },
          { text: "Add fund", onPress: () => navigation.navigate("MaleWalletTopUp") },
        ]);
        return;
      }
      await restoreModelAfterRemoteChatEnd(friend.userId);
      const session = await createChatSession({
        callerUserId,
        receiverUserId: friend.userId,
      });
      navigation.navigate("MaleOutgoingChat", {
        sessionId: session.id,
        peerName: friend.name,
        peerAvatar: friend.avatar,
        callerAvatar: avatarSource,
        modelUserId: friend.userId,
      });
    } catch (e) {
      Alert.alert(
        "Chat failed",
        e instanceof Error ? e.message : "Could not start chat."
      );
    } finally {
      setStartingChat(false);
    }
  };

  const handleConnect = async (friend: FriendItem) => {
    if (mode === "voice") {
      await startCall(friend, "voice");
      return;
    }
    await startChat(friend);
  };

  const listHeader = (
    <>
      <View style={styles.greetingContainer}>
        <Text style={styles.greeting}>Hi {displayName} !</Text>
      </View>

      <View style={styles.bannerContainer}>
        <PromoBanner
          mode={mode}
          rateInrPerMin={rateInrPerMin}
          onPressRandom={handlePressRandom}
        />
      </View>

      <View style={styles.sectionTitleContainer}>
        <Text style={styles.sectionTitle}>{copy.sectionTitle}</Text>
      </View>

      <CategoryTabs value={selectedCategory} onChange={setSelectedCategory} />
    </>
  );

  return (
    <GradientBackground>
      <View style={styles.container}>
        <TopHeader
          balance={balanceInr}
          avatarSource={avatarSource}
          onPressMenu={handlePressMenu}
          onPressAddMoney={handlePressAddMoney}
          onPressAvatar={handlePressAvatar}
        />

        {loading && !refreshing ? (
          <View style={styles.loadingWrap}>
            {listHeader}
            <ActivityIndicator
              size="large"
              color={colors.button.primary}
              style={styles.loader}
            />
          </View>
        ) : (
          <FlatList
            data={filteredModels}
            keyExtractor={(item) => item.id}
            ListHeaderComponent={listHeader}
            renderItem={({ item }) => (
              <FriendCard
                friend={item}
                mode={copy.cta as "call" | "chat"}
                onPressCTA={handleConnect}
              />
            )}
            style={styles.list}
            contentContainerStyle={[
              styles.listContent,
              { paddingBottom: listBottomPadding },
            ]}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={refresh}
                tintColor={colors.button.primary}
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                {!env.isSupabaseConfigured ? (
                  <Text style={styles.emptyText}>
                    Supabase is not configured. Add EXPO_PUBLIC_SUPABASE_URL and
                    EXPO_PUBLIC_SUPABASE_ANON_KEY to a .env file, then restart
                    the app with: npx expo start -c
                  </Text>
                ) : (
                  <Text style={styles.emptyText}>
                    {selectedCategory === "All"
                      ? copy.empty
                      : `No online models in ${selectedCategory}`}
                  </Text>
                )}
              </View>
            }
          />
        )}
      </View>
    </GradientBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  greetingContainer: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
  },
  greeting: {
    fontFamily: "Poppins_500Medium",
    fontSize: 20,
    lineHeight: 28,
    letterSpacing: 0.3,
    color: colors.femaleHome.onSurface,
  },
  bannerContainer: {
    paddingHorizontal: 16,
  },
  sectionTitleContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 4,
  },
  sectionTitle: {
    fontFamily: "Poppins_500Medium",
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0.3,
    color: colors.femaleHome.onSurface,
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    flexGrow: 1,
  },
  loadingWrap: {
    flex: 1,
    paddingHorizontal: 16,
    paddingBottom: 48,
  },
  loader: {
    marginTop: 24,
  },
  emptyContainer: {
    paddingVertical: 40,
    alignItems: "center",
    paddingHorizontal: 16,
  },
  emptyText: {
    fontFamily: "Poppins_400Regular",
    fontSize: 14,
    lineHeight: 16,
    letterSpacing: 0.5,
    color: colors.femaleHome.onSurfaceVariant,
    textAlign: "center",
  },
});
