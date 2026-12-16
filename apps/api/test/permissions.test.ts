import { DEFAULT_ROLE_BUNDLES, PERMISSIONS, ROLE_KEYS, VERIFIED_ONLY, effectivePermissions } from "@abucaynon/shared";
import type { Request } from "express";
import { describe, expect, it } from "vitest";

import { AppError } from "../src/lib/errors";
import { requirePermission } from "../src/middleware/auth";
import type { CurrentUser } from "../src/types";

function userFor(role: (typeof ROLE_KEYS)[number], verified: boolean): CurrentUser {
  const rolePermissions = [...DEFAULT_ROLE_BUNDLES[role]];
  return {
    id: "00000000-0000-0000-0000-000000000000",
    clerkUserId: "x",
    email: null,
    role,
    rolePermissions,
    permissions: effectivePermissions(rolePermissions, verified),
    verified,
    verifiedAt: verified ? new Date() : null,
    flagged: false,
    locale: null,
  };
}

function run(user: CurrentUser, key: (typeof PERMISSIONS)[number]): "ok" | string {
  let passed = false;
  try {
    requirePermission(key)({ user } as Request, {} as never, () => {
      passed = true;
    });
  } catch (err) {
    if (err instanceof AppError) return err.code;
    throw err;
  }
  return passed ? "ok" : "no-next";
}

describe("requirePermission matrix (every seeded role × every key)", () => {
  for (const role of ROLE_KEYS) {
    for (const verified of [true, false]) {
      it(`${role} (${verified ? "verified" : "unverified"})`, () => {
        const user = userFor(role, verified);
        for (const key of PERMISSIONS) {
          const inBundle = DEFAULT_ROLE_BUNDLES[role].includes(key);
          const blockedByVerification = !verified && VERIFIED_ONLY.includes(key);
          const expected = !inBundle ? "FORBIDDEN" : blockedByVerification ? "NOT_VERIFIED" : "ok";
          expect([key, run(user, key)]).toEqual([key, expected]);
        }
      });
    }
  }
});
