// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { msg } from "../engine/i18n.ts";
import { compile } from "./catalog.ts";
import type { EraDef } from "./content.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";

describe("compile", () => {
  const cat = compile(TEST_ERAS);
  const id = (k: string) => cat.itemId(k)!;

  it("numbers items and prices them by level, era and chain value", () => {
    expect(cat.key[id("wood:2")]).toBe("wood:2");
    expect(cat.price[id("rock:0")]).toBe(1);
    expect(cat.price[id("rock:6")]).toBe(64);
    expect(cat.price[id("tool:1")]).toBe(3);
    expect(cat.price[id("clay:0")]).toBe(10);
    expect(cat.era[id("clay:3")]).toBe(1);
  });

  it("merges same items up one level, up to level 6", () => {
    expect(cat.merge(id("rock:0"), id("rock:0"))).toEqual({ item: id("rock:1") });
    expect(cat.merge(id("rock:6"), id("rock:6"))).toBeNull();
  });

  it("merges different items by recipe, in either order", () => {
    expect(cat.merge(id("wood:1"), id("rock:1"))).toEqual({ item: id("tool:0") });
    expect(cat.merge(id("rock:3"), id("tool:0"))).toEqual({ spawner: cat.spawnerId("quarry") });
    expect(cat.merge(id("rock:0"), id("wood:0"))).toBeNull();
  });

  it("compiles spawners with refill in ticks and normalised weights", () => {
    const pile = cat.spawners[cat.spawnerId("pile")!]!;
    expect(pile.refillTicks).toBe(40);
    expect(pile.cumulative).toEqual([0.75, 1]);
    expect(cat.start).toEqual([cat.spawnerId("pile")]);
    expect(cat.goal).toEqual([id("tool:2"), -1]);
  });

  it("rejects broken content with clear messages", () => {
    const base = TEST_ERAS[0]!;
    const broken = (patch: Partial<EraDef>) => () => compile([{ ...base, ...patch }]);
    expect(broken({ recipes: [{ a: "rock:1", b: "nope:1", out: "tool:0" }] })).toThrow('recipe rock:1 + nope:1: unknown item "nope:1"');
    expect(broken({ recipes: [{ a: "rock:1", b: "rock:1", out: "tool:0" }] })).toThrow(/same items/);
    expect(
      broken({
        recipes: [
          { a: "rock:1", b: "wood:1", out: "tool:0" },
          { a: "wood:1", b: "rock:1", out: "tool:1" },
        ],
      }),
    ).toThrow(/defined twice/);
    expect(broken({ chains: [{ id: "short", names: [msg("a")] }] })).toThrow(/1 levels, expected 7/);
    expect(broken({ recipes: [{ a: "rock:1", b: "wood:1", out: "spawner:nope" }] })).toThrow(/unknown spawner/);
  });
});
