// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { DESIGN_LONG, DESIGN_SHORT, UI_SIZE_CSS, UI_SIZES, fit } from "./display.ts";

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

  it("caps a desktop window in CSS pixels and grows the logical size instead", () => {
    const f = fit(1920, 1080, 1);
    expect(f.scale).toBe(3);
    expect(f.width).toBe(640);
    expect(f.height).toBe(360);
  });

  it("caps a laptop at a fractional ratio to a whole device scale", () => {
    // 1536 × 864 CSS px at DPR 1.25 (a 1920 × 1080 laptop at 125 %): 3.75 → 3.
    const f = fit(1536, 864, 1.25);
    expect(f.scale).toBe(3);
    expect(f.width).toBe(640);
    expect(f.height).toBe(360);
  });

  it("leaves phones alone at every size up from normal", () => {
    for (const size of ["normal", "large"] as const) {
      expect(fit(412, 915, 2.625, UI_SIZE_CSS[size]).scale).toBe(6);
      expect(fit(915, 412, 2.625, UI_SIZE_CSS[size]).scale).toBe(6);
    }
    // Small shrinks it: 2 × 2.625 = 5.25 → 5.
    expect(fit(412, 915, 2.625, UI_SIZE_CSS.small).scale).toBe(5);
  });

  it("steps up a desktop window with each size", () => {
    expect(UI_SIZES.map((s) => fit(1920, 1080, 1, UI_SIZE_CSS[s]).scale)).toEqual([2, 3, 4]);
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
      [1920, 1080, 1],
      [2560, 1440, 1.5],
    ] as const) {
      for (const size of UI_SIZES) {
        const f = fit(w, h, d, UI_SIZE_CSS[size]);
        const short = Math.min(f.width, f.height);
        const long = Math.max(f.width, f.height);
        expect(short).toBeGreaterThanOrEqual(DESIGN_SHORT);
        expect(long).toBeGreaterThanOrEqual(DESIGN_LONG);
        expect(f.width * f.scale).toBeLessThanOrEqual(f.deviceW);
        expect(f.height * f.scale).toBeLessThanOrEqual(f.deviceH);
        expect(f.scale / d).toBeLessThanOrEqual(UI_SIZE_CSS[size]);
      }
    }
  });
});
