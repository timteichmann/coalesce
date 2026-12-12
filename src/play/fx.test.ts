// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { Effects } from "./fx.ts";

describe("Effects", () => {
  it("hides a tile while its item flies there, then lands", () => {
    const fx = new Effects();
    fx.fly(3, { x: 1, y: 1 }, { x: 4, y: 2 });
    expect(fx.hides(4, 2)).toBe(true);
    const mid = fx.flightPos(fx.flights[0]!);
    expect(mid.x).toBe(16);
    fx.update(0.5);
    expect(fx.hides(4, 2)).toBe(false);
    // It lands with a bump, then all is still.
    fx.update(0.2);
    expect(fx.busy).toBe(false);
  });

  it("pops past full size and settles back", () => {
    const fx = new Effects();
    fx.pop({ x: 0, y: 0 });
    fx.update(0.09);
    expect(fx.scaleAt(0, 0)).toBeGreaterThan(1.2);
    fx.update(0.2);
    expect(fx.scaleAt(0, 0)).toBe(1);
  });

  it("lets sparks fall and fade", () => {
    const fx = new Effects();
    fx.sparkle({ x: 2, y: 2 }, "AB", 6);
    expect(fx.sparks).toHaveLength(6);
    for (let i = 0; i < 40; i++) fx.update(1 / 60);
    expect(fx.sparks).toHaveLength(0);
  });

  it("squashes and stretches a merge pop, flashes white at first, and ends at rest", () => {
    const fx = new Effects();
    fx.pop({ x: 0, y: 0 }, 0.34, 0.22, 0.09);
    fx.update(0.01);
    const early = fx.lookAt(0, 0);
    expect(early.flash).toBeGreaterThan(0.5);
    expect(early.sx).not.toBeCloseTo(early.sy, 2);
    fx.update(0.1);
    expect(fx.lookAt(0, 0).flash).toBe(0);
    fx.update(0.3);
    expect(fx.lookAt(0, 0)).toEqual({ sx: 1, sy: 1, flash: 0 });
  });

  it("bumps an item where its flight lands, but not one flying into a machine", () => {
    const fx = new Effects();
    fx.fly(3, { x: 1, y: 1 }, { x: 4, y: 2 });
    fx.feed(3, { x: 1, y: 1 }, { x: 6, y: 6 });
    fx.update(0.3);
    expect(fx.pops.map((p) => p.at)).toEqual([{ x: 4, y: 2 }]);
  });

  it("grows rings after their delay and floats labels up until they are gone", () => {
    const fx = new Effects();
    fx.ring({ x: 1, y: 1 }, 4, 12, "B", 0.3, 0.1);
    fx.label({ x: 1, y: 1 }, "New: stone", 1);
    expect(fx.ringNow(fx.rings[0]!)).toBeNull();
    fx.update(0.25);
    const r = fx.ringNow(fx.rings[0]!)!;
    expect(r.radius).toBeGreaterThan(4);
    expect(r.radius).toBeLessThanOrEqual(12);
    const l1 = fx.labelNow(fx.labels[0]!);
    fx.update(0.5);
    expect(fx.labelNow(fx.labels[0]!).rise).toBeGreaterThan(l1.rise);
    fx.update(0.5);
    expect(fx.busy).toBe(false);
  });
});
