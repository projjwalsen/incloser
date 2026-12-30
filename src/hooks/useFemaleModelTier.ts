import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import type { ModelTierProgress } from "@incloser/shared-types";
import { defaultTierProgress } from "../constants/modelTierDefaults";
import { fetchFemaleModelTierProgress } from "../services/supabase/femaleModelTier.service";

const EMPTY: ModelTierProgress = defaultTierProgress();

export function useFemaleModelTier(userId: string | null) {
  const [progress, setProgress] = useState<ModelTierProgress>(EMPTY);

  const refresh = useCallback(async () => {
    if (!userId) {
      setProgress(EMPTY);
      return;
    }
    try {
      const next = await fetchFemaleModelTierProgress(userId);
      setProgress(next);
    } catch {
      setProgress(EMPTY);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  return { progress, refresh };
}