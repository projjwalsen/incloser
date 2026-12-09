import { useEffect, useState } from "react";
import {
  fetchBillingSettings,
  rateForMode,
  type BillingSettings,
} from "../services/supabase/billing.service";

type BillingMode = "text" | "voice" | "video";

export function useBillingSettings() {
  const [settings, setSettings] = useState<BillingSettings | null>(null);

  useEffect(() => {
    void fetchBillingSettings()
      .then(setSettings)
      .catch(() => setSettings(null));
  }, []);

  return settings;
}

export function useBillingRate(mode: BillingMode): number {
  const settings = useBillingSettings();
  if (settings) return rateForMode(settings, mode);
  if (mode === "text") return 2;
  if (mode === "video") return 10;
  return 5;
}
