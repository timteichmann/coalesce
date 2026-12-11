// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { DESIGN_LONG, DESIGN_SHORT, fit } from "./display.ts";

describe("fit", () => {
  it("scales a common phone in portrait by a whole number", () => {
    // 412 × 915 CSS px at DPR 2.625 (a typical Android phone).
    const f = fit(412, 915, 2.625);
    expect(f.portrait).toBe(true);
    expect(f.deviceW).toBe(1082);
    expect(f.deviceH).toBe(2402);
    expect(f.scale).toBe(6);
    expect(f.width).toBe(180);
    expect(f.height).toBe(400);
  });

  it("rounds fractional device sizes before choosing the scale", () => {
    // 1080 / 2.75 = 392.727…; multiplying back gives 1079.99…
    const f = fit(1080 / 2.75, 2400 / 2.75, 2.75);
    expect(f.deviceW).toBe(1080);
    expect(f.scale).toBe(6);
  });

  it("uses the landscape design box when wider than tall", () => {
    const f = fit(915, 412, 2.625);
    expect(f.portrait).toBe(false);
    expect(f.scale).toBe(6);
    expect(f.width).toBe(400);
    expect(f.height).toBe(180);
  });

  it("covers a desktop window", () => {
    const f = fit(1920, 1080, 1);
    expect(f.scale).toBe(6);
    expect(f.width).toBe(320);
    expect(f.height).toBe(180);
  });

  it("never drops below scale 1 and always covers the design box when it can", () => {
    const tiny = fit(100, 150, 1);
    expect(tiny.scale).toBe(1);
    expect(tiny.width).toBe(100);
    for (const [w, h, d] of [
      [360, 800, 3],
      [390, 844, 3],
      [768, 1024, 2],
      [1366, 768, 1],
    ] as const) {
      const f = fit(w, h, d);
      const short = Math.min(f.width, f.height);
      const long = Math.max(f.width, f.height);
      expect(short).toBeGreaterThanOrEqual(DESIGN_SHORT);
      expect(long).toBeGreaterThanOrEqual(DESIGN_LONG);
      expect(f.width * f.scale).toBeLessThanOrEqual(f.deviceW);
      expect(f.height * f.scale).toBeLessThanOrEqual(f.deviceH);
    }
  });
});
