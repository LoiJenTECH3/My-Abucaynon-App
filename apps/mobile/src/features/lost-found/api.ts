import {
  lostFoundDetailSchema,
  lostFoundMinePageSchema,
  lostFoundPageSchema,
  photoUploadAuthSchema,
  type LostFoundCreateData,
} from "@abucaynon/shared";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { isTransient } from "@/features/reports/api";
import { uploadToImageKit, withRetry, type LocalPhoto } from "@/features/reports/photos";
import { useApi } from "@/lib/api";

export const lostFoundKeys = {
  all: ["lost-found"] as const,
  board: (type: "lost" | "found" | null, q: string) => ["lost-found", "board", type, q] as const,
  mine: ["lost-found", "mine"] as const,
  detail: (id: string) => ["lost-found", "detail", id] as const,
};

/** The public board: open posts, newest first. Never includes who posted. */
export function useLostFound(type: "lost" | "found" | null, q: string) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: lostFoundKeys.board(type, q),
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

/** The resident's own posts in any status. Needs `lostfound.post`, so only enable it for verified residents. */
export function useMyLostFound(enabled: boolean) {
  const api = useApi();
  return useInfiniteQuery({
    queryKey: lostFoundKeys.mine,
    enabled,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const qs = new URLSearchParams({ limit: "20" });
      if (pageParam) qs.set("cursor", pageParam);
      return api(`/lost-found/mine?${qs.toString()}`, { schema: lostFoundMinePageSchema, signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

/** One post. The photo URL is signed for a few minutes, so keep it fresh. */
export function useLostFoundPost(id: string) {
  const api = useApi();
  return useQuery({
    queryKey: lostFoundKeys.detail(id),
    queryFn: ({ signal }) => api(`/lost-found/${id}`, { schema: lostFoundDetailSchema, signal }),
    staleTime: 60_000,
  });
}

/** Posts a lost or found item (24/7). One idempotency key per form, so a retry never double-posts. */
export function useCreateLostFound() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ input, idempotencyKey }: { input: LostFoundCreateData; idempotencyKey: string }) =>
      api("/lost-found", {
        method: "POST",
        body: input,
        headers: { "Idempotency-Key": idempotencyKey },
        schema: lostFoundDetailSchema,
      }),
    onSuccess: (post) => {
      queryClient.setQueryData(lostFoundKeys.detail(post.id), post);
      void queryClient.invalidateQueries({ queryKey: lostFoundKeys.all });
    },
  });
}

/**
 * Adds the post's one photo: API signs → upload straight to ImageKit as a
 * private file → API checks and saves it. Each step retries on its own.
 */
export function useAddLostFoundPhoto() {
  const api = useApi();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ postId, photo }: { postId: string; photo: LocalPhoto }) => {
      const { fileId, position } = await withRetry(async () => {
        const auth = await api(`/lost-found/${postId}/photos/upload-auth`, {
          method: "POST",
          schema: photoUploadAuthSchema,
        });
        return { fileId: await uploadToImageKit(auth, photo), position: auth.position };
      }, isTransient);
      return withRetry(
        () =>
          api(`/lost-found/${postId}/photos`, {
            method: "POST",
            body: { fileId, position },
            schema: lostFoundDetailSchema,
          }),
        isTransient,
      );
    },
    onSuccess: (post) => queryClient.setQueryData(lostFoundKeys.detail(post.id), post),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: lostFoundKeys.all }),
  });
}
