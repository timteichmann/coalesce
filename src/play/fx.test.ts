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
});
