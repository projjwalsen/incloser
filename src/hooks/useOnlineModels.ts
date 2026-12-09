import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";

import type { FriendItem } from "../constants/mockFriends";
import {
  fetchOnlineModels,
  type OnlineModelsMode,
} from "../services/supabase/onlineModels.service";

const ONLINE_LIST_POLL_MS = 8000;

export function useOnlineModels(mode: OnlineModelsMode) {
  const [models, setModels] = useState<FriendItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [screenFocused, setScreenFocused] = useState(false);
  const initialLoadDone = useRef(false);

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else if (!initialLoadDone.current) {
        setLoading(true);
      }
      setError(null);

      try {
        const list = await fetchOnlineModels(mode);
        setModels(list);
        setError(null);
        initialLoadDone.current = true;
      } catch (e) {
        setModels([]);
        setError(null);
        if (__DEV__) {
          console.warn("[onlineModels]", e);
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [mode]
  );

  useFocusEffect(
    useCallback(() => {
      setScreenFocused(true);
      void load(false);
      return () => {
        setScreenFocused(false);
      };
    }, [load])
  );

  useEffect(() => {
    if (!screenFocused) return;

    const interval = setInterval(() => {
      void load(true);
    }, ONLINE_LIST_POLL_MS);

    return () => clearInterval(interval);
  }, [screenFocused, load]);

  const refresh = useCallback(() => {
    void load(true);
  }, [load]);

  return { models, loading, refreshing, error, refresh };
}
