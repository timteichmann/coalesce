// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { REGULAR, SMALL, parseGlyphs } from "./font.ts";

describe("fonts", () => {
  it("cover letters, digits, German letters and common punctuation", () => {
    const want = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789ÄÖÜäöüß .,:;!?'\"-+=/()%<>_×→";
    for (const ch of want) expect(REGULAR.has(ch), ch).toBe(true);
    for (const ch of "0123456789 .kMBT+-x/") expect(SMALL.has(ch), ch).toBe(true);
  });

  it("keeps capitals, digits and x-height letters on the baseline", () => {
    for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789bdhklt") {
      const g = REGULAR.glyph(ch);
      expect(g.rows.length, ch).toBe(7);
      expect(g.rows[0]!.includes("#"), `${ch} reaches the cap line`).toBe(true);
      expect(g.rows[6]!.includes("#"), `${ch} sits on the baseline`).toBe(true);
    }
    for (const ch of "acemnorsuvwxz") {
      const g = REGULAR.glyph(ch);
      expect(g.rows.slice(0, 2).join("").includes("#"), `${ch} has no ascender`).toBe(false);
      expect(g.rows[2]!.includes("#"), `${ch} reaches the x-height`).toBe(true);
    }
    for (const ch of "gjpqy") expect(REGULAR.glyph(ch).rows.length, ch).toBe(9);
  });

  it("measures with one pixel between glyphs", () => {
    expect(REGULAR.measure("")).toBe(0);
    expect(REGULAR.measure("H")).toBe(4);
    expect(REGULAR.measure("Hi")).toBe(6);
    expect(REGULAR.measure("H i")).toBe(10);
  });

  it("draws unknown characters as the fallback glyph", () => {
    expect(REGULAR.glyph("€")).toBe(REGULAR.glyph("?"));
  });

  it("rejects malformed sheets", () => {
    expect(() => parseGlyphs("AB\n#", 7)).toThrow(/not one character/);
    expect(() => parseGlyphs("A\n#x", 7)).toThrow(/bad row/);
    expect(() => parseGlyphs("A\n#\n\nA\n#", 7)).toThrow(/defined twice/);
  });
});
