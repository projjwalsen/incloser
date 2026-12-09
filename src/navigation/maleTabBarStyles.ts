import type { BottomTabNavigationOptions } from "@react-navigation/bottom-tabs";
import { colors } from "../theme/colors";

export const maleGlassTabBarScreenOptions: BottomTabNavigationOptions = {
  headerShown: false,
  tabBarShowLabel: true,
  tabBarActiveTintColor: colors.primary,
  tabBarInactiveTintColor: colors.femaleHome.onSurfaceVariant,
  tabBarHideOnKeyboard: true,
  sceneStyle: {
    backgroundColor: "transparent",
  },
};
