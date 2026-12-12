import { describe, expect, it } from "vitest";

import { en, fil } from "../src/i18n";

type Tree = { [key: string]: string | Tree };

/** Flattens a locale into "a.b.c" → string. */
function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

const placeholders = (s: string) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort();

const EN = flatten(en);
const FIL = flatten(fil);

describe("EN/FIL i18n", () => {
  it("have exactly the same keys", () => {
    expect([...FIL.keys()].filter((k) => !EN.has(k))).toEqual([]);
    expect([...EN.keys()].filter((k) => !FIL.has(k))).toEqual([]);
  });

  it("have no empty strings", () => {
    const empty = [...EN, ...FIL].filter(([, v]) => v.trim() === "").map(([k]) => k);
    expect(empty).toEqual([]);
  });

  it("use the same {{placeholders}} in every string", () => {
    const mismatched = [...EN]
      .filter(([k, v]) => FIL.has(k) && placeholders(v).join() !== placeholders(FIL.get(k) ?? "").join())
      .map(([k]) => k);
    expect(mismatched).toEqual([]);
  });
});
