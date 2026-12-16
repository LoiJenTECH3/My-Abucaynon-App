import {
  announcementSchema,
  photoUploadAuthSchema,
  residentDetailSchema,
  requestTurnaroundSchema,
  residentsPageSchema,
  staffRequestDetailSchema,
  staffRequestsPageSchema,
  staffSummarySchema,
  type AnnouncementData,
  type DocumentTypeCode,
  type RequestTransitionData,
  type VerifyResidentData,
} from "@abucaynon/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import { useState } from "react";

import { announcementKeys } from "@/features/announcements/api";
import { useMe } from "@/features/me/api";
import { isTransient } from "@/features/reports/api";
import { uploadToImageKit, withRetry, type LocalPhoto } from "@/features/reports/photos";
import { useApi } from "@/lib/api";

export type ResidentFilters = { q: string; purokId?: number; verified?: boolean };
export type RequestFilters = { q: string; status: string; documentCode?: DocumentTypeCode };

export const staffKeys = {
  summary: ["staff", "summary"] as const,
  turnaround: ["staff", "analytics", "turnaround"] as const,
  residents: ["staff", "residents"] as const,
  residentList: (f: ResidentFilters) => ["staff", "residents", "list", f] as const,
  resident: (id: string) => ["staff", "residents", "detail", id] as const,
  requests: ["staff", "requests"] as const,
  requestList: (f: RequestFilters) => ["staff", "requests", "list", f] as const,
  request: (id: string) => ["staff", "requests", "detail", id] as const,
};

/** Requests queue, oldest first. `q` is a reference number (typed or scanned) or name words. */
export function useStaffRequests(filters: RequestFilters) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: staffKeys.requestList(filters),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20", status: filters.status });
      if (pageParam) qs.set("cursor", pageParam);
      if (filters.q.trim()) qs.set("q", filters.q.trim());
      if (filters.documentCode) qs.set("documentCode", filters.documentCode);
      return api(`/staff/requests?${qs.toString()}`, { schema: staffRequestsPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** One request with the resident's identity. Each fetch is audited by the API. */
export function useStaffRequest(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.request(id),
    queryFn: ({ signal }) => api(`/staff/requests/${id}`, { schema: staffRequestDetailSchema, signal }),
    staleTime: 60_000,
  });
}

export function useTransitionRequest(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: RequestTransitionData) =>
      api(`/staff/requests/${id}/transition`, { method: "POST", body: input, schema: staffRequestDetailSchema }),
    onSuccess: (request) => {
      qc.setQueryData(staffKeys.request(id), request);
      void qc.invalidateQueries({ queryKey: staffKeys.requests });
      void qc.invalidateQueries({ queryKey: staffKeys.summary });
    },
  });
}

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

/** Median request turnaround, this week against last week (analytics.view only). */
export function useRequestTurnaround(enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.turnaround,
    queryFn: ({ signal }) => api("/staff/analytics/turnaround", { schema: requestTurnaroundSchema, signal }),
    enabled,
  });
}

/** Residents directory, newest first, 20 per page. */
export function useResidents(filters: ResidentFilters) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: staffKeys.residentList(filters),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      if (filters.q.trim()) qs.set("q", filters.q.trim());
      if (filters.purokId) qs.set("purokId", String(filters.purokId));
      if (filters.verified !== undefined) qs.set("verified", String(filters.verified));
      return api(`/staff/residents?${qs.toString()}`, { schema: residentsPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** One resident's full record. Each fetch is audited by the API, so don't refetch needlessly. */
export function useResident(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.resident(id),
    queryFn: ({ signal }) => api(`/staff/residents/${id}`, { schema: residentDetailSchema, signal }),
    staleTime: 5 * 60_000,
  });
}

export function useVerifyResident(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: VerifyResidentData) =>
      api(`/staff/residents/${id}/verify`, { method: "POST", body: input, schema: residentDetailSchema }),
    onSuccess: (resident) => {
      qc.setQueryData(staffKeys.resident(id), resident);
      void qc.invalidateQueries({ queryKey: staffKeys.residents });
      void qc.invalidateQueries({ queryKey: staffKeys.summary });
    },
  });
}

/**
 * Creates (no `id`) or edits an announcement. A new image is uploaded first, as a
 * public ImageKit file (retried on weak connections); `removeImage` drops the
 * current one. Urgent posts are pushed to every phone by the API.
 */
/** One Idempotency-Key per open form, so a double tap or retry never posts (or alerts) twice. */
export function useSaveAnnouncement(id?: string) {
  const api = useApi();
  const qc = useQueryClient();
  const [idempotencyKey] = useState(() => Crypto.randomUUID());
  return useMutation({
    mutationFn: async ({ input, photo, removeImage }: { input: AnnouncementData; photo: LocalPhoto | null; removeImage: boolean }) => {
      let imageFileId: string | null | undefined = removeImage ? null : undefined;
      if (photo) {
        imageFileId = await withRetry(async () => {
          const auth = await api("/staff/announcements/upload-auth", { method: "POST", schema: photoUploadAuthSchema });
          return uploadToImageKit(auth, photo, { privateFile: false });
        }, isTransient);
      }
      const body = { ...input, imageFileId };
      return id
        ? api(`/staff/announcements/${id}`, { method: "PATCH", body, schema: announcementSchema })
        : api("/staff/announcements", { method: "POST", body, headers: { "Idempotency-Key": idempotencyKey }, schema: announcementSchema });
    },
    onSuccess: (saved) => {
      qc.setQueryData(announcementKeys.detail(saved.id), saved);
      void qc.invalidateQueries({ queryKey: announcementKeys.all });
    },
  });
}
