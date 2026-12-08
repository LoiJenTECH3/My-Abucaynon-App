import { useAuth } from "@clerk/expo";
import { apiErrorSchema } from "@abucaynon/shared";
import Constants from "expo-constants";
import { useCallback } from "react";
import type { z } from "zod";

/** An API failure. `messageKey` is an i18n key; never show `code` to residents. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly messageKey: string,
    readonly details?: unknown,
  ) {
    super(code);
  }
}

/**
 * EXPO_PUBLIC_API_URL when set. In development, falls back to the Metro host's
 * LAN IP on port 4000 so a phone on the same Wi-Fi reaches the local API.
 */
export function apiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  const host = Constants.expoConfig?.hostUri?.split(":")[0];
  return `http://${host ?? "localhost"}:4000`;
}

type RequestOptions<S extends z.ZodType> = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Response schema from packages/shared. Omit only for 204 responses. */
  schema?: S;
  signal?: AbortSignal;
  /** Extra headers, e.g. `Idempotency-Key` on create endpoints. */
  headers?: Record<string, string>;
};

const TIMEOUT_MS = 20_000;

/**
 * Returns `request()`, which calls the API with the Clerk session token and
 * validates the JSON against a shared Zod schema. Use it only inside TanStack
 * Query hooks (features/<module>/api.ts), never directly in components.
 */
export function useApi() {
  const { getToken } = useAuth();

  return useCallback(
    async <S extends z.ZodType>(path: string, opts: RequestOptions<S> = {}): Promise<z.output<S>> => {
      const token = await getToken();
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
      opts.signal?.addEventListener("abort", () => controller.abort());

      let res: Response;
      try {
        res = await fetch(`${apiBaseUrl()}/v1${path}`, {
          method: opts.method ?? "GET",
          headers: {
            Accept: "application/json",
            ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...opts.headers,
          },
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          signal: controller.signal,
        });
      } catch (err) {
        if (__DEV__) {
          console.warn(
            `API unreachable: ${opts.method ?? "GET"} ${apiBaseUrl()}/v1${path}. ` +
              "Is the API running? Start it with `pnpm api` (or `pnpm dev`) from the repo root.",
            err,
          );
        }
        throw new ApiError(0, "NETWORK", "errors.network");
      } finally {
        clearTimeout(timer);
      }

      if (!res.ok) {
        const json: unknown = await res.json().catch(() => null);
        const parsed = apiErrorSchema.safeParse(json);
        if (parsed.success) {
          const { code, message_key, details } = parsed.data.error;
          throw new ApiError(res.status, code, message_key, details);
        }
        throw new ApiError(res.status, "HTTP", "errors.internal");
      }

      if (!opts.schema || res.status === 204) return undefined as z.output<S>;
      const result = opts.schema.safeParse(await res.json());
      if (!result.success) {
        if (__DEV__) console.warn(`Unexpected response for ${path}`, result.error.issues);
        throw new ApiError(res.status, "BAD_RESPONSE", "errors.internal");
      }
      return result.data;
    },
    [getToken],
  );
}

/** i18n key for any error a query/mutation threw. */
export function errorMessageKey(error: unknown): string {
  return error instanceof ApiError ? error.messageKey : "errors.internal";
}
