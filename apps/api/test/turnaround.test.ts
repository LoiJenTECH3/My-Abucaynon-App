import { randomUUID } from "node:crypto";

import { documentRequests, documentTypes, requestStatusHistory, roles, users } from "@abucaynon/db";
import { requestTurnaroundSchema } from "@abucaynon/shared";
import { eq } from "drizzle-orm";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";

import { requestTurnaround } from "../src/modules/requests/service";
import { setup, testDatabaseUrl } from "./helpers";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe.skipIf(!testDatabaseUrl())("request turnaround analytics", () => {
  const { app, db, newClerkId, cleanup } = setup();
  const owners: string[] = [];

  afterAll(async () => {
    for (const id of owners) await db.delete(documentRequests).where(eq(documentRequests.userId, id));
    await cleanup();
  });

  async function user(role: "resident" | "staff" | "super_admin") {
    const clerkId = newClerkId();
    await request(app).get("/v1/me").set("x-test-user", clerkId).expect(200);
    const [r] = await db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
    const [row] = await db
      .update(users)
      .set({ roleId: r!.id, verifiedAt: new Date() })
      .where(eq(users.clerkUserId, clerkId))
      .returning({ id: users.id });
    return { clerkId, id: row!.id };
  }

  it("is for analytics.view only", async () => {
    for (const role of ["resident", "staff"] as const) {
      const { clerkId } = await user(role);
      await request(app).get("/v1/staff/analytics/turnaround").set("x-test-user", clerkId).expect(403);
    }
    const admin = await user("super_admin");
    const res = await request(app).get("/v1/staff/analytics/turnaround").set("x-test-user", admin.clerkId).expect(200);
    requestTurnaroundSchema.parse(res.body);
  });

  it("medians hours to the first Ready for Pickup, this week against last week", async () => {
    // Far in the future, so no other test's requests fall in these windows.
    const now = new Date("2031-06-15T00:00:00Z");
    const owner = await user("resident");
    owners.push(owner.id);
    const [type] = await db.select({ id: documentTypes.id }).from(documentTypes).limit(1);

    // [submitted days ago, hours until each ready_for_pickup]
    const cases: [number, number[]][] = [
      [3, [2]],
      [2, [4]],
      [1, [9, 20]], // sent back and made ready again: the first time counts
      [10, [6]], // last week
      [20, [1]], // older than both windows
    ];
    for (const [daysAgo, readyAfter] of cases) {
      const createdAt = new Date(now.getTime() - daysAgo * DAY);
      const [req] = await db
        .insert(documentRequests)
        .values({
          referenceNo: `TST-${randomUUID()}`,
          userId: owner.id,
          documentTypeId: type!.id,
          purpose: "",
          status: "released",
          createdAt,
        })
        .returning({ id: documentRequests.id });
      await db.insert(requestStatusHistory).values(
        readyAfter.map((h) => ({ requestId: req!.id, toStatus: "ready_for_pickup" as const, createdAt: new Date(createdAt.getTime() + h * HOUR) })),
      );
    }

    expect(await requestTurnaround(db, now)).toEqual({
      current: { medianHours: 4, count: 3 },
      previous: { medianHours: 6, count: 1 },
    });
    expect(await requestTurnaround(db, new Date(now.getTime() + 60 * DAY))).toEqual({
      current: { medianHours: null, count: 0 },
      previous: { medianHours: null, count: 0 },
    });
  });
});
