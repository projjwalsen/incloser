import React, { Component, Suspense, useCallback } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { ModelSessionEarningsModal } from "../components/billing/ModelSessionEarningsModal";
import { useFemaleCallStore } from "../store/femaleCallStore";
import { useFemaleChatStore } from "../store/femaleChatStore";

const FemaleHomeTabs = React.lazy(() => import("./FemaleHomeTabs"));

function PendingEarningsHost() {
  const callEarnings = useFemaleCallStore((s) => s.pendingEarnings);
  const setCallEarnings = useFemaleCallStore((s) => s.setPendingEarnings);
  const chatEarnings = useFemaleChatStore((s) => s.pendingEarnings);
  const setChatEarnings = useFemaleChatStore((s) => s.setPendingEarnings);

  // Call earnings take precedence (they're shown first, then chat earnings on dismiss).
  const summary = callEarnings ?? chatEarnings;
  const handleDismiss = useCallback(() => {
    if (callEarnings) {
      setCallEarnings(null);
    } else if (chatEarnings) {
      setChatEarnings(null);
    }
  }, [callEarnings, chatEarnings, setCallEarnings, setChatEarnings]);

  return (
    <ModelSessionEarningsModal
      visible={summary != null}
      summary={summary}
      onDismiss={handleDismiss}
    />
  );
}

type BoundaryState = { error: Error | null };

class FemaleHomeChunkBoundary extends Component<
  { children: React.ReactNode },
  BoundaryState
> {
  state: BoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): BoundaryState {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <View
          style={{
            flex: 1,
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
          }}
        >
          <Text style={{ textAlign: "center", fontSize: 16 }}>
            Home screen failed to load. Close the app fully and reopen, or run Expo with
            --clear.
          </Text>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function FemaleHomeLazy() {
  return (
    <FemaleHomeChunkBoundary>
      <Suspense
        fallback={
          <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
            <ActivityIndicator size="large" />
          </View>
        }
      >
        <View style={{ flex: 1 }}>
          <FemaleHomeTabs />
          <PendingEarningsHost />
        </View>
      </Suspense>
    </FemaleHomeChunkBoundary>
  );
}
