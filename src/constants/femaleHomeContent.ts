/** Placeholder CMS content — wire to admin panel later. */

export type FemaleTutorialItem = {
  id: string;
  title: string;
  thumbnailUrl?: string;
  videoUrl?: string;
};

export type FemaleNoticeDisplayStyle = "growth_card" | "highlight_banner";

export type FemaleNoticeItem = {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  accent: string;
  actionKey?: string;
  iconKey?: string;
  detailBody?: string;
  cardCtaLabel?: string;
  detailCtaLabel?: string;
  detailCtaUrl?: string;
  displayStyle?: FemaleNoticeDisplayStyle;
};

export function splitFemaleNotices(items: FemaleNoticeItem[]) {
  const highlightBanners = items.filter((i) => i.displayStyle === "highlight_banner");
  const growthCards = items.filter((i) => i.displayStyle !== "highlight_banner");
  return { highlightBanners, growthCards };
}

export const FEMALE_TUTORIAL_PLACEHOLDERS: FemaleTutorialItem[] = [
  { id: "go-online", title: "How to go online" },
  { id: "earn-more", title: "Earn more on calls" },
  { id: "stay-safe", title: "Stay safe & private" },
];

export const FEMALE_NOTICE_PLACEHOLDERS: FemaleNoticeItem[] = [
  {
    id: "rank",
    title: "Upgrade your rank",
    subtitle: "Higher rank, higher earnings. Unlock more call opportunities.",
    accent: "#059669",
  },
  {
    id: "safe",
    title: "Be safe",
    subtitle: "Keep your identity hidden",
    accent: "#059669",
  },
  {
    id: "more",
    title: "Tips & updates",
    subtitle: "More coming soon",
    accent: "#DB2777",
  },
];
