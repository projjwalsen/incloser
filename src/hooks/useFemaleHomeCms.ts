import { useCallback, useEffect, useState } from "react";
import type { FemaleNoticeItem, FemaleTutorialItem } from "../constants/femaleHomeContent";
import {
  fetchFemaleNoticeBoardItems,
  fetchFemaleTutorialVideos,
} from "../services/supabase/femaleHomeCms.service";

export function useFemaleHomeCms() {
  const [tutorials, setTutorials] = useState<FemaleTutorialItem[]>([]);
  const [notices, setNotices] = useState<FemaleNoticeItem[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [tutorialRows, noticeRows] = await Promise.all([
        fetchFemaleTutorialVideos(),
        fetchFemaleNoticeBoardItems(),
      ]);
      setTutorials(tutorialRows);
      setNotices(noticeRows);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { tutorials, notices, loading, refresh };
}
