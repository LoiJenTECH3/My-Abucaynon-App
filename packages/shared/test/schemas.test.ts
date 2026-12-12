import { describe, expect, it } from "vitest";

import { REQUEST_TRANSITIONS, canTransition } from "../src/status";
import { PRIVACY_POLICY_VERSION } from "../src/constants";
import { consentInputSchema, profileInputSchema } from "../src/schemas/me";

const valid = {
  firstName: "Juan",
  middleName: "",
  lastName: "Dela Cruz",
  birthdate: "1960-05-14",
  sex: "male",
  civilStatus: "single",
  purokId: 3,
  addressLine: "123 Rizal St.",
  phone: "0917 123 4567",
};

describe("profileInputSchema", () => {
  it("accepts a valid profile and normalizes the phone", () => {
    const out = profileInputSchema.parse(valid);
    expect(out.phone).toBe("09171234567");
    expect(out.middleName).toBeUndefined();
  });

  it("rejects a purok outside 1–9, a future birthdate and a bad phone", () => {
    const r = profileInputSchema.safeParse({
      ...valid,
      purokId: 10,
      birthdate: "2999-01-01",
      phone: "12345",
    });
    expect(r.success).toBe(false);
    const paths = r.error?.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["purokId", "birthdate", "phone"]));
  });

  it("uses i18n keys as messages", () => {
    const r = profileInputSchema.safeParse({ ...valid, firstName: "" });
    expect(r.error?.issues[0]?.message).toBe("validation.required");
  });
});

describe("consentInputSchema", () => {
  it("requires the current policy version and acceptance", () => {
    expect(consentInputSchema.safeParse({ policyVersion: PRIVACY_POLICY_VERSION, accepted: true }).success).toBe(true);
    expect(consentInputSchema.safeParse({ policyVersion: "old", accepted: true }).success).toBe(false);
    expect(consentInputSchema.safeParse({ policyVersion: PRIVACY_POLICY_VERSION, accepted: false }).success).toBe(false);
  });
});

describe("request transitions", () => {
  it("follow SPEC §3A", () => {
    expect(canTransition(REQUEST_TRANSITIONS, "under_review", "needs_info")).toBe(true);
    expect(canTransition(REQUEST_TRANSITIONS, "needs_info", "under_review")).toBe(true);
    expect(canTransition(REQUEST_TRANSITIONS, "submitted", "released")).toBe(false);
    expect(canTransition(REQUEST_TRANSITIONS, "released", "rejected")).toBe(false);
  });
});
