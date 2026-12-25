import {
  announcementSchema,
  photoUploadAuthSchema,
  residentDetailSchema,
  requestTurnaroundSchema,
  residentsPageSchema,
  courtMonthSchema,
  committeesSchema,
  reportAssignOptionsSchema,
  reportAssigneesSchema,
  staffReportDetailSchema,
  staffReportsPageSchema,
  staffBorrowersPageSchema,
  staffPendingBookingsPageSchema,
  staffCourtDaySchema,
  staffInventoryDaySchema,
  staffRequestDetailSchema,
  staffRequestsPageSchema,
  staffSummarySchema,
  type AnnouncementData,
  type BookingActionData,
  type CourtBlockCreateData,
  type DocumentTypeCode,
  type FlagUserData,
  type ReportActionData,
  type ReportCategoryCode,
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
export type ReportFilters = { status: string; categoryCode?: ReportCategoryCode; purokId?: number };

export const staffKeys = {
  summary: ["staff", "summary"] as const,
  turnaround: ["staff", "analytics", "turnaround"] as const,
  bookings: ["staff", "bookings"] as const,
  courtMonth: (month: string) => ["staff", "bookings", "court-month", month] as const,
  courtDay: (date: string) => ["staff", "bookings", "court", date] as const,
  borrowers: ["staff", "bookings", "borrowers"] as const,
  pendingBookings: ["staff", "bookings", "pending"] as const,
  inventoryDay: (date: string) => ["staff", "bookings", "inventory", date] as const,
  residents: ["staff", "residents"] as const,
  residentList: (f: ResidentFilters) => ["staff", "residents", "list", f] as const,
  resident: (id: string) => ["staff", "residents", "detail", id] as const,
  requests: ["staff", "requests"] as const,
  requestList: (f: RequestFilters) => ["staff", "requests", "list", f] as const,
  request: (id: string) => ["staff", "requests", "detail", id] as const,
  reports: ["staff", "reports"] as const,
  reportList: (f: ReportFilters) => ["staff", "reports", "list", f] as const,
  report: (id: string) => ["staff", "reports", "detail", id] as const,
  assignees: (reportId: string) => ["staff", "reports", "assignees", reportId] as const,
  committees: ["staff", "committees"] as const,
};

/** Reports board, oldest first. Officials and Tanod get only the reports assigned to them. */
export function useStaffReports(filters: ReportFilters, enabled = true) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: staffKeys.reportList(filters),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20", status: filters.status });
      if (pageParam) qs.set("cursor", pageParam);
      if (filters.categoryCode) qs.set("categoryCode", filters.categoryCode);
      if (filters.purokId) qs.set("purokId", String(filters.purokId));
      return api(`/staff/reports?${qs.toString()}`, { schema: staffReportsPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
    enabled,
  });
}

/** One report (audited by the API). The reporter is null when hidden from this caller. */
export function useStaffReport(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.report(id),
    queryFn: ({ signal }) => api(`/staff/reports/${id}`, { schema: staffReportDetailSchema, signal }),
    staleTime: 60_000,
  });
}

/** Who a report can go to: its category's committee members (reports.assign only). */
export function useReportAssignOptions(reportId: string, enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.assignees(reportId),
    queryFn: ({ signal }) => api(`/staff/reports/${reportId}/assignees`, { schema: reportAssignOptionsSchema, signal }),
    enabled,
  });
}

/** Super Admin: committees, the problems each covers, and their members. */
export function useCommittees() {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.committees,
    queryFn: ({ signal }) => api("/staff/committees", { schema: committeesSchema, signal }),
  });
}

/** Officials and Tanod who can be added to a committee. */
export function useCommitteeCandidates(enabled: boolean) {
  const api = useApi();
  return useQuery({
    queryKey: [...staffKeys.committees, "candidates"],
    queryFn: ({ signal }) => api("/staff/committees/candidates", { schema: reportAssigneesSchema, signal }),
    enabled,
  });
}

export function useCommitteeMember() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ committeeId, userId, remove }: { committeeId: number; userId: string; remove?: boolean }) =>
      remove
        ? api(`/staff/committees/${committeeId}/members/${userId}`, { method: "DELETE", schema: committeesSchema })
        : api(`/staff/committees/${committeeId}/members`, { method: "POST", body: { userId }, schema: committeesSchema }),
    onSuccess: (committees) => {
      qc.setQueryData(staffKeys.committees, committees);
      void qc.invalidateQueries({ queryKey: ["staff", "reports", "assignees"] });
    },
  });
}

export function useReportAction(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ReportActionData) =>
      api(`/staff/reports/${id}/action`, { method: "POST", body: input, schema: staffReportDetailSchema }),
    onSuccess: (report) => {
      qc.setQueryData(staffKeys.report(id), report);
      void qc.invalidateQueries({ queryKey: staffKeys.reports });
      void qc.invalidateQueries({ queryKey: staffKeys.summary });
    },
  });
}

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

/** Deletes an announcement for good (staff, announcements.manage). */
export function useDeleteAnnouncement() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/staff/announcements/${id}`, { method: "DELETE" }),
    onSuccess: (_data, id) => {
      qc.removeQueries({ queryKey: announcementKeys.detail(id) });
      void qc.invalidateQueries({ queryKey: announcementKeys.all });
    },
  });
}

/** Court bookings and blocks on one Manila day ("YYYY-MM-DD"). View only. */
export function useStaffCourtDay(date: string, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.courtDay(date),
    queryFn: ({ signal }) => api(`/staff/bookings/court?date=${date}`, { schema: staffCourtDaySchema, signal }),
    enabled,
  });
}

/** Court calendar markers for one month ("YYYY-MM"): fully held days and days with some hours held. */
export function useStaffCourtMonth(month: string) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.courtMonth(month),
    queryFn: ({ signal }) => api(`/staff/bookings/court/month?month=${month}`, { schema: courtMonthSchema, signal }),
  });
}

/** Equipment stock and rentals on one Manila day. View only. */
export function useStaffInventoryDay(date: string, enabled = true) {
  const api = useApi();
  return useQuery({
    queryKey: staffKeys.inventoryDay(date),
    queryFn: ({ signal }) => api(`/staff/bookings/inventory?date=${date}`, { schema: staffInventoryDaySchema, signal }),
    enabled,
  });
}

/** Everyone holding or reserving equipment now, earliest pickup first, 20 per page. */
export function useStaffBorrowers(enabled = true) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: staffKeys.borrowers,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      return api(`/staff/bookings/borrowers?${qs.toString()}`, { schema: staffBorrowersPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
    enabled,
  });
}

/** The approvals queue: every Pending reservation (court and equipment), soonest first, 20 per page. */
export function useStaffPendingBookings() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: staffKeys.pendingBookings,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      return api(`/staff/bookings/pending?${qs.toString()}`, { schema: staffPendingBookingsPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** Mark paid / approve / reject a Pending booking. Refreshes every staff bookings view and the dashboard counts. */
export function useBookingAction() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: BookingActionData }) =>
      api(`/staff/bookings/${id}/action`, { method: "POST", body: input }),
    onSettled: () => {
      // Settled, not success: a 409 (someone else acted first) also means our copy is stale.
      void qc.invalidateQueries({ queryKey: staffKeys.bookings });
      void qc.invalidateQueries({ queryKey: staffKeys.summary });
    },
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

/** Close court hours (events, maintenance). One Idempotency-Key per block, renewed after each success. */
export function useCreateCourtBlock() {
  const api = useApi();
  const qc = useQueryClient();
  const [idempotencyKey, setKey] = useState(() => Crypto.randomUUID());
  return useMutation({
    mutationFn: (input: CourtBlockCreateData) =>
      api("/staff/bookings/court/blocks", { method: "POST", body: input, headers: { "Idempotency-Key": idempotencyKey } }),
    onSuccess: () => setKey(Crypto.randomUUID()),
    onSettled: () => void qc.invalidateQueries({ queryKey: staffKeys.bookings }),
  });
}

/** Reopen a block's hours. */
export function useDeleteCourtBlock() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api(`/staff/bookings/court/blocks/${id}`, { method: "DELETE" }),
    onSettled: () => void qc.invalidateQueries({ queryKey: staffKeys.bookings }),
  });
}

/** Adds an internal note to a report (never shown to the reporter). */
export function useAddReportNote(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  const [idempotencyKey, setKey] = useState(() => Crypto.randomUUID());
  return useMutation({
    mutationFn: (body: string) =>
      api(`/staff/reports/${id}/notes`, {
        method: "POST",
        body: { body },
        headers: { "Idempotency-Key": idempotencyKey },
        schema: staffReportDetailSchema,
      }),
    onSuccess: (report) => {
      setKey(Crypto.randomUUID());
      qc.setQueryData(staffKeys.report(id), report);
    },
  });
}

/** Flags / unflags the person who sent a report, without revealing who they are. */
export function useFlagReporter(reportId: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: FlagUserData) =>
      api(`/staff/reports/${reportId}/flag-reporter`, { method: "POST", body: input, schema: staffReportDetailSchema }),
    onSuccess: (report) => {
      qc.setQueryData(staffKeys.report(reportId), report);
      void qc.invalidateQueries({ queryKey: staffKeys.residents });
    },
  });
}

/** Flags / unflags a resident from their record. */
export function useFlagResident(id: string) {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: FlagUserData) =>
      api(`/staff/residents/${id}/flag`, { method: "POST", body: input, schema: residentDetailSchema }),
    onSuccess: (resident) => {
      qc.setQueryData(staffKeys.resident(id), resident);
      void qc.invalidateQueries({ queryKey: staffKeys.reports });
    },
  });
}

/** Creates (no `id`) or renames a committee. A retried create returns the same committee. */
export function useSaveCommittee(id?: number) {
  const api = useApi();
  const qc = useQueryClient();
  const [idempotencyKey, setKey] = useState(() => Crypto.randomUUID());
  return useMutation({
    mutationFn: (name: string) =>
      id === undefined
        ? api("/staff/committees", { method: "POST", body: { name }, headers: { "Idempotency-Key": idempotencyKey }, schema: committeesSchema })
        : api(`/staff/committees/${id}`, { method: "PATCH", body: { name }, schema: committeesSchema }),
    onSuccess: (committees) => {
      setKey(Crypto.randomUUID());
      qc.setQueryData(staffKeys.committees, committees);
      void qc.invalidateQueries({ queryKey: ["staff", "reports", "assignees"] });
    },
  });
}

/** Deletes a committee no problem type uses (the API refuses the others). */
export function useDeleteCommittee() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api(`/staff/committees/${id}`, { method: "DELETE", schema: committeesSchema }),
    onSuccess: (committees) => qc.setQueryData(staffKeys.committees, committees),
  });
}

/** Points a problem type at a committee (Super Admin). */
export function useSetCategoryCommittee() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ code, committeeId }: { code: ReportCategoryCode; committeeId: number }) =>
      api(`/staff/report-categories/${code}`, { method: "PATCH", body: { committeeId }, schema: committeesSchema }),
    onSuccess: (committees) => {
      qc.setQueryData(staffKeys.committees, committees);
      void qc.invalidateQueries({ queryKey: ["staff", "reports", "assignees"] });
    },
  });
}
