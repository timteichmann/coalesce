// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { shadeMask } from "./shade.ts";

const STONE = { tones: "12345", rim: "U", glint: "6" };

describe("shadeMask", () => {
  const blob = [
    "..........",
    "...%%%%...",
    "..%%%%%%..",
    ".%%%%%%%%.",
    ".%%%%%%%%.",
    ".%%%%%%%%.",
    "..%%%%%%..",
    "...%%%%...",
  ];

  it("outlines lit edges in the darkest tone and shadow edges in ink", () => {
    const out = shadeMask(blob, [STONE]);
    expect(out[1]![4]).toBe("1"); // top edge
    expect(out[4]![1]).toBe("1"); // left edge
    expect(out[4]![8]).toBe("0"); // right edge
    expect(out[7]![5]).toBe("0"); // bottom edge
  });

  it("is lighter towards the top left and adds one glint", () => {
    const out = shadeMask(blob, [STONE]);
    const tone = (c: string) => (c === "6" ? 5 : c === "U" ? 0 : Number(c));
    expect(tone(out[2]![3]!)).toBeGreaterThan(tone(out[5]![6]!)); // top left lighter than bottom right
    expect(out.join("").split("6").length - 1).toBe(1);
  });

  it("keeps hand-placed palette keys and empty pixels", () => {
    const rows = blob.map((r, y) => (y === 4 ? r.slice(0, 4) + "G" + r.slice(5) : r));
    const out = shadeMask(rows, [STONE]);
    expect(out[4]![4]).toBe("G");
    expect(out[0]).toBe("..........");
  });

  it("shades each material with its own tones", () => {
    const rows = ["......", ".%%&&.", ".%%&&.", ".%%&&.", "......"];
    const out = shadeMask(rows, [{ tones: "abcde" }, { tones: "hijkl" }]);
    expect(out[2]![2]).toMatch(/[a-e]/);
    expect(out[2]![3]).toMatch(/[h-l0]/);
  });

  it("lights top faces above the front faces of their material", () => {
    // A box in 3/4 view: three rows of top face over five rows of front.
    const box = ["..........", ".^^^^^^^^.", ".^^^^^^^^.", ".^^^^^^^^.", ".%%%%%%%%.", ".%%%%%%%%.", ".%%%%%%%%.", ".%%%%%%%%.", ".%%%%%%%%.", ".........."];
    const out = shadeMask(box, [STONE]);
    const tone = (c: string) => (c === "6" ? 5 : c === "U" ? 0 : Number(c) - 1);
    for (let x = 2; x <= 7; x++) {
      expect(tone(out[3]![x]!), `lip at ${x}`).toBe(4); // the front lip is the lightest tone
      for (let y = 4; y <= 7; y++) expect(tone(out[y]![x]!)).toBeLessThanOrEqual(3);
    }
    expect(tone(out[2]![3]!)).toBeGreaterThanOrEqual(3);
    // The glint goes on the top face.
    const glints = out.flatMap((r, y) => [...r].flatMap((c, x) => (c === "6" ? [{ x, y }] : [])));
    expect(glints.length).toBe(1);
    expect(glints[0]!.y).toBeLessThanOrEqual(3);
  });

  it("complains about a missing material", () => {
    expect(() => shadeMask(["&"], [STONE])).toThrow(/material 2/);
  });
});
