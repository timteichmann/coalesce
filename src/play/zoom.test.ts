// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { ZOOM_LEVELS, fitLevel, nearestLevel, stepLevel } from "./zoom.ts";

describe("zoom levels", () => {
  it("are whole numbers, each about 1.4 times the last", () => {
    for (let i = 1; i < ZOOM_LEVELS.length; i++) {
      const [a, b] = [ZOOM_LEVELS[i - 1]!, ZOOM_LEVELS[i]!];
      expect(Number.isInteger(b)).toBe(true);
      expect(b / a).toBeGreaterThanOrEqual(1.3);
      expect(b / a).toBeLessThanOrEqual(2);
    }
  });

  it("step in and out from the nearest level, stopping at the ends", () => {
    expect(nearestLevel(6.6)).toBe(6);
    expect(nearestLevel(7.2)).toBe(8);
    expect(stepLevel(6, 1)).toBe(8);
    expect(stepLevel(6, -1)).toBe(4);
    expect(stepLevel(11, 1)).toBe(11);
    expect(stepLevel(1, -1)).toBe(1);
  });

  it("fit the start land and the edge margins on a phone", () => {
    // 8 × 8 tiles of 16 px on a 1008 × 2077 screen with 72 px edge margins and bars.
    expect(fitLevel(128, 128, 1008, 2077, 72, 150, 200)).toBe(6);
    // Nothing fits: the farthest level.
    expect(fitLevel(5000, 5000, 1008, 2077, 72, 150, 200)).toBe(1);
  });

  it("show the whole land at its largest at the farthest level on a phone", () => {
    expect(60 * 16 * ZOOM_LEVELS[0]!).toBeLessThanOrEqual(1008);
  });
});
