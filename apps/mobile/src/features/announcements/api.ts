import { announcementPageSchema, announcementSchema, type AnnouncementCategory } from "@abucaynon/shared";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useApi } from "@/lib/api";

export const announcementKeys = {
  all: ["announcements"] as const,
  list: (category: AnnouncementCategory | null) => ["announcements", "list", category] as const,
  highlighted: ["announcements", "highlighted"] as const,
  detail: (id: string) => ["announcements", "detail", id] as const,
};

export function useAnnouncements(category: AnnouncementCategory | null) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: announcementKeys.list(category),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      if (category) qs.set("category", category);
      return api(`/announcements?${qs.toString()}`, { schema: announcementPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** Pinned and urgent items for the Home preview. */
export function useHighlightedAnnouncements() {
  const api = useApi();
  return useQuery({
    queryKey: announcementKeys.highlighted,
    queryFn: ({ signal }) =>
      api("/announcements?highlighted=true&limit=5", { schema: announcementPageSchema, signal }),
  });
}

export function useAnnouncement(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: announcementKeys.detail(id),
    queryFn: ({ signal }) => api(`/announcements/${id}`, { schema: announcementSchema, signal }),
  });
}
