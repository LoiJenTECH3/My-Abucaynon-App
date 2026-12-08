import { createDb } from "@abucaynon/db";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { createApp } from "../src/app";
import { clerkAuth } from "../src/clerk";
import { testDatabaseUrl } from "./helpers";

const secretKey = process.env.CLERK_SECRET_KEY;
const url = testDatabaseUrl();

/** Real Clerk middleware, no server listening: anonymous and forged tokens are rejected. */
describe.skipIf(!secretKey || !url)("Clerk auth wiring", () => {
  const { db, pool } = createDb(url ?? "", 1);
  const app = createApp({
    db,
    logLevel: "silent",
    auth: clerkAuth({
      secretKey: secretKey ?? "",
      publishableKey: process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY,
    }),
  });
  afterAll(() => pool.end());

  it("rejects a request without a session token", async () => {
    const res = await request(app).get("/v1/me");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects a forged bearer token", async () => {
    const res = await request(app).get("/v1/me").set("Authorization", "Bearer not.a.real.jwt");
    expect(res.status).toBe(401);
  });

  it("keeps /healthz public", async () => {
    expect((await request(app).get("/healthz")).status).toBe(200);
  });
});
