import { describe, expect, it } from "vitest";

import { hallSessionAt } from "../src/constants";

// Manila is UTC+8 all year, so "+08:00" instants read as hall-local times.
const at = (local: string) => hallSessionAt(new Date(`${local}+08:00`));

describe("hallSessionAt", () => {
  it("finds the morning and afternoon sessions on a weekday", () => {
    expect(at("2026-12-16T08:00")).toEqual({ open: "08:00", close: "12:00" });
    expect(at("2026-12-16T16:59")).toEqual({ open: "13:00", close: "17:00" });
  });

  it("is closed over lunch, after hours and on weekends", () => {
    expect(at("2026-12-16T12:00")).toBeNull();
    expect(at("2026-12-16T07:59")).toBeNull();
    expect(at("2026-12-16T17:00")).toBeNull();
    expect(at("2026-12-19T10:00")).toBeNull(); // Saturday
  });
});
