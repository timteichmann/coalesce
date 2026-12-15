// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { compile } from "./catalog.ts";
import type { EraDef } from "./content.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";
import { fullCost, relevance, staleChains } from "./relevance.ts";

const cat = compile(TEST_ERAS);
const id = (k: string) => cat.itemId(k)!;

describe("relevance", () => {
  it("lists the eras that need each chain, through structures grown out of others", () => {
    // rock, wood, tool (era one), clay (era two).
    expect(relevance(cat)).toEqual([[0, 1], [0, 1], [0, 1], [1]]);
  });

  it("finds a chain that goes stale", () => {
    expect(staleChains(cat)).toEqual([]);
    // Tool is needed in era two only through the chest, which grows out of the basket (wood + tool).
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const chestless = compile([one, { ...two, containers: [] }]);
    expect(staleChains(chestless)).toEqual([{ chain: "tool:0", missing: [1] }]);
  });
});

describe("fullCost", () => {
  it("expands an item into drops and merges, the cheaper way", () => {
    // From the given Pile only (the Mine has to be made first): 64 rock:0 and 63 merges.
    expect(fullCost(cat, { item: id("rock:6") })).toEqual({ drops: new Map([[id("rock:0"), 64]]), merges: 63 });
    // tool:0 = rock:1 + wood:1 (two of the level below and a merge each) and a merge.
    expect(fullCost(cat, { item: id("tool:0") })).toEqual({ drops: new Map([[id("rock:0"), 2], [id("wood:0"), 2]]), merges: 3 });
  });

  it("expands a structure into everything it is made of", () => {
    const heap = fullCost(cat, { type: "spawner", kind: cat.spawnerId("heap")! });
    expect(heap).toEqual({ drops: new Map([[id("rock:0"), 128]]), merges: 127 });
    // The Mine: the Pile it grows out of, and its blueprint, two tool:6.
    const tool6 = fullCost(cat, { item: id("tool:6") });
    const pile = fullCost(cat, { type: "spawner", kind: cat.spawnerId("pile")! });
    const mine = fullCost(cat, { type: "spawner", kind: cat.spawnerId("mine")! });
    expect(mine.merges).toBe(pile.merges + 2 * tool6.merges + 2);
    // The stove grows out of a bought camp: just its clay:4.
    expect(fullCost(cat, { type: "machine", kind: cat.machineId("stove")! }).merges).toBe(fullCost(cat, { item: id("clay:4") }).merges + 1);
  });
});
