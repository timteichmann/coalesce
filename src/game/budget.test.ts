// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { eraBudget } from "./budget.ts";
import { compile } from "./catalog.ts";
import { gameCatalog } from "./eras/index.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";

describe("era budget", () => {
  it("counts taps, merges and cleared drops by hand", () => {
    // Era one's goal, tool:2, is four tools, each a rock:1 and a wood:1 merged: eight
    // rock:0 and eight wood:0 from a Pile dropping rock three times in four. The Pile is
    // tapped as often as the wood takes, 32 times; the 16 rocks over are cleared away.
    const b = eraBudget(compile(TEST_ERAS), 0, "hand");
    expect(b.taps).toBeCloseTo(32);
    expect(b.sells).toBeCloseTo(16);
    expect(b.merges).toBeCloseTo(15);
    expect(b.feeds).toBe(0);
    expect(b.uses).toEqual([]);
  });

  it("bounds every era of the game: fully built takes no longer than by hand", () => {
    const cat = gameCatalog();
    cat.eras.forEach((_, era) => {
      const hand = eraBudget(cat, era, "hand");
      const built = eraBudget(cat, era, "built");
      expect(Number.isFinite(hand.minutes)).toBe(true);
      expect(built.minutes).toBeLessThanOrEqual(hand.minutes);
      expect(built.minutes).toBeGreaterThan(0);
    });
  });
});
