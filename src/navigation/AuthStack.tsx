import React from "react";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import type { AuthStackParamList } from "./types";

// Onboarding (common)
import WelcomeScreen from "../screens/onboarding/WelcomeScreen";
import PhoneScreen from "../screens/auth/PhoneScreen";
import OtpScreen from "../screens/auth/OtpScreen";
import GenderScreen from "../screens/profile/GenderScreen";

// Male flow
import CreateProfileScreen from "../screens/profile/CreateProfileScreen";
import SelectAvatarScreen from "../screens/profile/SelectAvatarScreen";
import SelectLanguageScreen from "../screens/profile/SelectLanguageScreen";

// Female flow
import FemaleCreateProfileScreen from "../screens/female/FemaleCreateProfileScreen";
import FemaleSelectAvatarScreen from "../screens/female/FemaleSelectAvatarScreen";
import SelectSecondaryLanguageScreen from "../screens/female/SelectSecondaryLanguageScreen";
import AudioVerificationRecordScreen from "../screens/female/AudioVerificationRecordScreen";
import AudioVerificationSubmitScreen from "../screens/female/AudioVerificationSubmitScreen";

// App / Placeholder
import NextStepPlaceholderScreen from "../screens/profile/NextStepPlaceholderScreen";

// Male Home (Tabs)
import MaleHomeTabs from "./MaleHomeTabs";
import MaleWalletTopUpScreen from "../screens/maleHome/MaleWalletTopUpScreen";
import FemaleHomeLazy from "./FemaleHomeLazy";
import FemaleCallActiveScreen from "../screens/femaleHome/FemaleCallActiveScreen";
import FemaleChatActiveScreen from "../screens/femaleHome/FemaleChatActiveScreen";
import MaleOutgoingCallScreen from "../screens/call/MaleOutgoingCallScreen";
import FemaleIncomingCallScreen from "../screens/call/FemaleIncomingCallScreen";
import ActiveCallScreen from "../screens/call/ActiveCallScreen";
import VideoCallPrepScreen from "../screens/call/VideoCallPrepScreen";
import MaleOutgoingChatScreen from "../screens/chat/MaleOutgoingChatScreen";
import FemaleIncomingChatScreen from "../screens/chat/FemaleIncomingChatScreen";
import ActiveChatScreen from "../screens/chat/ActiveChatScreen";
import HelpSafetyScreen from "../screens/safety/HelpSafetyScreen";
import ReportSafetyConcernScreen from "../screens/safety/ReportSafetyConcernScreen";

const Stack = createNativeStackNavigator<AuthStackParamList>();

type AuthStackProps = {
  initialRouteName?: keyof AuthStackParamList;
};

export default function AuthStack({
  initialRouteName = "Welcome",
}: AuthStackProps) {
  return (
    <Stack.Navigator
      initialRouteName={initialRouteName}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Stack.Screen name="Welcome" component={WelcomeScreen} />
      <Stack.Screen name="Phone" component={PhoneScreen} />
      <Stack.Screen name="Otp" component={OtpScreen} />
      <Stack.Screen name="Gender" component={GenderScreen} />

      <Stack.Screen name="CreateProfile" component={CreateProfileScreen} />
      <Stack.Screen name="SelectAvatar" component={SelectAvatarScreen} />
      <Stack.Screen name="SelectLanguage" component={SelectLanguageScreen} />

      <Stack.Screen name="FemaleCreateProfile" component={FemaleCreateProfileScreen} />
      <Stack.Screen name="FemaleSelectAvatar" component={FemaleSelectAvatarScreen} />
      <Stack.Screen
        name="SelectSecondaryLanguage"
        component={SelectSecondaryLanguageScreen}
      />
      <Stack.Screen
        name="AudioVerificationRecord"
        component={AudioVerificationRecordScreen}
      />
      <Stack.Screen
        name="AudioVerificationSubmit"
        component={AudioVerificationSubmitScreen}
      />

      <Stack.Screen name="MaleHome" component={MaleHomeTabs} />
      <Stack.Screen
        name="MaleWalletTopUp"
        component={MaleWalletTopUpScreen}
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="HelpSafety"
        component={HelpSafetyScreen}
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="ReportSafetyConcern"
        component={ReportSafetyConcernScreen}
        options={{ animation: "slide_from_right" }}
      />
      <Stack.Screen
        name="MaleOutgoingCall"
        component={MaleOutgoingCallScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen
        name="FemaleIncomingCall"
        component={FemaleIncomingCallScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen
        name="VideoCallPrep"
        component={VideoCallPrepScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen
        name="ActiveCall"
        component={ActiveCallScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen
        name="MaleOutgoingChat"
        component={MaleOutgoingChatScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen
        name="FemaleIncomingChat"
        component={FemaleIncomingChatScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen
        name="ActiveChat"
        component={ActiveChatScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen name="FemaleHome" component={FemaleHomeLazy} />
      <Stack.Screen
        name="FemaleCallActive"
        component={FemaleCallActiveScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />
      <Stack.Screen
        name="FemaleChatActive"
        component={FemaleChatActiveScreen}
        options={{ presentation: "fullScreenModal", animation: "fade" }}
      />

      <Stack.Screen name="NextStepPlaceholder" component={NextStepPlaceholderScreen} />
    </Stack.Navigator>
  );
}
