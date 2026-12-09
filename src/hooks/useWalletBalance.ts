import { useCallback, useEffect, useState } from "react";
import { fetchWalletBalanceInr } from "../services/supabase/billing.service";

export function useWalletBalance(userId: string | null | undefined) {
  const [balanceInr, setBalanceInr] = useState(0);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    if (!userId) {
      setBalanceInr(0);
      return;
    }
    setLoading(true);
    try {
      const bal = await fetchWalletBalanceInr(userId);
      setBalanceInr(bal);
    } catch {
      if (__DEV__) console.warn("[useWalletBalance] refresh failed");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { balanceInr, loading, refresh };
}
