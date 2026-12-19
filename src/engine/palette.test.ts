// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { CLEAR, PALETTE, RAMPS, WHITE, colour, darker, fill, glowKey, isGlow, lighter, rgba } from "./palette.ts";

describe("palette", () => {
  it("has 85 unique colours with unique one-character keys", () => {
    const keys = Object.keys(PALETTE);
    expect(keys).toHaveLength(85);
    expect(new Set(keys).size).toBe(85);
    for (const k of keys) {
      expect(k).toHaveLength(1);
      expect(k).not.toBe(CLEAR);
      expect(PALETTE[k]).toMatch(/^#[0-9a-f]{6}$/);
    }
    expect(new Set(Object.values(PALETTE)).size).toBe(85);
  });

  it("runs every ramp from dark to light", () => {
    const luma = (hex: string) =>
      0.2126 * parseInt(hex.slice(1, 3), 16) + 0.7152 * parseInt(hex.slice(3, 5), 16) + 0.0722 * parseInt(hex.slice(5, 7), 16);
    for (const ramp of RAMPS) {
      for (let i = 1; i < ramp.colours.length; i++) {
        expect(luma(ramp.colours[i]!), `${ramp.name} ${i}`).toBeGreaterThan(luma(ramp.colours[i - 1]!));
      }
    }
  });

  it("steps within a ramp and clamps at its ends", () => {
    expect(lighter("c")).toBe("d");
    expect(lighter("c", 2)).toBe("e");
    expect(darker("c")).toBe("b");
    expect(darker("a")).toBe("a");
    expect(lighter("6")).toBe("6");
    expect(lighter(WHITE)).toBe(WHITE);
    expect(darker(WHITE)).toBe("6");
    expect(lighter(CLEAR)).toBe(CLEAR);
  });

  it("rejects unknown keys", () => {
    expect(() => colour("!")).toThrow(/unknown palette key/);
    expect(() => lighter("!")).toThrow(/unknown palette key/);
  });

  it("makes a glow key per colour and strength", () => {
    const g = glowKey("z", 0);
    expect(isGlow(g)).toBe(true);
    expect(isGlow("z")).toBe(false);
    expect(glowKey("z", 1)).not.toBe(g);
    expect(fill(g)).toBe(rgba("z", 0.5));
    expect(fill("z")).toBe(colour("z"));
    expect(() => glowKey("z", 9)).toThrow(/no glow/);
  });

  it("formats rgba", () => {
    expect(rgba(WHITE, 0.25)).toBe("rgba(255,255,255,0.25)");
  });
});
