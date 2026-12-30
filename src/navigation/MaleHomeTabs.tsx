import React, { useCallback, useState } from "react";
import { Alert } from "react-native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";

import MaleConnectHomeScreen from "../screens/maleHome/MaleConnectHomeScreen";
import HistoryScreen from "../screens/maleHome/HistoryScreen";
import { MaleHomeMenuProvider, useMaleHomeMenu } from "../context/MaleHomeMenuContext";
import MaleSideMenu from "../components/maleHome/MaleSideMenu";
import { AboutUsModal } from "../components/shared/AboutUsModal";
import { LegalInfoModal } from "../components/shared/LegalInfoModal";
import { LanguageSettingsModal } from "../components/shared/LanguageSettingsModal";
import { MaleTransactionHistoryModal } from "../components/maleHome/maleMenu/MaleMenuModals";
import { MaleSessionSpendingModal } from "../components/billing/MaleSessionSpendingModal";
import { useMaleSessionStore } from "../store/maleSessionStore";
import { useMaleDisplayName } from "../hooks/useMaleDisplayName";
import { useWalletBalance } from "../hooks/useWalletBalance";
import { useOnboardingStore } from "../store/onboardingStore";
import { useAuthStore } from "../store/authStore";
import { clearLocalUserSession } from "../services/supabase/session.service";
import { clearMaleDisplayNameCache } from "../services/maleProfileCache.service";
import { AVATARS } from "../constants/avatars";
import type { AuthStackParamList } from "./types";
import type { MaleMenuItemKey } from "../constants/maleSideMenu";
import type { LegalScreen } from "../constants/legalContent";
import {
  openContactUs,
  promptDeleteAccount,
  rateApp,
  shareApp,
} from "../utils/maleMenuActions";
import { maleGlassTabBarScreenOptions } from "./maleTabBarStyles";
import { MaleGlassTabBar } from "./MaleGlassTabBar";

type MaleTabsParamList = {
  ChatTab: undefined;
  CallTab: undefined;
  HistoryTab: undefined;
};

const Tab = createBottomTabNavigator<MaleTabsParamList>();

type AuthNav = NativeStackNavigationProp<AuthStackParamList>;

function MaleCallTabScreen() {
  return <MaleConnectHomeScreen mode="voice" />;
}

function MaleChatTabScreen() {
  return <MaleConnectHomeScreen mode="text" />;
}

function MaleHomeTabsContent() {
  const navigation = useNavigation<AuthNav>();
  const { menuVisible, closeMenu } = useMaleHomeMenu();
  const { displayName } = useMaleDisplayName();
  const { avatarId } = useOnboardingStore();
  const sessionUserId = useAuthStore((s) => s.session?.userId ?? null);
  const { balanceInr: walletBalance, refresh: refreshWallet } = useWalletBalance(sessionUserId);
  const [transactionsVisible, setTransactionsVisible] = useState(false);
  const [languagesVisible, setLanguagesVisible] = useState(false);
  const [aboutVisible, setAboutVisible] = useState(false);
  const [legalScreen, setLegalScreen] = useState<LegalScreen | null>(null);
  const [logoutLoading, setLogoutLoading] = useState(false);
  const pendingSpending = useMaleSessionStore((s) => s.pendingSpending);
  const setPendingSpending = useMaleSessionStore((s) => s.setPendingSpending);

  useFocusEffect(
    useCallback(() => {
      void refreshWallet();
    }, [refreshWallet])
  );

  const selectedAvatar = AVATARS.find((a) => a.id === avatarId);
  const avatarSource = selectedAvatar?.source ?? AVATARS[0].source;

  const performLogout = useCallback(async () => {
    if (logoutLoading) return;
    setLogoutLoading(true);
    try {
      const userId = useAuthStore.getState().session?.userId;
      if (userId) {
        await clearMaleDisplayNameCache(userId);
      }
      await clearLocalUserSession();
    } catch {
      // Continue local logout.
    } finally {
      useAuthStore.getState().clearSession();
      useOnboardingStore.getState().reset();
      setLogoutLoading(false);
      closeMenu();
      navigation.reset({ index: 0, routes: [{ name: "Welcome" }] });
    }
  }, [closeMenu, logoutLoading, navigation]);

  const handleLogoutPress = () => {
    Alert.alert("Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: () => void performLogout() },
    ]);
  };

  const handleMenuItemPress = (key: MaleMenuItemKey) => {
    switch (key) {
      case "transactions":
        setTransactionsVisible(true);
        break;
      case "language":
        setLanguagesVisible(true);
        break;
      case "helpSafety":
        closeMenu();
        navigation.navigate("HelpSafety");
        break;
      case "contact":
        openContactUs();
        break;
      case "terms":
        setLegalScreen("terms");
        break;
      case "privacy":
        setLegalScreen("privacy");
        break;
      case "refund":
        setLegalScreen("refund");
        break;
      case "faq":
        setLegalScreen("faq");
        break;
      case "share":
        void shareApp();
        break;
      case "rate":
        rateApp();
        break;
      case "about":
        setAboutVisible(true);
        break;
      case "logout":
        handleLogoutPress();
        break;
      case "deleteAccount":
        promptDeleteAccount();
        break;
      default:
        break;
    }
  };

  return (
    <>
      <Tab.Navigator
        initialRouteName="CallTab"
        screenOptions={maleGlassTabBarScreenOptions}
        tabBar={(props) => <MaleGlassTabBar {...props} />}
      >
        <Tab.Screen
          name="CallTab"
          component={MaleCallTabScreen}
          options={{ title: "Call" }}
        />
        <Tab.Screen
          name="ChatTab"
          component={MaleChatTabScreen}
          options={{ title: "Chat" }}
        />
        <Tab.Screen
          name="HistoryTab"
          component={HistoryScreen}
          options={{ title: "History" }}
        />
      </Tab.Navigator>

      <MaleSideMenu
        visible={menuVisible}
        onClose={closeMenu}
        nickname={displayName}
        avatarSource={avatarSource}
        walletBalance={walletBalance}
        onItemPress={handleMenuItemPress}
        onProfilePress={() => navigation.navigate("SelectAvatar", { from: "other" })}
        onPressAddMoney={() => {
          closeMenu();
          navigation.navigate("MaleWalletTopUp");
        }}
      />
      <LanguageSettingsModal
        visible={languagesVisible}
        onClose={() => setLanguagesVisible(false)}
        userId={sessionUserId}
        mode="male"
      />
      <MaleTransactionHistoryModal
        visible={transactionsVisible}
        onClose={() => setTransactionsVisible(false)}
        userId={sessionUserId}
      />
      <AboutUsModal visible={aboutVisible} onClose={() => setAboutVisible(false)} />
      <LegalInfoModal
        visible={legalScreen !== null}
        screen={legalScreen}
        onClose={() => setLegalScreen(null)}
      />
      <MaleSessionSpendingModal
        visible={pendingSpending != null}
        summary={pendingSpending}
        onDismiss={() => setPendingSpending(null)}
      />
    </>
  );
}

export default function MaleHomeTabs() {
  return (
    <MaleHomeMenuProvider>
      <MaleHomeTabsContent />
    </MaleHomeMenuProvider>
  );
}
