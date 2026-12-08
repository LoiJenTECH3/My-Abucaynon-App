import { createHmac, randomBytes } from "node:crypto";

import { users, type Database } from "@abucaynon/db";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

import { createApp } from "../src/app";
import { inngest } from "../src/jobs";
import { upsertClerkUser } from "../src/jobs/sync-clerk-user";
import { setup, testDatabaseUrl } from "./helpers";

const SECRET = `whsec_${randomBytes(32).toString("base64")}`;

/** Signs a body the way Svix does for Clerk deliveries. */
function svixHeaders(body: string, id = `msg_${randomBytes(8).toString("hex")}`) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const key = Buffer.from(SECRET.slice("whsec_".length), "base64");
  const signature = createHmac("sha256", key).update(`${id}.${timestamp}.${body}`).digest("base64");
  return { "svix-id": id, "svix-timestamp": timestamp, "svix-signature": `v1,${signature}`, "content-type": "application/json" };
}

const userCreated = {
  type: "user.created",
  object: "event",
  data: {
    id: "user_test123",
    object: "user",
    first_name: "Juan",
    last_name: "Dela Cruz",
    image_url: "https://img.clerk.com/avatar.png",
    primary_email_address_id: "idn_2",
    email_addresses: [
      { id: "idn_1", email_address: "old@example.test" },
      { id: "idn_2", email_address: "juan@example.test" },
    ],
  },
};

describe("POST /api/webhooks/clerk", () => {
  // The webhook only queues an Inngest event; it never touches the database.
  const app = createApp({
    db: {} as Database,
    logLevel: "silent",
    clerkWebhookSecret: SECRET,
    auth: { middleware: [], getClerkUserId: () => null, getEmail: async () => null },
  });
  const send = vi.spyOn(inngest, "send").mockResolvedValue({ ids: ["evt_1"] } as Awaited<ReturnType<typeof inngest.send>>);
  afterEach(() => send.mockClear());

  it("rejects a delivery with a bad signature", async () => {
    const body = JSON.stringify(userCreated);
    const res = await request(app)
      .post("/api/webhooks/clerk")
      .set({ ...svixHeaders(body), "svix-signature": "v1,bm90LXZhbGlk" })
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION");
    expect(send).not.toHaveBeenCalled();
  });

  it("queues user.created in Inngest with the primary email, deduped by svix-id", async () => {
    const body = JSON.stringify(userCreated);
    const headers = svixHeaders(body, "msg_dedupe");
    const res = await request(app).post("/api/webhooks/clerk").set(headers).send(body);
    expect(res.status).toBe(200);
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0]![0]).toMatchObject({
      name: "clerk/user.created",
      id: "msg_dedupe",
      data: {
        clerkUserId: "user_test123",
        email: "juan@example.test",
        name: "Juan Dela Cruz",
        imageUrl: "https://img.clerk.com/avatar.png",
      },
    });
  });

  it("acknowledges other event types without queueing anything", async () => {
    const body = JSON.stringify({ type: "session.created", object: "event", data: { id: "sess_1" } });
    const res = await request(app).post("/api/webhooks/clerk").set(svixHeaders(body)).send(body);
    expect(res.status).toBe(200);
    expect(send).not.toHaveBeenCalled();
  });
});

describe.skipIf(!testDatabaseUrl())("sync-clerk-user job: upsertClerkUser", () => {
  const ctx = testDatabaseUrl() ? setup() : (null as unknown as ReturnType<typeof setup>);
  afterAll(() => ctx.cleanup());

  it("inserts an unverified Resident, then updates the same row on a retry", async () => {
    const clerkUserId = ctx.newClerkId();
    const first = await upsertClerkUser(ctx.db, {
      clerkUserId,
      email: "first@example.test",
      name: "Juan Dela Cruz",
      imageUrl: null,
    });
    const again = await upsertClerkUser(ctx.db, {
      clerkUserId,
      email: "juan@example.test",
      name: "Juan Dela Cruz",
      imageUrl: "https://img.clerk.com/a.png",
    });
    expect(again.userId).toBe(first.userId);

    const [row] = await ctx.db.select().from(users).where(eq(users.clerkUserId, clerkUserId));
    expect(row).toMatchObject({ email: "juan@example.test", name: "Juan Dela Cruz", imageUrl: "https://img.clerk.com/a.png" });
    expect(row?.verifiedAt).toBeNull();
  });
});
