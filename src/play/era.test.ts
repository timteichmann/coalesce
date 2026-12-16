// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { EraChange, FLASH, GLIDE, LENGTH } from "./era.ts";

const change = () => new EraChange(0, 1, { x: 5, y: 5 }, [{ x: 5, y: 5 }, { x: 6, y: 5 }, { x: 4, y: 5 }]);

describe("EraChange", () => {
  it("keeps the old look until the flash peaks, then the new", () => {
    const e = change();
    e.update(FLASH - 0.01);
    expect(e.styleEra).toBe(0);
    expect(e.glow).toBeGreaterThan(0.9);
    expect(e.flash).toBeGreaterThan(0.9);
    e.update(0.02);
    expect(e.styleEra).toBe(1);
    expect(e.flash).toBeGreaterThan(0.9);
  });

  it("brings the spawners in one after another after the flash", () => {
    const e = change();
    e.update(FLASH);
    expect([0, 1, 2].map((i) => e.hidden(i))).toEqual([true, true, true]);
    e.t = e.appearsAt(1);
    expect([0, 1, 2].map((i) => e.hidden(i))).toEqual([false, false, true]);
    expect(e.appearsAt(2)).toBeLessThan(LENGTH);
  });

  it("shows the title after the flash and ends with it faded", () => {
    const e = change();
    expect(e.title).toBe(0);
    e.t = FLASH + 1;
    expect(e.title).toBe(1);
    e.t = LENGTH;
    expect(e.title).toBe(0);
    expect(e.done).toBe(true);
    expect(e.flash).toBe(0);
    expect(e.sweep).toBe(-1);
  });

  it("glides the camera after the flash, easing in and out, and the rest waits for it", () => {
    const e = change();
    const before = e.appearsAt(0);
    e.update(FLASH);
    e.glideTo({ x: 0, y: 0 }, { x: 100, y: -40 });
    expect(e.appearsAt(0)).toBeCloseTo(before + GLIDE);
    expect(e.camera()).toEqual({ x: 0, y: 0, done: false });
    e.update(GLIDE / 4);
    const q = e.camera()!;
    expect(q.x).toBeGreaterThan(0);
    expect(q.x).toBeLessThan(25);
    e.update(GLIDE / 4);
    expect(e.camera()!.x).toBeCloseTo(50);
    e.update(GLIDE);
    expect(e.camera()).toEqual({ x: 100, y: -40, done: true });
    expect(e.camera()).toBeNull();
    e.t = LENGTH;
    expect(e.done).toBe(false);
    e.t = LENGTH + GLIDE;
    expect(e.done).toBe(true);
  });

  it("stops the glide when the player takes the camera", () => {
    const e = change();
    e.update(FLASH);
    e.glideTo({ x: 0, y: 0 }, { x: 100, y: 0 });
    e.update(0.1);
    e.stopGlide();
    expect(e.camera()).toBeNull();
  });
});
