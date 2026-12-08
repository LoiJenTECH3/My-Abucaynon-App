import { useAuth } from "@clerk/expo";
import {
  PRIVACY_POLICY_VERSION,
  activeItemsSchema,
  meSchema,
  puroksResponseSchema,
  type Me,
  type Permission,
  type ProfileInput,
} from "@abucaynon/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useApi } from "@/lib/api";

export const meKeys = {
  me: ["me"] as const,
  activeItems: ["me", "active-items"] as const,
  puroks: ["puroks"] as const,
};

/** The signed-in user from OUR database: role, permissions, verified, consent, profile. */
export function useMe() {
  const api = useApi();
  const { isSignedIn } = useAuth();
  return useQuery({
    queryKey: meKeys.me,
    queryFn: ({ signal }) => api("/me", { schema: meSchema, signal }),
    enabled: Boolean(isSignedIn),
  });
}

/** UI hint only; the API checks the same permission on every call. */
export function useCan(permission: Permission): boolean {
  const { data } = useMe();
  return Boolean(data?.permissions.includes(permission));
}

export function useAcceptConsent() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      api("/me/consent", {
        method: "POST",
        body: { policyVersion: PRIVACY_POLICY_VERSION, accepted: true },
        schema: meSchema,
      }),
    onSuccess: (me: Me) => qc.setQueryData(meKeys.me, me),
  });
}

export function useSaveProfile() {
  const api = useApi();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ProfileInput) => api("/me/profile", { method: "PUT", body: input, schema: meSchema }),
    onSuccess: (me: Me) => qc.setQueryData(meKeys.me, me),
  });
}

export function useSetLocale() {
  const api = useApi();
  return useMutation({
    mutationFn: (locale: "en" | "fil") => api("/me/locale", { method: "PATCH", body: { locale } }),
  });
}

export function usePuroks() {
  const api = useApi();
  return useQuery({
    queryKey: meKeys.puroks,
    queryFn: ({ signal }) => api("/puroks", { schema: puroksResponseSchema, signal }),
    staleTime: 24 * 60 * 60 * 1000,
  });
}

export function useActiveItems() {
  const api = useApi();
  return useQuery({
    queryKey: meKeys.activeItems,
    queryFn: ({ signal }) => api("/me/active-items", { schema: activeItemsSchema, signal }),
  });
}
