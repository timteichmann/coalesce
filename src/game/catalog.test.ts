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
    expect(cat.price[id("rock:0")]).toBe(0);
    expect(cat.price[id("rock:1")]).toBe(1);
    expect(cat.price[id("rock:6")]).toBe(243);
    expect(cat.price[id("tool:1")]).toBe(2);
    expect(cat.price[id("tool:2")]).toBe(5);
    expect(cat.price[id("clay:0")]).toBe(0);
    expect(cat.price[id("clay:1")]).toBe(10);
    expect(cat.era[id("clay:3")]).toBe(1);
  });

  it("pays more for a merged item than for the two that went into it", () => {
    for (let i = 0; i < cat.key.length; i++) {
      const up = cat.merge(i, i);
      if (up && cat.level[up.item]! >= 0) expect(cat.price[up.item]!).toBeGreaterThan(2 * cat.price[i]!);
    }
  });

  it("merges same items up one level, up to level 6", () => {
    expect(cat.merge(id("rock:0"), id("rock:0"))).toEqual({ item: id("rock:1") });
    expect(cat.merge(id("rock:6"), id("rock:6"))).toBeNull();
  });

  it("merges different items by recipe, in either order", () => {
    expect(cat.merge(id("wood:1"), id("rock:1"))).toEqual({ item: id("tool:0") });
    expect(cat.merge(id("tool:6"), id("tool:6"))).toEqual({ item: id("plan:mine") });
    expect(cat.merge(id("rock:0"), id("wood:0"))).toBeNull();
  });

  it("compiles spawners with refill in ticks and normalised weights", () => {
    const pile = cat.spawners[cat.spawnerId("pile")!]!;
    expect(pile.refillTicks).toBe(40);
    expect(pile.cumulative).toEqual([0.75, 1]);
    expect(cat.start).toEqual([cat.spawnerId("pile")]);
    expect(cat.goal).toEqual([id("tool:2"), id("goal:yard")]);
  });

  it("gives a goal machine its goal item, outside every chain", () => {
    const yard = cat.machines[cat.machineId("yard")!]!;
    expect(yard.output).toBe(id("goal:yard"));
    expect([yard.goalRuns, yard.goalWait]).toEqual([3, 40]);
    expect(cat.level[yard.output]).toBe(-1);
  });

  it("refuses a goal machine with an output", () => {
    const [one, two] = TEST_ERAS;
    const bad = { ...two!, machines: two!.machines!.map((m) => (m.id === "yard" ? { ...m, output: "clay:0" } : m)) };
    expect(() => compile([one!, bad])).toThrow(/goal machine/);
  });

  it("marks start spawners and the one a goal turns into as given", () => {
    expect(cat.spawners[cat.spawnerId("pile")!]!.start).toBe(true);
    expect(cat.spawners[cat.spawnerId("hearth")!]!.start).toBe(true);
    expect(cat.spawners[cat.spawnerId("quarry")!]!.start).toBe(false);
  });

  it("compiles machines with work in ticks and the frontier unlock", () => {
    const press = cat.machines[cat.machineId("press")!]!;
    expect(press).toMatchObject({ inputs: [id("rock:1"), id("wood:1")], counts: [2, 1], output: id("tool:0"), workTicks: 40, unlock: id("tool:1") });
    expect(cat.machines[cat.machineId("late")!]).toMatchObject({ era: 1, unlock: id("rock:0") });
  });

  it("marks materials: fuel, item costs, era goals", () => {
    const cat = compile(TEST_ERAS);
    const material = (k: string) => cat.material[cat.itemId(k)!];
    expect(["rock:0", "rock:1", "tool:2"].map(material)).toEqual([true, true, true]);
    // Not a foundation's unlock: it is made once.
    expect(["wood:0", "wood:2", "wood:6", "tool:3", "clay:1"].map(material)).toEqual([false, false, false, false, false]);
  });

  it("rejects broken content with clear messages", () => {
    const base = TEST_ERAS[0]!;
    // Without the blueprint, so a patch to the recipes doesn't break it first.
    const plain: EraDef = { ...base, blueprints: [], recipes: base.recipes.filter((r) => r.out !== "plan:mine"), spawners: base.spawners.filter((s) => s.id !== "mine") };
    const broken = (patch: Partial<EraDef>) => () => compile([{ ...plain, ...patch }]);
    expect(broken({ recipes: [{ a: "rock:1", b: "nope:1", out: "tool:0" }] })).toThrow('recipe rock:1 + nope:1: unknown item "nope:1"');
    expect(broken({ recipes: [{ a: "rock:1", b: "rock:1", out: "tool:0" }] })).toThrow(/same items/);
    expect(broken({ foundation: { name: msg("Floor"), price: 0, unlock: "rock:2" } })).toThrow(/foundation: price must be a whole number ≥ 1/);
    expect(broken({ foundation: { name: msg("Floor"), price: 2, unlock: "nope:2" } })).toThrow(/foundation: unknown item "nope:2"/);
    expect(
      broken({
        recipes: [
          { a: "rock:1", b: "wood:1", out: "tool:0" },
          { a: "wood:1", b: "rock:1", out: "tool:1" },
        ],
      }),
    ).toThrow(/defined twice/);
    expect(broken({ chains: [{ id: "short", names: [msg("a")] }] })).toThrow(/1 levels, expected 7/);
    expect(broken({ recipes: [{ a: "rock:1", b: "wood:1", out: "spawner:nope" }] })).toThrow(/unknown item "spawner:nope"/);
    const machine = { id: "m", name: msg("M"), inputs: [], output: "rock:0", time: 1, price: 1 };
    expect(broken({ machines: [{ ...machine, output: "nope:0" }] })).toThrow('machine "m": unknown item "nope:0"');
    expect(broken({ machines: [{ ...machine, time: 0 }] })).toThrow(/time > 0/);
    expect(broken({ machines: [{ ...machine, inputs: [{ item: "rock:1", count: 0 }] }] })).toThrow(/count of "rock:1"/);
    expect(broken({ machines: [machine, machine] })).toThrow(/defined twice/);
    expect(broken({ fromGoal: "pile" })).toThrow(/first era has no goal before it/);
    // A later era's recipe made only of earlier items could be merged before its era opens.
    const second = TEST_ERAS[1]!;
    expect(() => compile([base, { ...second, recipes: [...second.recipes, { a: "rock:6", b: "wood:3", out: "rock:0" }] }])).toThrow("recipe rock:6 + wood:3: makes something of another era");
    expect(broken({ machines: [{ ...machine, makes: "level" }] })).toThrow(/a machine made for one item has no inputs or output/);
    expect(broken({ machines: [{ id: "m", name: msg("M"), inputs: [], time: 1, price: 1 }] })).toThrow(/needs an output/);
    expect(broken({ machines: [{ ...machine, made: { a: "rock:6", b: "wood:6" } }] })).toThrow(/one made by merging has no price/);
    expect(broken({ machines: [{ ...machine, price: undefined }] })).toThrow(/needs price/);
  });

  it("compiles structures made by merging, with their era, and their ingredients as materials", () => {
    const heap = { type: "spawner" as const, kind: cat.spawnerId("heap")! };
    expect(cat.build(id("rock:6"), id("rock:6"))).toEqual({ key: "rock:6+rock:6", a: id("rock:6"), b: id("rock:6"), out: heap, era: 0, recipeEra: 0 });
    expect(cat.build(id("tool:1"), id("wood:3"))).toMatchObject({ out: { type: "container", kind: cat.containerId("basket")! }, era: 0 });
    expect(cat.build(id("rock:4"), id("wood:5"))).toMatchObject({ out: { type: "machine", kind: cat.machineId("oven")! }, era: 1 });
    expect(cat.build(id("rock:5"), id("rock:5"))).toBeNull();
    expect(cat.builds).toHaveLength(11);
    expect(cat.structure(heap)).toMatchObject({ key: "heap", era: 0 });
    expect(["rock:6", "wood:5", "tool:1"].map((k) => cat.material[id(k)])).toEqual([true, true, true]);
    expect(cat.goalBuild).toEqual([null, null]);
  });

  it("counts an era's goal structure among that era's recipes, though the structure is of the next", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const goalCat = compile([{ ...one, goal: "machine:oven" }, two]);
    const id = (k: string) => goalCat.itemId(k)!;
    expect(goalCat.build(id("rock:4"), id("wood:5"))).toMatchObject({ era: 1, recipeEra: 0 });
    expect(goalCat.build(id("clay:5"), id("rock:5"))).toMatchObject({ era: 1, recipeEra: 1 });
    // Its ingredients must be there in the era it is the goal of.
    const kiln = { ...one, goal: "machine:kiln" };
    expect(() => compile([kiln, two])).toThrow('machine "kiln" made: an ingredient belongs to a later era than the goal it makes');
  });

  it("rejects broken structure merges with clear messages", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const heap = one.spawners.find((s) => s.id === "heap")!;
    const withHeap = (made: { a: string; b: string }, more: Partial<EraDef> = {}) => () =>
      compile([{ ...one, ...more, spawners: one.spawners.map((s) => (s === heap ? { ...s, made } : s)) }, two]);
    expect(withHeap({ a: "rock:5", b: "rock:5" })).toThrow('spawner "heap" made: two equal items make a structure only at the top level');
    expect(withHeap({ a: "rock:1", b: "wood:1" })).toThrow(/rock:1 \+ wood:1 already makes something/);
    expect(withHeap({ a: "rock:6", b: "clay:1" })).toThrow(/an ingredient belongs to a later era/);
    expect(withHeap({ a: "rock:6", b: "nope:1" })).toThrow('spawner "heap" made: unknown item "nope:1"');
    expect(withHeap({ a: "rock:6", b: "rock:6" }, { goal: "machine:digger" })).toThrow(/goal: "machine:digger" isn't made by merging/);
    expect(withHeap({ a: "rock:6", b: "rock:6" }, { goal: "spawner:nope" })).toThrow(/goal: unknown structure "spawner:nope"/);
  });

  it("rejects broken blueprints and structures grown from others", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    expect(() => compile([{ ...one, recipes: one.recipes.filter((r) => r.out !== "plan:mine") }, two])).toThrow('blueprint "mine": no recipe makes it');
    expect(() => compile([{ ...one, spawners: one.spawners.filter((s) => s.id !== "mine") }, two])).toThrow('blueprint "plan:mine": nothing is made with it');
    const loop = { ...two, machines: two.machines!.map((m) => (m.id === "oven" ? { ...m, made: { a: "machine:stove", b: "clay:5" } } : m.id === "stove" ? { ...m, made: { a: "machine:oven", b: "clay:4" } } : m)) };
    expect(() => compile([one, loop])).toThrow(/grows out of itself/);
    const twice = { ...two, machines: two.machines!.map((m) => (m.id === "oven" ? { ...m, made: { a: "machine:camp", b: "clay:4" } } : m)) };
    expect(() => compile([one, twice])).toThrow(/machine:camp \+ clay:4 already makes something/);
    const early = { ...one, machines: [...one.machines!, { id: "x", name: one.name, inputs: [], store: { capacity: 1 }, made: { a: "machine:camp", b: "clay:1" } }] };
    expect(() => compile([early, two])).toThrow(/belongs to a later era than the structure/);
  });

  it("finds what an item dropped on a structure makes", () => {
    const mine = cat.upgrade({ type: "spawner", kind: cat.spawnerId("pile")! }, id("plan:mine"));
    expect(mine).toMatchObject({ out: { type: "spawner", kind: cat.spawnerId("mine")! }, era: 0 });
    expect(cat.upgrade({ type: "machine", kind: cat.machineId("camp")! }, id("clay:4"))).toMatchObject({ out: { type: "machine", kind: cat.machineId("stove")! }, era: 1 });
    expect(cat.upgrade({ type: "machine", kind: cat.machineId("camp")! }, id("clay:3"))).toBeNull();
    expect(cat.upgrades).toHaveLength(4);
  });
});
