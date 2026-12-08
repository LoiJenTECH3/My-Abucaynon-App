import { lostFoundPageSchema } from "@abucaynon/shared";
import { useInfiniteQuery } from "@tanstack/react-query";

import { useApi } from "@/lib/api";

export function useLostFound(type: "lost" | "found" | null, q: string) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: ["lost-found", type, q] as const,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      if (type) qs.set("type", type);
      if (q.trim()) qs.set("q", q.trim());
      return api(`/lost-found?${qs.toString()}`, { schema: lostFoundPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}
