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
    expect("456").toContain(out[3]![2]!); // lit side: light tones or the glint
    expect("12U").toContain(out[5]![6]!); // shadow side: dark tones or rim light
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

  it("complains about a missing material", () => {
    expect(() => shadeMask(["&"], [STONE])).toThrow(/material 2/);
  });
});
