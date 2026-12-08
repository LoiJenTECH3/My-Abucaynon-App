import { config } from "dotenv";
import { z } from "zod";

// Server env lives in the repo-root .env (Neon writes DATABASE_URL there). Real
// deploys set these in the host's environment settings instead.
config({ path: new URL("../../../.env", import.meta.url).pathname, quiet: true });

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  CLERK_SECRET_KEY: z.string().min(1),
  /** Clerk publishable key; the API accepts the app's EXPO_PUBLIC_ name as a fallback. */
  CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY: z.string().min(1).optional(),
  /** Signing secret of the Clerk webhook endpoint (Dashboard → Webhooks). */
  CLERK_WEBHOOK_SIGNING_SECRET: z
    .string()
    .optional()
    .transform((v) => v || undefined),
  PORT: z.coerce.number().int().default(4000),
  CORS_ORIGINS: z.string().default(""),
  LOG_LEVEL: z.string().default("info"),
  SENTRY_DSN_API: z.string().optional(),
  NODE_ENV: z.string().default("development"),
});

export const env = envSchema.parse(process.env);
