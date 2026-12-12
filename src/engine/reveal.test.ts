// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { REVEAL_IN, REVEAL_OUT, Reveal } from "./reveal.ts";

describe("Reveal", () => {
  it("comes in, stays, and goes out, busy only while moving", () => {
    const r = new Reveal();
    expect(r.visible).toBe(false);
    expect(r.busy).toBe(false);
    r.follow(true, REVEAL_IN / 2);
    expect(r.visible).toBe(true);
    expect(r.busy).toBe(true);
    r.follow(true, REVEAL_IN);
    expect(r.t).toBe(1);
    expect(r.busy).toBe(false);
    expect(r.amount(true)).toBeCloseTo(1);
    r.follow(false, REVEAL_OUT / 2);
    expect(r.visible).toBe(true);
    expect(r.busy).toBe(true);
    r.follow(false, REVEAL_OUT);
    expect(r.visible).toBe(false);
    expect(r.busy).toBe(false);
  });

  it("springs past the end coming in with overshoot, never going out", () => {
    const r = new Reveal();
    let peak = 0;
    for (let i = 0; i < 20; i++) {
      r.follow(true, REVEAL_IN / 20);
      peak = Math.max(peak, r.amount(true));
      expect(r.amount()).toBeLessThanOrEqual(1);
    }
    expect(peak).toBeGreaterThan(1);
    for (let i = 0; i < 20; i++) {
      r.follow(false, REVEAL_OUT / 20);
      expect(r.amount(true)).toBeLessThanOrEqual(1);
    }
  });

  it("settles at once", () => {
    const r = new Reveal();
    r.settle(true);
    expect(r.t).toBe(1);
    expect(r.busy).toBe(false);
  });
});
