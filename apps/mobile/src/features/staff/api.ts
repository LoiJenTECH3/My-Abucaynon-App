import { staffSummarySchema } from "@abucaynon/shared";
import { useQuery } from "@tanstack/react-query";

import { useMe } from "@/features/me/api";
import { useApi } from "@/lib/api";

export const staffKeys = { summary: ["staff", "summary"] as const };

/** Queue counts for the staff dashboard. The API checks each queue's permission. */
export function useStaffSummary() {
  const api = useApi();
  const { data: me } = useMe();
  return useQuery({
    queryKey: staffKeys.summary,
    queryFn: ({ signal }) => api("/staff/summary", { schema: staffSummarySchema, signal }),
    enabled: Boolean(me?.isStaff),
  });
}
