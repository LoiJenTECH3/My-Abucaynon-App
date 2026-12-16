import {
  photoUploadAuthSchema,
  reportDetailSchema,
  reportsPageSchema,
  type ReportCreateData,
} from "@abucaynon/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { z } from "zod";

import { meKeys } from "@/features/me/api";
import { ApiError, useApi } from "@/lib/api";

import { UploadError, uploadToImageKit, withRetry, type LocalPhoto } from "./photos";

export const reportKeys = {
  all: ["reports"] as const,
  list: ["reports", "list"] as const,
  detail: (id: string) => ["reports", "detail", id] as const,
};

/** The resident's own reports, newest first (cursor pages of 20). */
export function useMyReports() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: reportKeys.list,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      return api(`/reports?${qs.toString()}`, { schema: reportsPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** One of the resident's reports. Photo URLs are signed for 5 minutes, so keep it fresh. */
export function useReport(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: reportKeys.detail(id),
    queryFn: ({ signal }) => api(`/reports/${id}`, { schema: reportDetailSchema, signal }),
    staleTime: 60_000,
  });
}

/**
 * Sends a new report. `idempotencyKey` is made once per form, so a retry after
 * a dropped connection returns the same report instead of creating a second one.
 */
export function useCreateReport() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: ReportCreateData; idempotencyKey: string }) =>
      api("/reports", {
        method: "POST",
        body: input,
        headers: { "Idempotency-Key": idempotencyKey },
        schema: reportDetailSchema,
      }),
    onSuccess: (report) => {
      queryClient.setQueryData(reportKeys.detail(report.id), report);
      void queryClient.invalidateQueries({ queryKey: reportKeys.list });
      void queryClient.invalidateQueries({ queryKey: meKeys.activeItems });
    },
  });
}

export type PhotoUploadResult = {
  uploaded: number;
  failed: number;
  /** `LocalPhoto.key` of every photo that did not upload, so the screen can offer them again. */
  failedKeys: string[];
  /** i18n key of the first failure, when one happened. */
  errorKey: string | null;
};

/** Network trouble, timeouts and server hiccups are worth another try; a "no" from the API is not. */
export function isTransient(error: unknown): boolean {
  if (error instanceof UploadError) return error.retryable;
  if (error instanceof ApiError) return error.status === 0 || error.status === 408 || error.status >= 500;
  return false;
}

/**
 * Uploads photos one at a time to `basePath` (each one: `<basePath>/upload-auth`
 * signs → ImageKit upload → `<basePath>` verifies and saves, returning the
 * updated item). Each step retries on its own, so a failed save never
 * re-uploads the file. Stops early when the API says no more photos fit.
 * Used for report photos and request attachments.
 */
export async function uploadPhotos<S extends z.ZodType>(
  api: ReturnType<typeof useApi>,
  basePath: string,
  schema: S,
  photos: LocalPhoto[],
  onProgress?: (done: number, total: number) => void,
): Promise<{ result: PhotoUploadResult; latest: z.output<S> | null }> {
  const result: PhotoUploadResult = { uploaded: 0, failed: 0, failedKeys: [], errorKey: null };
  let latest: z.output<S> | null = null;
  for (const [index, photo] of photos.entries()) {
    try {
      const { fileId, position } = await withRetry(async () => {
        const auth = await api(`${basePath}/upload-auth`, { method: "POST", schema: photoUploadAuthSchema });
        return { fileId: await uploadToImageKit(auth, photo), position: auth.position };
      }, isTransient);
      latest = await withRetry(() => api(basePath, { method: "POST", body: { fileId, position }, schema }), isTransient);
      result.uploaded += 1;
    } catch (error) {
      result.failed += 1;
      result.failedKeys.push(photo.key);
      result.errorKey ??= error instanceof ApiError ? error.messageKey : "reports.photos.uploadFailed";
      // Full, locked or photos switched off: the rest would fail the same way.
      if (error instanceof ApiError && (error.status === 409 || error.status === 503)) {
        const rest = photos.slice(index + 1);
        result.failed += rest.length;
        result.failedKeys.push(...rest.map((p) => p.key));
        break;
      }
    }
    onProgress?.(index + 1, photos.length);
  }
  return { result, latest };
}

/** Adds photos to one of the resident's reports (see uploadPhotos). */
export function useAddReportPhotos() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      reportId,
      photos,
      onProgress,
    }: {
      reportId: string;
      photos: LocalPhoto[];
      onProgress?: (done: number, total: number) => void;
    }): Promise<PhotoUploadResult> => {
      const { result, latest } = await uploadPhotos(api, `/reports/${reportId}/photos`, reportDetailSchema, photos, onProgress);
      if (latest) queryClient.setQueryData(reportKeys.detail(reportId), latest);
      return result;
    },
    onSettled: (_data, _error, { reportId }) => {
      void queryClient.invalidateQueries({ queryKey: reportKeys.detail(reportId) });
      void queryClient.invalidateQueries({ queryKey: reportKeys.list });
    },
  });
}
