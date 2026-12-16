import { randomUUID } from "node:crypto";

import { createDb, users } from "@abucaynon/db";
import { config } from "dotenv";
import { inArray } from "drizzle-orm";

import { createApp } from "../src/app";

config({ path: new URL("../../../.env", import.meta.url).pathname, quiet: true });

/**
 * Integration tests run against TEST_DATABASE_URL, else the Neon branch in the
 * root .env, and refuse to touch the production branch.
 */
export function testDatabaseUrl(): string | null {
  if (process.env.TEST_DATABASE_URL) return process.env.TEST_DATABASE_URL;
  if (process.env.NEON_BRANCH === "production") return null;
  return process.env.DATABASE_URL ?? null;
}

export function setup() {
  const url = testDatabaseUrl();
  if (!url) throw new Error("No test database (set TEST_DATABASE_URL or check out a non-production Neon branch)");
  const { db, pool } = createDb(url, 4);
  const created: string[] = [];
  const app = createApp({
    db,
    logLevel: "silent",
    auth: {
      middleware: [],
      // Tests pick the caller with a header instead of a Clerk session token.
      getClerkUserId: (req) => req.header("x-test-user") ?? null,
      getEmail: async () => "resident@example.test",
    },
  });
  const newClerkId = () => {
    const id = `test_${randomUUID()}`;
    created.push(id);
    return id;
  };
  const cleanup = async () => {
    if (created.length) await db.delete(users).where(inArray(users.clerkUserId, created));
    await pool.end();
  };
  return { app, db, newClerkId, cleanup };
}
