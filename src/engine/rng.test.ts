// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { hash2, pick, random, randomInt } from "./rng.ts";

describe("rng", () => {
  it("repeats exactly from the same state", () => {
    const a = { rng: 123 };
    const b = { rng: 123 };
    const xs = Array.from({ length: 5 }, () => random(a));
    expect(Array.from({ length: 5 }, () => random(b))).toEqual(xs);
    const resumed = { rng: 123 };
    random(resumed);
    random(resumed);
    expect(random({ rng: resumed.rng })).toBe(xs[2]);
  });

  it("stays in range and spreads evenly", () => {
    const s = { rng: 1 };
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) counts[randomInt(s, 4)]!++;
    for (const c of counts) expect(c).toBeGreaterThan(850);
    expect(pick({ rng: 5 }, ["only"])).toBe("only");
  });

  it("hashes positions to fixed values", () => {
    expect(hash2(3, 4)).toBe(hash2(3, 4));
    expect(hash2(3, 4)).not.toBe(hash2(4, 3));
    expect(hash2(-1, 0)).toBeGreaterThanOrEqual(0);
    expect(hash2(-1, 0)).toBeLessThan(1);
  });
});
