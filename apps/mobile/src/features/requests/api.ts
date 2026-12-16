import {
  documentTypesResponseSchema,
  requestDetailSchema,
  requestsPageSchema,
  type RequestCreateData,
} from "@abucaynon/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { meKeys } from "@/features/me/api";
import { uploadPhotos, type PhotoUploadResult } from "@/features/reports/api";
import type { LocalPhoto } from "@/features/reports/photos";
import { useApi } from "@/lib/api";

export const requestKeys = {
  all: ["requests"] as const,
  types: ["requests", "types"] as const,
  list: ["requests", "list"] as const,
  detail: (id: string) => ["requests", "detail", id] as const,
};

/** The document catalog with each type's extra fields. Changes rarely. */
export function useDocumentTypes() {
  const api = useApi();
  return useQuery({
    queryKey: requestKeys.types,
    queryFn: ({ signal }) => api("/document-types", { schema: documentTypesResponseSchema, signal }),
    staleTime: 60 * 60_000,
  });
}

/** The resident's own requests, newest first (cursor pages of 20). */
export function useMyRequests() {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: requestKeys.list,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      return api(`/requests?${qs.toString()}`, { schema: requestsPageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useRequest(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: requestKeys.detail(id),
    queryFn: ({ signal }) => api(`/requests/${id}`, { schema: requestDetailSchema, signal }),
  });
}

/**
 * Sends a document request. Open 24/7: only pickup follows hall hours.
 * `idempotencyKey` is made once per form, so a retry never makes a second request.
 */
export function useCreateRequest() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: RequestCreateData; idempotencyKey: string }) =>
      api("/requests", {
        method: "POST",
        body: input,
        headers: { "Idempotency-Key": idempotencyKey },
        schema: requestDetailSchema,
      }),
    onSuccess: (request) => {
      queryClient.setQueryData(requestKeys.detail(request.id), request);
      void queryClient.invalidateQueries({ queryKey: requestKeys.list });
      void queryClient.invalidateQueries({ queryKey: meKeys.activeItems });
    },
  });
}

/** Needs Info → sends the fixed details again; the request goes back to Under Review. */
export function useResubmitRequest(id: string) {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: RequestCreateData) =>
      api(`/requests/${id}/resubmit`, { method: "POST", body: input, schema: requestDetailSchema }),
    onSuccess: (request) => {
      queryClient.setQueryData(requestKeys.detail(request.id), request);
      void queryClient.invalidateQueries({ queryKey: requestKeys.list });
      void queryClient.invalidateQueries({ queryKey: meKeys.activeItems });
    },
  });
}

/** Adds photos of supporting papers to one of the resident's requests (up to 2). */
export function useAddRequestAttachments() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      requestId,
      photos,
      onProgress,
    }: {
      requestId: string;
      photos: LocalPhoto[];
      onProgress?: (done: number, total: number) => void;
    }): Promise<PhotoUploadResult> => {
      const { result, latest } = await uploadPhotos(api, `/requests/${requestId}/attachments`, requestDetailSchema, photos, onProgress);
      if (latest) queryClient.setQueryData(requestKeys.detail(requestId), latest);
      return result;
    },
  });
}
