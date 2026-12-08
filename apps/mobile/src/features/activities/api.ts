import { activityPageSchema, activitySchema, type Activity } from "@abucaynon/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api";

export const activityKeys = {
  all: ["activities"] as const,
  list: ["activities", "list"] as const,
  upcoming: ["activities", "upcoming"] as const,
  detail: (id: string) => ["activities", "detail", id] as const,
};

export function useActivities() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: activityKeys.list,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      return api(`/activities?${qs.toString()}`, { schema: activityPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** Next few activities for the Home preview. */
export function useUpcomingActivities() {
  const api = useApi();
  return useQuery({
    queryKey: activityKeys.upcoming,
    queryFn: ({ signal }) => api("/activities?limit=3", { schema: activityPageSchema, signal }),
  });
}

export function useActivity(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: activityKeys.detail(id),
    queryFn: ({ signal }) => api(`/activities/${id}`, { schema: activitySchema, signal }),
  });
}

/** "Remind me" toggle. The API answers NOT_VERIFIED for unverified residents. */
export function useToggleReminder() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, remind }: { id: string; remind: boolean }) =>
      api(`/activities/${id}/reminder`, { method: "PUT", body: { remind }, schema: activitySchema }),
    onSuccess: (activity: Activity) => {
      qc.setQueryData(activityKeys.detail(activity.id), activity);
      void qc.invalidateQueries({ queryKey: activityKeys.all });
    },
  });
}
