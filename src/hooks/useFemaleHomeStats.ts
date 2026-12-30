import { useCallback, useState } from "react";
import { useFocusEffect } from "@react-navigation/native";
import { fetchFemaleModelRating } from "../services/supabase/femaleModelRating.service";
import { listSessionHistory, type SessionHistoryItem } from "../services/supabase/sessionHistory.service";
import type { FemaleHomeStats } from "../components/femaleHome/FemaleHomeStatsRow";

const DEFAULT_STATS: FemaleHomeStats = {
  rating: 0,
  ratingCount: 0,
  callsReceivedToday: 0,
  todayEarningsInr: 0,
  onlineMinutesToday: 0,
};

function isToday(iso: string) {
  if (!iso) return false;
  const d = new Date(iso);
  const now = new Date();
  return d.toDateString() === now.toDateString();
}

function isYesterday(iso: string) {
  if (!iso) return false;
  const d = new Date(iso);
  const y = new Date();
  y.setDate(y.getDate() - 1);
  return d.toDateString() === y.toDateString();
}

function aggregateSessions(sessions: SessionHistoryItem[]) {
  let callsReceivedToday = 0;
  let todayEarningsInr = 0;
  let yesterdayEarningsInr = 0;
  let onlineMinutesToday = 0;

  for (const s of sessions) {
    const amount = s.amountInr ?? 0;
    const mins = Math.round((s.durationSeconds ?? 0) / 60);
    if (isToday(s.startedAt)) {
      if (s.sessionKind === "call") callsReceivedToday += 1;
      todayEarningsInr += amount;
      onlineMinutesToday += mins;
    } else if (isYesterday(s.startedAt)) {
      yesterdayEarningsInr += amount;
    }
  }

  let earningsTrendPercent: number | null = null;
  if (yesterdayEarningsInr > 0) {
    earningsTrendPercent = ((todayEarningsInr - yesterdayEarningsInr) / yesterdayEarningsInr) * 100;
  }

  return {
    callsReceivedToday,
    todayEarningsInr,
    onlineMinutesToday,
    earningsTrendPercent,
  };
}

export function useFemaleHomeStats(userId: string | null) {
  const [stats, setStats] = useState<FemaleHomeStats>(DEFAULT_STATS);
  const [earningsTrendPercent, setEarningsTrendPercent] = useState<number | null>(null);

  const refresh = useCallback(async () => {
    if (!userId) {
      setStats(DEFAULT_STATS);
      setEarningsTrendPercent(null);
      return;
    }
    try {
      const [sessions, rating] = await Promise.all([
        listSessionHistory(userId, 80),
        fetchFemaleModelRating(userId),
      ]);
      const aggregated = aggregateSessions(sessions);
      setStats({
        rating: rating.ratingAvg,
        ratingCount: rating.ratingCount,
        callsReceivedToday: aggregated.callsReceivedToday,
        todayEarningsInr: aggregated.todayEarningsInr,
        onlineMinutesToday: aggregated.onlineMinutesToday,
      });
      setEarningsTrendPercent(aggregated.earningsTrendPercent);
    } catch {
      setStats(DEFAULT_STATS);
      setEarningsTrendPercent(null);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh])
  );

  return { stats, earningsTrendPercent, refresh };
}
