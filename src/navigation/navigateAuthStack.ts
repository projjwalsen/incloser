import {
  CommonActions,
  type NavigationProp,
  type ParamListBase,
} from "@react-navigation/native";

import type { AuthStackParamList } from "./types";

type AuthStackRoute = keyof AuthStackParamList;

function getRootNavigator(
  navigation: NavigationProp<ParamListBase>
): NavigationProp<ParamListBase> {
  let root: NavigationProp<ParamListBase> = navigation;
  let parent = root.getParent();
  while (parent) {
    root = parent;
    parent = root.getParent();
  }
  return root;
}

/** Reset root Auth stack to a single screen (e.g. after OTP). */
export function resetAuthStack(
  navigation: NavigationProp<ParamListBase>,
  screen: AuthStackRoute
): void {
  navigation.dispatch(
    CommonActions.reset({
      index: 0,
      routes: [{ name: screen }],
    })
  );
}

/** Navigate to a screen on the root Auth stack from nested tab/home screens. */
export function navigateAuthStack(
  navigation: NavigationProp<ParamListBase>,
  screen: AuthStackRoute
): void {
  let current: NavigationProp<ParamListBase> | undefined = navigation;

  while (current) {
    const routeNames = current.getState()?.routeNames ?? [];
    if (routeNames.includes(screen)) {
      current.navigate(screen as never);
      return;
    }
    current = current.getParent() ?? undefined;
  }

  const root = getRootNavigator(navigation);
  root.dispatch(
    CommonActions.navigate({
      name: screen,
    })
  );
}
