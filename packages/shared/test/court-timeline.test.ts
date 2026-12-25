import { describe, expect, it } from "vitest";

import { courtDaySegments } from "../src";

const at = (hhmm: string, day = "2026-12-18") => new Date(`${day}T${hhmm}:00+08:00`).toISOString();

describe("courtDaySegments", () => {
  it("is one free stretch of 18 hours on an empty day (7:00 AM to 1:00 AM)", () => {
    const segs = courtDaySegments("2026-12-18", []);
    expect(segs).toHaveLength(1);
    expect(segs[0]).toMatchObject({ startsAt: at("07:00"), endsAt: at("01:00", "2026-12-19"), hours: 18, booking: null });
  });

  it("splits around bookings, merging each booking's hours and the free hours between", () => {
    const a = { id: "a", startsAt: at("09:00"), endsAt: at("11:00") };
    const b = { id: "b", startsAt: at("11:00"), endsAt: at("12:00") };
    const late = { id: "c", startsAt: at("00:00", "2026-12-19"), endsAt: at("01:00", "2026-12-19") };
    const segs = courtDaySegments("2026-12-18", [a, b, late]);
    expect(segs.map((s) => [s.booking?.id ?? "free", s.hours])).toEqual([
      ["free", 2],
      ["a", 2],
      ["b", 1],
      ["free", 12],
      ["c", 1],
    ]);
    expect(segs.reduce((n, s) => n + s.hours, 0)).toBe(18);
  });
});
