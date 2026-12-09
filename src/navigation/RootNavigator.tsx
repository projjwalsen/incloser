import React, { useEffect, useState } from "react";
import { ActivityIndicator, View, StyleSheet } from "react-native";
import AuthStack from "./AuthStack";
import { resolveInitialAuthRoute } from "./resolveInitialAuthRoute";
import { getLocalUserSession } from "../services/supabase/session.service";
import { useAuthStore, isSessionValid } from "../store/authStore";
import type { AuthStackParamList } from "./types";

type BootstrapState = {
  ready: boolean;
  initialRoute: keyof AuthStackParamList;
};

export default function RootNavigator() {
  const hydrated = useAuthStore((s) => s.hydrated);
  const session = useAuthStore((s) => s.session);
  const clearSession = useAuthStore((s) => s.clearSession);

  const [bootstrap, setBootstrap] = useState<BootstrapState>({
    ready: false,
    initialRoute: "Welcome",
  });

  useEffect(() => {
    if (!hydrated) return;

    let cancelled = false;

    (async () => {
      if (session && !isSessionValid(session)) {
        clearSession();
      }

      const local = await getLocalUserSession();
      if (cancelled) return;

      const activeSession = isSessionValid(useAuthStore.getState().session)
        ? useAuthStore.getState().session
        : null;

      const initialRoute = resolveInitialAuthRoute(local, activeSession);
      setBootstrap({ ready: true, initialRoute });
    })();

    return () => {
      cancelled = true;
    };
  }, [hydrated, session, clearSession]);

  if (!hydrated || !bootstrap.ready) {
    return (
      <View style={styles.boot}>
        <ActivityIndicator size="large" color="#E04789" />
      </View>
    );
  }

  return <AuthStack initialRouteName={bootstrap.initialRoute} />;
}

const styles = StyleSheet.create({
  boot: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFF5F9",
  },
});
