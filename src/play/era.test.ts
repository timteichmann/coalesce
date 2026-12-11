// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { EraChange, FLASH, LENGTH } from "./era.ts";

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
});
