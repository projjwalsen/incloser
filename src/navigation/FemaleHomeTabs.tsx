import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import FemaleDashboardScreen from "../screens/femaleHome/FemaleDashboardScreen";
import FemaleRequestsScreen from "../screens/femaleHome/FemaleRequestsScreen";
import FemaleProfileScreen from "../screens/femaleHome/FemaleProfileScreen";

export type FemaleTabsParamList = {
  DashboardTab: undefined;
  RequestsTab: undefined;
  ProfileTab: undefined;
};

const Tab = createBottomTabNavigator<FemaleTabsParamList>();

export default function FemaleHomeTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#FF6B9D",
        tabBarInactiveTintColor: "#9CA3AF",
        tabBarStyle: { display: "none" },
      }}
    >
      <Tab.Screen
        name="DashboardTab"
        component={FemaleDashboardScreen}
        options={{ title: "Call" }}
      />
      <Tab.Screen
        name="RequestsTab"
        component={FemaleRequestsScreen}
        options={{ title: "Chat" }}
      />
      <Tab.Screen
        name="ProfileTab"
        component={FemaleProfileScreen}
        options={{ title: "History" }}
      />
    </Tab.Navigator>
  );
}
