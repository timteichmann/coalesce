// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { barPixels, nextBarStep } from "./widgets.ts";

describe("progress bars in whole pixels", () => {
  it("fill only whole pixels, and are full only when done", () => {
    expect(barPixels(0, 80, 12)).toBe(0);
    expect(barPixels(79, 80, 12)).toBe(11);
    expect(barPixels(80, 80, 12)).toBe(12);
    expect(barPixels(200, 80, 12)).toBe(12);
  });

  it("know the next count at which they grow", () => {
    for (let total = 1; total <= 90; total++) {
      for (const width of [1, 5, 12, 28, 60]) {
        for (let done = 0; done < total; done++) {
          let next = done + 1;
          while (barPixels(next, total, width) === barPixels(done, total, width) && next <= total) next++;
          expect(nextBarStep(done, total, width)).toBe(next);
        }
      }
    }
  });
});
