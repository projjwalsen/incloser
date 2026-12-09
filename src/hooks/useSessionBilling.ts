import { useCallback, useEffect, useRef, useState } from "react";
import {
  chargeSessionMinute,
  fetchBillingSettings,
  fetchWalletBalanceInr,
  rateForMode,
  type BillingSettings,
} from "../services/supabase/billing.service";

type BillingMode = "text" | "voice" | "video";

type Options = {
  /** Charge per minute when true (e.g. remote party joined). */
  enabled: boolean;
  /** Load wallet balance for display before billing starts. */
  preloadBalance?: boolean;
  sessionKind: "call" | "chat";
  sessionId: string;
  callerUserId: string | null;
  billingMode: BillingMode;
  elapsedSeconds: number;
  onInsufficientBalance: () => void;
};

export function useSessionBilling({
  enabled,
  preloadBalance = false,
  sessionKind,
  sessionId,
  callerUserId,
  billingMode,
  elapsedSeconds,
  onInsufficientBalance,
}: Options) {
  const [settings, setSettings] = useState<BillingSettings | null>(null);
  const [balanceInr, setBalanceInr] = useState(0);
  const [lowBalanceWarning, setLowBalanceWarning] = useState(false);
  const lastChargedMinuteRef = useRef(0);
  const chargingRef = useRef(false);
  const onInsufficientRef = useRef(onInsufficientBalance);
  onInsufficientRef.current = onInsufficientBalance;

  useEffect(() => {
    void fetchBillingSettings().then(setSettings);
  }, []);

  const refreshBalance = useCallback(async () => {
    if (!callerUserId) return;
    try {
      const bal = await fetchWalletBalanceInr(callerUserId);
      setBalanceInr(bal);
    } catch {
      if (__DEV__) console.warn("[useSessionBilling] balance refresh failed");
    }
  }, [callerUserId]);

  useEffect(() => {
    if (!callerUserId || (!enabled && !preloadBalance)) return;
    void refreshBalance();
  }, [callerUserId, enabled, preloadBalance, refreshBalance, sessionId]);

  const rate =
    settings != null ? rateForMode(settings, billingMode) : billingMode === "text" ? 2 : billingMode === "video" ? 10 : 5;

  const reserveMinutes = settings?.reserveMinutes ?? 3;
  const disconnectMinutes = settings?.disconnectMinutes ?? 1;

  const evaluateBalance = useCallback(
    (bal: number, currentRate: number) => {
      const warn = bal < currentRate * reserveMinutes;
      const mustDisconnect = bal < currentRate * disconnectMinutes;
      setLowBalanceWarning(warn && !mustDisconnect);
      if (mustDisconnect) {
        onInsufficientRef.current();
      }
    },
    [disconnectMinutes, reserveMinutes]
  );

  const chargeMinute = useCallback(
    async (minuteIndex: number) => {
      if (!callerUserId || chargingRef.current) return;
      chargingRef.current = true;
      try {
        const result = await chargeSessionMinute(
          sessionKind,
          sessionId,
          callerUserId,
          minuteIndex
        );
        if (result.balanceInr != null) {
          setBalanceInr(result.balanceInr);
          const r = result.rateInrPerMin ?? rate;
          if (!result.ok && result.insufficient) {
            onInsufficientRef.current();
            return;
          }
          evaluateBalance(result.balanceInr, r);
        } else if (!result.ok && result.insufficient) {
          onInsufficientRef.current();
        }
        if (result.ok) {
          lastChargedMinuteRef.current = minuteIndex;
        }
      } finally {
        chargingRef.current = false;
      }
    },
    [callerUserId, evaluateBalance, rate, sessionId, sessionKind]
  );

  useEffect(() => {
    if (!enabled || !callerUserId) return;

    const targetMinute = Math.floor(elapsedSeconds / 60) + 1;
    if (targetMinute <= lastChargedMinuteRef.current) return;

    void chargeMinute(targetMinute);
  }, [chargeMinute, callerUserId, elapsedSeconds, enabled]);

  useEffect(() => {
    if (!enabled) {
      lastChargedMinuteRef.current = 0;
      setLowBalanceWarning(false);
    }
  }, [enabled, sessionId]);

  return { balanceInr, lowBalanceWarning, rateInrPerMin: rate, refreshBalance };
}
