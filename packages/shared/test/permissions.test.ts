import { describe, expect, it } from "vitest";

import {
  DEFAULT_ROLE_BUNDLES,
  PERMISSIONS,
  ROLE_KEYS,
  VERIFIED_ONLY,
  effectivePermissions,
} from "../src/permissions";

describe("default role bundles", () => {
  it("only use known permission keys, without duplicates", () => {
    for (const role of ROLE_KEYS) {
      const keys = DEFAULT_ROLE_BUNDLES[role];
      expect(new Set(keys).size).toBe(keys.length);
      for (const key of keys) expect(PERMISSIONS).toContain(key);
    }
  });

  it("give Super Admin every key", () => {
    expect([...DEFAULT_ROLE_BUNDLES.super_admin].sort()).toEqual([...PERMISSIONS].sort());
  });

  it("keep staff-only keys away from residents and Tanod", () => {
    expect(DEFAULT_ROLE_BUNDLES.resident).not.toContain("residents.view");
    expect(DEFAULT_ROLE_BUNDLES.tanod).not.toContain("reports.view_all");
    expect(DEFAULT_ROLE_BUNDLES.official).not.toContain("reports.view_reporter_identity");
    expect(DEFAULT_ROLE_BUNDLES.staff).not.toContain("roles.manage");
  });
});

describe("effectivePermissions", () => {
  it("drops create actions for unverified residents but keeps read access", () => {
    const perms = effectivePermissions(DEFAULT_ROLE_BUNDLES.resident, false);
    for (const key of VERIFIED_ONLY) expect(perms).not.toContain(key);
    expect(perms).toEqual(["announcements.read", "activities.read", "lostfound.read"]);
  });

  it("keeps create actions once verified", () => {
    const perms = effectivePermissions(DEFAULT_ROLE_BUNDLES.resident, true);
    for (const key of VERIFIED_ONLY) expect(perms).toContain(key);
  });
});
