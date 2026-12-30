import { requireSupabase } from "../../lib/supabase";
import type { FemaleNoticeItem, FemaleTutorialItem } from "../../constants/femaleHomeContent";

type TutorialRpcRow = {
  id: string;
  title: string;
  thumbnailUrl?: string;
  videoUrl?: string | null;
  sortOrder?: number;
};

type NoticeRpcRow = {
  id: string;
  title: string;
  subtitle?: string | null;
  imageUrl?: string | null;
  accent?: string;
  actionKey?: string | null;
  iconKey?: string | null;
  detailBody?: string | null;
  cardCtaLabel?: string | null;
  detailCtaLabel?: string | null;
  detailCtaUrl?: string | null;
  displayStyle?: string | null;
  sortOrder?: number;
};

function parseRpcRows<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  return [];
}

export async function fetchFemaleTutorialVideos(): Promise<FemaleTutorialItem[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_female_tutorial_videos_public");
  if (error) {
    if (__DEV__) {
      console.warn(
        "[femaleHomeCms] tutorials RPC failed (run supabase/cms_female_home.sql?):",
        error.message
      );
    }
    return [];
  }
  const rows = parseRpcRows<TutorialRpcRow>(data);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    thumbnailUrl: row.thumbnailUrl,
    videoUrl: row.videoUrl ?? undefined,
  }));
}

export async function fetchFemaleNoticeBoardItems(): Promise<FemaleNoticeItem[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_female_notice_board_public");
  if (error) {
    if (__DEV__) {
      console.warn(
        "[femaleHomeCms] notice board RPC failed (run supabase/cms_female_home.sql?):",
        error.message
      );
    }
    return [];
  }
  const rows = parseRpcRows<NoticeRpcRow>(data);
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    imageUrl: row.imageUrl ?? undefined,
    accent: row.accent ?? "#DB2777",
    actionKey: row.actionKey ?? undefined,
    iconKey: row.iconKey ?? "bulb-outline",
    detailBody: row.detailBody ?? undefined,
    cardCtaLabel: row.cardCtaLabel ?? "Learn more",
    detailCtaLabel: row.detailCtaLabel ?? undefined,
    detailCtaUrl: row.detailCtaUrl ?? undefined,
    displayStyle: row.displayStyle === "highlight_banner" ? "highlight_banner" : "growth_card",
  }));
}