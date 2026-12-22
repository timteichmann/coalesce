// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { glowKey, isGlow } from "./palette.ts";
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

  it("outlines in the material's own colours, never plain black", () => {
    const out = shadeMask(blob, [{ tones: "ijklm" }]);
    expect(out[4]![8]).toBe("h"); // right edge, away from the light: the ramp's deepest
    expect(out[4]![1]).toBe("i"); // left edge, facing it
    expect(out.join("")).not.toContain("0");
  });

  it("lights the whole thing from the top left, but evenly where it runs on past its edges", () => {
    const square = Array.from({ length: 16 }, () => "%".repeat(16));
    const tones = (even: boolean) => shadeMask(square, [STONE], { even }).map((r) => [...r].map((c) => "012345U6".indexOf(c)));
    const sum = (rows: number[][], x0: number, y0: number) => rows.slice(y0, y0 + 4).reduce((n, r) => n + r.slice(x0, x0 + 4).reduce((a, b) => a + b, 0), 0);
    // The middle's top left quarter against its bottom right one.
    const gap = (rows: number[][]) => sum(rows, 4, 4) - sum(rows, 8, 8);
    expect(gap(tones(false))).toBeGreaterThan(gap(tones(true)));
  });

  it("outlines lit edges in the darkest tone and shadow edges a tone deeper", () => {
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

  it("keeps hand-placed palette keys where the light is even, and empty pixels", () => {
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

  it("lights hand-placed keys like the material around them", () => {
    // Where the stone takes its lightest and darkest inner tones, a hand key steps the same way.
    const plain = shadeMask(blob, [STONE]);
    const find = (tones: string) => {
      for (let y = 1; y < blob.length - 1; y++) for (let x = 1; x < 9; x++) if (tones.includes(plain[y]![x]!) && blob[y - 1]![x] !== "." && blob[y + 1]![x] !== "." && blob[y]![x - 1] !== "." && blob[y]![x + 1] !== ".") return { x, y };
      throw new Error(`no inner ${tones}`);
    };
    const lit = find("45"), dark = find("12");
    const rows = blob.map((r, y) => [...r].map((c, x) => ((x === lit.x && y === lit.y) || (x === dark.x && y === dark.y) ? "G" : c)).join(""));
    const out = shadeMask(rows, [STONE]);
    expect(out[lit.y]![lit.x]).toBe("H");
    expect(out[dark.y]![dark.x]).toBe("F");
  });

  it("turns a hand-drawn ink outline facing the light into a dark tone", () => {
    const rows = ["....", ".0G.", ".0G.", ".0G.", "...."].map((r, y) => (y === 2 ? ".0GG" : r));
    const out = shadeMask(rows, []);
    expect(out[2]![1]).toBe("D"); // three tones darker than G
  });

  it("darkens a material just under another one", () => {
    const rows = ["......", ".&&&&.", ".&&&&.", ".%%%%.", ".%%%%.", ".%%%%.", "......"];
    const plain = shadeMask(rows.map((r) => r.replace(/&/g, "%")), [STONE]);
    const out = shadeMask(rows, [STONE, { tones: "hijkl" }]);
    expect("12345".indexOf(out[3]![2]!)).toBe(Math.max(0, "12345".indexOf(plain[3]![2]!) - 1));
  });

  it("keeps matte materials soft and without a glint", () => {
    const out = shadeMask(blob, [{ ...STONE, finish: "matte" }]);
    expect(out.join("")).not.toContain("6");
    for (const r of out.slice(3, 6)) for (const ch of r.slice(3, 7)) expect("234").toContain(ch);
  });

  it("bakes a glow around what gives light, two pixels deep", () => {
    const rows = [".....", ".....", "..B..", ".....", "....."];
    const out = shadeMask(rows, [], { emit: "B" });
    expect(out[2]![2]).toBe("B");
    expect(out[2]![1]).toBe(glowKey("B", 0));
    expect(out[0]![0]).toBe(glowKey("B", 1));
  });

  it("puts a faint aura around the whole outline when asked", () => {
    const out = shadeMask(blob, [STONE], { aura: "z" });
    expect(out[4]![0]).toBe(glowKey("z", 1));
    expect(out[0]![0]).toBe(".");
    expect(out.join("").split("").filter(isGlow).length).toBeGreaterThan(10);
  });

  it("complains about a missing material", () => {
    expect(() => shadeMask(["&"], [STONE])).toThrow(/material 2/);
  });
});
