import { requireSupabase } from "../../lib/supabase";
import {
  FEMALE_NOTICE_PLACEHOLDERS,
  FEMALE_TUTORIAL_PLACEHOLDERS,
  type FemaleNoticeItem,
  type FemaleTutorialItem,
} from "../../constants/femaleHomeContent";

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
  sortOrder?: number;
};

export async function fetchFemaleTutorialVideos(): Promise<FemaleTutorialItem[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc("get_female_tutorial_videos_public");
  if (error || !data) {
    if (__DEV__) console.warn("[femaleHomeCms] tutorials:", error?.message);
    return [...FEMALE_TUTORIAL_PLACEHOLDERS];
  }
  const rows = data as TutorialRpcRow[];
  if (!Array.isArray(rows) || rows.length === 0) {
    return [...FEMALE_TUTORIAL_PLACEHOLDERS];
  }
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
  if (error || !data) {
    if (__DEV__) console.warn("[femaleHomeCms] notice board:", error?.message);
    return [...FEMALE_NOTICE_PLACEHOLDERS];
  }
  const rows = data as NoticeRpcRow[];
  if (!Array.isArray(rows) || rows.length === 0) {
    return [...FEMALE_NOTICE_PLACEHOLDERS];
  }
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    subtitle: row.subtitle ?? undefined,
    imageUrl: row.imageUrl ?? undefined,
    accent: row.accent ?? "#DB2777",
    actionKey: row.actionKey ?? undefined,
  }));
}
