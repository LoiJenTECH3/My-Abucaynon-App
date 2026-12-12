import { describe, expect, it } from "vitest";

import { DEFAULT_DOCUMENT_FIELDS, documentFieldSchema, validateDocumentFields } from "../src/schemas/requests";

describe("document fields", () => {
  it("default fields are all valid field definitions", () => {
    for (const defs of Object.values(DEFAULT_DOCUMENT_FIELDS)) {
      for (const def of defs) expect(documentFieldSchema.safeParse(def).success).toBe(true);
    }
  });

  it("a select field needs its options", () => {
    expect(documentFieldSchema.safeParse({ key: "income_source", type: "select", required: true }).success).toBe(false);
  });

  it("accepts only a listed option for a select", () => {
    const defs = DEFAULT_DOCUMENT_FIELDS.certificate_of_indigency;
    const ok = { household_members: 4, income_source: "vending", monthly_income_range: "below_5000" };
    expect(validateDocumentFields(defs, ok)).toEqual({});
    expect(validateDocumentFields(defs, { ...ok, income_source: "lottery" })).toEqual({ income_source: "validation.invalid" });
    const { income_source: _, ...missing } = ok;
    expect(validateDocumentFields(defs, missing)).toEqual({ income_source: "validation.required" });
  });
});
