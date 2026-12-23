// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState, parseState } from "../core/state.ts";
import { TICKS_PER_SECOND, compile, recipeKey } from "./catalog.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";
import { LEVELS, type EraDef } from "./content.ts";
import { gameCatalog } from "./eras/index.ts";
import { foundationEra, layFoundation, removeFoundation, buyNear, canPay, costIn, machineCost, plotCost, shortOf, declutter, declutterPlan, DECLUTTER_MAX, looseCount, sellAllLike, setLocked, edgeTiles, reach, refund, sellAt, SELL_BACK, boostStore, itemsHeld, machineItems, missingItem, knownPartners, levelPartners, takers, salePrice, PULL_TICKS, sellContainer, buyHint, hintPrice, HINT_PER_LEVEL, nextHint, build, machineStatus, starved, buyPlot, turnBelt, aimArm, tubeTo, tubeExit, bridgeOver, gridEnergy, beltJoins, beltEnds, ARM_LEFT, ARM_RIGHT, END_BACK, END_FRONT, UNDER_BACK, UNDER_FRONT, UNDER_LEFT, UNDER_RIGHT, JOIN_BEND, JOIN_LEFT, JOIN_RIGHT, canBuild, targetMerge, maxLevel, partsOf, takeApart, canBuyPlot, drag, dropKind, machinePrice, machineUnlocked, nearestFree, freeSpot, plotPrice, plotEra, plotOpen, PLOT_BASE, PLOT_GROWTH, sell, step, tap, quietTicks, skip, type GameEvent } from "./rules.ts";
import { BUFFER_RUNS, LEVEL_SPEED, MAP, PLOTS, World, betterSteps, boxCount, plotRing, speedSteps, structureKey } from "./world.ts";
import type { At } from "./rules.ts";

const cat = compile(TEST_ERAS);
const id = (k: string) => cat.itemId(k)!;
const mid = MAP / 2;

function world(seed = 1): World {
  return World.fromSave(cat, newState(seed));
}

/** A world with items placed by key at tiles relative to the centre. */
function withItems(items: [number, number, string][]): World {
  const w = world();
  for (const [dx, dy, k] of items) w.setItem(mid + dx, mid + dy, id(k));
  return w;
}

const at = (dx: number, dy: number) => ({ x: mid + dx, y: mid + dy });

const quarry = cat.spawnerId("quarry")!;

/** Puts a full quarry on a tile relative to the centre, as merging would make one. */
function addQuarry(w: World, dx: number, dy: number): number {
  return w.addSpawner(quarry, mid + dx, mid + dy, cat.spawners[quarry]!.stock, 0);
}

/** Puts an empty container of a kind on a tile, as merging would make one. */
function addBox(w: World, kind: number, t: { x: number; y: number }): number {
  return w.addContainer(kind, t.x, t.y);
}

describe("a new game", () => {
  it("owns the middle 8 × 8 tiles and has the start spawner", () => {
    const w = world();
    expect(w.ownedPlots()).toBe(16);
    expect(w.owned(mid - 4, mid - 4)).toBe(true);
    expect(w.owned(mid + 3, mid + 3)).toBe(true);
    expect(w.owned(mid + 4, mid)).toBe(false);
    expect(w.spawners).toHaveLength(1);
    expect(w.spawnerAt(mid - 1, mid - 1)).toBe(0);
  });
});

describe("structures made by merging", () => {
  it("makes a spawner from two top items, full, on the tile merged on, and remembers it", () => {
    const w = withItems([[0, 0, "rock:6"], [1, 1, "rock:6"]]);
    expect(dropKind(w, at(0, 0), at(1, 1))).toBe("merge");
    const e = drag(w, at(0, 0), at(1, 1));
    expect(e).toMatchObject({ kind: "assembled", to: at(1, 1), type: "spawner", key: "spawner:heap", found: true, newEra: false });
    const heap = w.spawners[w.spawnerAt(mid + 1, mid + 1)]!;
    expect(cat.spawners[heap.kind]!.key).toBe("heap");
    expect(heap.stock).toBe(5);
    expect(w.itemAt(mid, mid)).toBe(-1);
    expect(w.built.has("spawner:heap")).toBe(true);
    // Every copy is made the same way; the second is no find.
    w.setItem(mid + 2, mid, id("rock:6"));
    w.setItem(mid + 3, mid, id("rock:6"));
    expect(drag(w, at(2, 0), at(3, 0))).toMatchObject({ kind: "assembled", found: false });
    expect(w.spawners.filter((s) => s.kind === heap.kind)).toHaveLength(2);
  });

  it("makes a container from two different items", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "wood:3"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "assembled", type: "container", key: "container:basket" });
    expect(w.containerAt(mid + 1, mid)).toBe(0);
    expect(w.containers[0]).toMatchObject({ held: [] });
  });

  it("swaps two items whose structure belongs to an era not open yet, saying which", () => {
    const w = withItems([[0, 0, "rock:4"], [1, 0, "wood:5"]]);
    expect(dropKind(w, at(0, 0), at(1, 0))).toBe("swap");
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "swap", later: 1 });
    expect(w.itemAt(mid, mid)).toBe(id("wood:5"));
    expect(w.machines).toHaveLength(0);
  });

  it("swaps two items whose recipe makes something of an era not open yet, and merges them once it is", () => {
    const w = withItems([[0, 0, "rock:5"], [1, 0, "wood:6"]]);
    expect(dropKind(w, at(0, 0), at(1, 0))).toBe("swap");
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "swap", later: 1 });
    expect(w.itemAt(mid, mid)).toBe(id("wood:6"));
    w.era = 1;
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", item: id("clay:1") });
  });

  it("makes a machine only on its era's foundation, saying so", () => {
    const w = withItems([[0, 0, "rock:4"], [1, 0, "wood:5"]]);
    w.era = 1;
    expect(dropKind(w, at(0, 0), at(1, 0))).toBe("none");
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
    w.ground[mid * MAP + mid + 1] = 2;
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "assembled", type: "machine", key: "machine:oven" });
    expect(w.machineAt(mid + 1, mid)).toBe(0);
  });

  it("opens the next era when the goal is a structure, even one of that era", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const goalCat = compile([{ ...one, goal: "machine:oven" }, { ...two, foundation: undefined }]);
    const w = World.fromSave(goalCat, newState(1));
    w.setItem(mid, mid, goalCat.itemId("rock:4")!);
    w.setItem(mid + 1, mid, goalCat.itemId("wood:5")!);
    const e = drag(w, at(0, 0), at(1, 0));
    expect(e).toMatchObject({ kind: "assembled", key: "machine:oven", newEra: true });
    expect(w.era).toBe(1);
    // The era's first spawner goes beside the goal, its start spawners after.
    if (e.kind !== "assembled") throw new Error();
    expect(e.spawners).toHaveLength(2);
    expect(w.machineAt(mid + 1, mid)).toBe(0);
  });

  it("lays the one tile of foundation a goal machine needs, for free; later ones need it laid", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const goalCat = compile([{ ...one, goal: "machine:oven" }, two]);
    const w = World.fromSave(goalCat, newState(1));
    w.setItem(mid, mid, goalCat.itemId("rock:4")!);
    w.setItem(mid + 1, mid, goalCat.itemId("wood:5")!);
    expect(dropKind(w, at(0, 0), at(1, 0))).toBe("merge");
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "assembled", key: "machine:oven", newEra: true });
    expect(w.groundAt(mid + 1, mid)).toBe(1);
    w.setItem(mid, mid + 2, goalCat.itemId("rock:4")!);
    w.setItem(mid + 1, mid + 2, goalCat.itemId("wood:5")!);
    expect(drag(w, at(0, 2), at(1, 2))).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
  });

  it("refuses a goal made from a structure or an item of a later era than the goal's", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const late = two.chains[0]!.id;
    const machines = [...(two.machines ?? []), { id: "smelter", name: "Smelter", inputs: [], store: { capacity: 10, boost: 1 }, made: { a: "machine:oven", b: `${late}:2` } }];
    expect(() => compile([{ ...one, goal: "machine:smelter" }, { ...two, machines } as EraDef])).toThrow(/later era than the goal it makes/);
  });

  it("shows a structure merge as a partner once made", () => {
    const w = world();
    expect(knownPartners(w, id("tool:1"))[id("wood:3")]).toBe(0);
    w.built.add("container:basket");
    expect(knownPartners(w, id("tool:1"))[id("wood:3")]).toBe(1);
    expect(knownPartners(w, id("wood:3"))[id("tool:1")]).toBe(1);
  });

  it("saves which kinds the player has made", () => {
    const w = withItems([[0, 0, "rock:6"], [1, 1, "rock:6"]]);
    drag(w, at(0, 0), at(1, 1));
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect([...back.built]).toEqual(["spawner:heap"]);
  });

  it("saves structures grown out of another, so the journal keeps showing them", () => {
    const w = world();
    w.setItem(mid, mid, id("plan:mine"));
    expect(drag(w, at(0, 0), at(-1, -1))).toMatchObject({ kind: "assembled", key: "spawner:mine" });
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect(back.built.has("spawner:mine")).toBe(true);
  });
});

describe("structures made from other structures", () => {
  const pile = cat.spawnerId("pile")!;
  const camp = cat.machineId("camp")!;

  it("merges two top items into a blueprint", () => {
    const w = withItems([[0, 0, "tool:6"], [1, 0, "tool:6"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", item: id("plan:mine"), recipe: true });
    expect(cat.blueprint[id("plan:mine")]).toBe(true);
    expect(cat.blueprint[id("tool:6")]).toBe(false);
  });

  it("turns a basic spawner into the better one its blueprint makes, full, on its tile, locked as it was", () => {
    const w = world();
    const s = w.spawners[0]!;
    s.stock = 1;
    s.locked = true;
    w.setItem(mid, mid, id("plan:mine"));
    const on = { x: s.x, y: s.y };
    expect(takers(w, id("plan:mine")).map((t) => t.key)).toEqual(["pile"]);
    expect(dropKind(w, at(0, 0), on)).toBe("upgrade");
    expect(drag(w, at(0, 0), on)).toMatchObject({ kind: "assembled", to: on, type: "spawner", key: "spawner:mine", found: true, spilled: [], lost: 0 });
    expect(w.itemAt(mid, mid)).toBe(-1);
    expect(w.spawners).toHaveLength(1);
    expect(w.spawners[0]).toMatchObject({ kind: cat.spawnerId("mine")!, x: on.x, y: on.y, stock: 7, locked: true });
    expect(w.spawners.some((x) => x.kind === pile)).toBe(false);
  });

  it("says which drops stop when the last spawner dropping them grows into one that doesn't", () => {
    // The Pile drops rock:0 and wood:0, the Mine rock:1 only.
    const w = world();
    w.setItem(mid, mid, id("plan:mine"));
    expect(drag(w, at(0, 0), at(-1, -1))).toMatchObject({ kind: "assembled", stopped: [id("rock:0"), id("wood:0")] });
    // With a second Pile on the map nothing stops.
    const v = world();
    v.addSpawner(pile, mid + 2, mid + 2, 4, 0);
    v.setItem(mid, mid, id("plan:mine"));
    expect(drag(v, at(0, 0), at(-1, -1))).toMatchObject({ kind: "assembled", stopped: [] });
  });

  it("grows a machine out of its predecessor once its era opens, keeping an energy store's energy", () => {
    const w = world();
    w.addMachine(camp, mid + 2, mid);
    w.machines[0]!.energy = 3;
    w.setItem(mid, mid, id("clay:4"));
    // Era two hasn't opened: it says so.
    expect(dropKind(w, at(0, 0), at(2, 0))).toBe("none");
    expect(drag(w, at(0, 0), at(2, 0))).toMatchObject({ kind: "refused", reason: { why: "later", era: 1 } });
    w.era = 1;
    // Era two's machines stand on its floor.
    expect(drag(w, at(0, 0), at(2, 0))).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
    w.ground[mid * MAP + mid + 2] = 2;
    expect(drag(w, at(0, 0), at(2, 0))).toMatchObject({ kind: "assembled", key: "machine:stove" });
    expect(w.machines).toHaveLength(1);
    expect(w.machines[0]).toMatchObject({ kind: cat.machineId("stove")!, energy: 3 });
  });

  it("keeps a container's contents in the one it grows into, putting out what doesn't fit", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "wood:3"]]);
    drag(w, at(0, 0), at(1, 0));
    const basket = w.containers[0]!;
    basket.held = [{ item: id("rock:0"), count: 3 }];
    w.era = 1;
    w.setItem(mid, mid, id("clay:3"));
    const e = drag(w, at(0, 0), at(1, 0));
    expect(e).toMatchObject({ kind: "assembled", key: "container:chest", spilled: [], lost: 0 });
    expect(w.containers[0]).toMatchObject({ kind: cat.containerId("chest")!, held: [{ item: id("rock:0"), count: 3 }] });
  });

  it("puts out what a machine held when it grows into a structure that holds none of it", () => {
    const one = TEST_ERAS[0]!;
    const two = TEST_ERAS[1]!;
    // The press (era one, takes rock:1 and wood:1) grows into a box of era two.
    const c = compile([
      one,
      { ...two, containers: [...(two.containers ?? []), { id: "crate", name: one.name, capacity: 2, made: { a: "machine:press", b: "clay:5" } }] },
    ]);
    const w = World.fromSave(c, newState(1));
    w.era = 1;
    const m = w.machines[w.addMachine(c.machineId("press")!, mid + 1, mid)]!;
    m.buffer = [2, 1];
    w.setItem(mid, mid, c.itemId("clay:5")!);
    const e = drag(w, at(0, 0), at(1, 0));
    if (e.kind !== "assembled") throw new Error(e.kind);
    expect(e.spilled.map((p) => c.key[p.item])).toEqual(["rock:1", "rock:1", "wood:1"]);
    for (const p of e.spilled) expect(w.itemAt(p.to.x, p.to.y)).toBe(p.item);
    expect(w.containerAt(mid + 1, mid)).toBe(0);
  });
});

describe("machines made for one item", () => {
  /** A world in era two with a machine of a kind made on paved ground at (2, 0). */
  function withMachine(key: string): { w: World; m: number } {
    const w = world();
    w.era = 1;
    w.ground[mid * MAP + mid + 2] = 2;
    return { w, m: w.addMachine(cat.machineId(key)!, mid + 2, mid) };
  }

  it("comes unset, and the first item dropped on it fixes what a level machine makes", () => {
    const { w, m } = withMachine("forge");
    expect(machineStatus(w, m)).toBe("unset");
    w.setItem(mid, mid, id("rock:3"));
    expect(takers(w, id("rock:3")).map((t) => t.key)).toContain("forge");
    expect(dropKind(w, at(0, 0), at(2, 0))).toBe("target");
    expect(drag(w, at(0, 0), at(2, 0))).toMatchObject({ kind: "targeted", machine: m, item: id("rock:3") });
    expect(w.itemAt(mid, mid)).toBe(-1);
    expect(w.machines[m]).toMatchObject({ inputs: [id("rock:2")], counts: [2], output: id("rock:3") });
    // Set for good: another item is fed to it or refused, never a new target.
    w.setItem(mid, mid, id("rock:4"));
    expect(dropKind(w, at(0, 0), at(2, 0))).toBe("none");
    w.setItem(mid, mid, id("rock:2"));
    expect(dropKind(w, at(0, 0), at(2, 0))).toBe("feed");
  });

  it("takes no level 0 item or blueprint", () => {
    const { w, m } = withMachine("forge");
    expect(targetMerge(w, m, id("rock:0"))).toBeNull();
    expect(targetMerge(w, m, id("plan:mine"))).toBeNull();
    expect(targetMerge(w, m, id("clay:6"))).toEqual([id("clay:5"), id("clay:5")]);
  });

  it("climbs two levels a run in a Double forge, from four of the item two levels below", () => {
    const { w, m } = withMachine("doubleforge");
    expect(targetMerge(w, m, id("rock:1"))).toBeNull();
    expect(targetMerge(w, m, id("rock:2"))).toEqual([id("rock:0"), id("rock:0")]);
    w.setItem(mid, mid, id("rock:4"));
    drag(w, at(0, 0), at(2, 0));
    expect(w.machines[m]).toMatchObject({ inputs: [id("rock:2")], counts: [4], output: id("rock:4") });
    w.machines[m]!.buffer = [4];
    const made = [];
    for (let i = 0; i < TICKS_PER_SECOND + 2; i++) made.push(...step(w).filter((e) => e.kind === "made"));
    expect(made).toContainEqual(expect.objectContaining({ item: id("rock:4") }));
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.machines[m]).toMatchObject({ counts: [4], output: id("rock:4") });
  });

  it("makes a recipe machine only for a recipe the player has made by hand", () => {
    // Also what a machine of its own makes (tool:0 is the press's): that one just does it better.
    const { w, m } = withMachine("mixer");
    expect(targetMerge(w, m, id("tool:0"))).toBeNull();
    // Made once by hand, in any era (this one's too).
    w.recipes.add(recipeKey("rock:1", "wood:1"));
    expect(targetMerge(w, m, id("tool:0"))).toEqual([id("rock:1"), id("wood:1")]);
    expect(targetMerge(w, m, id("rock:3"))).toBeNull();
    w.era = 0;
    expect(targetMerge(w, m, id("tool:0"))).toEqual([id("rock:1"), id("wood:1")]);
    w.era = 1;
    w.setItem(mid, mid, id("tool:0"));
    drag(w, at(0, 0), at(2, 0));
    expect(w.machines[m]).toMatchObject({ inputs: [id("rock:1"), id("wood:1")], counts: [1, 1], output: id("tool:0") });
  });

  it("runs like any machine once set, and keeps its item through a save", () => {
    const { w, m } = withMachine("forge");
    w.setItem(mid, mid, id("rock:3"));
    drag(w, at(0, 0), at(2, 0));
    w.machines[m]!.buffer = [2];
    for (let i = 0; i < TICKS_PER_SECOND + 2; i++) step(w);
    expect(looseCount(w, id("rock:3"))).toBe(1);
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect(back.machines[0]).toMatchObject({ output: id("rock:3"), inputs: [id("rock:2")] });
  });

  it("grows into another structure only while unset", () => {
    // A set machine made for one item that has a successor refuses, saying why.
    const c = compile(TEST_ERAS.map((e, i) => (i === 1 ? { ...e, machines: [...e.machines!, { id: "big", name: e.name, inputs: [], makes: "level" as const, time: 1, made: { a: "machine:forge", b: "clay:3" } }] } : e)));
    const v = World.fromSave(c, newState(1));
    v.era = 1;
    v.ground[mid * MAP + mid + 2] = 2;
    const f = v.addMachine(c.machineId("forge")!, mid + 2, mid);
    v.setItem(mid, mid, c.itemId("clay:3")!);
    expect(dropKind(v, at(0, 0), at(2, 0))).toBe("upgrade");
    v.setMerge(f, c.itemId("rock:1")!, c.itemId("rock:1")!);
    expect(dropKind(v, at(0, 0), at(2, 0))).toBe("none");
    expect(drag(v, at(0, 0), at(2, 0))).toMatchObject({ kind: "refused", reason: { why: "set" } });
  });
});

describe("structure levels", () => {
  const pile = cat.spawnerId("pile")!;

  it("open one level per era after the structure's own", () => {
    const w = world();
    expect(maxLevel(w, "spawner", pile)).toBe(0);
    w.era = 1;
    expect(maxLevel(w, "spawner", pile)).toBe(1);
    expect(maxLevel(w, "machine", cat.machineId("forge")!)).toBe(0);
  });

  it("merge two equal spawners into one a level up, adding up their stock", () => {
    const w = world();
    w.era = 1;
    const a = w.spawners[0]!;
    a.stock = 1;
    w.addSpawner(pile, mid + 2, mid, 2, 0);
    const to = at(2, 0);
    expect(dropKind(w, { x: a.x, y: a.y }, to)).toBe("merge");
    expect(drag(w, { x: a.x, y: a.y }, to)).toMatchObject({ kind: "leveled", to, type: "spawner", index: 0, level: 1, spilled: [] });
    expect(w.spawners).toHaveLength(1);
    expect(w.spawners[0]).toMatchObject({ x: mid + 2, y: mid, level: 1, stock: 3 });
    // Its next level opens with an era not built: it swaps instead, saying when.
    w.addSpawner(pile, mid - 3, mid, 0, 0);
    expect(dropKind(w, at(-3, 0), to)).toBe("swap");
    w.spawners[1]!.level = 1;
    expect(drag(w, at(-3, 0), to)).toMatchObject({ kind: "swap", later: 2 });
  });

  it("light the equal structures one may go a level up with now", () => {
    const w = world();
    w.addSpawner(pile, mid + 2, mid, 0, 0);
    w.addSpawner(pile, mid - 2, mid, 0, 0);
    const first = w.structure(w.spawners[0]!.x, w.spawners[0]!.y)!;
    // Level 1 isn't open in its own era.
    expect(levelPartners(w, first)).toEqual([]);
    w.era = 1;
    expect(levelPartners(w, first).map((s) => s.x)).toEqual([mid + 2, mid - 2]);
    w.spawners[2]!.level = 1;
    expect(levelPartners(w, first).map((s) => s.x)).toEqual([mid + 2]);
  });

  it("merge only machines made for the same item", () => {
    const w = world();
    w.era = 1;
    const camp = cat.machineId("camp")!;
    const a = w.addMachine(camp, mid + 1, mid);
    const b = w.addMachine(camp, mid + 2, mid);
    w.machines[a]!.energy = 2;
    w.machines[b]!.energy = 3;
    expect(drag(w, at(1, 0), at(2, 0))).toMatchObject({ kind: "leveled", level: 1 });
    expect(w.machines).toEqual([expect.objectContaining({ x: mid + 2, level: 1, energy: 5 })]);
    const bench = cat.machineId("bench")!;
    const c = w.addMachine(bench, mid + 3, mid);
    const d = w.addMachine(bench, mid - 3, mid);
    w.setMerge(c, id("rock:0"), id("rock:0"));
    w.setMerge(d, id("rock:1"), id("rock:1"));
    expect(dropKind(w, at(3, 0), at(-3, 0))).toBe("swap");
    w.setMerge(d, id("rock:0"), id("rock:0"));
    expect(dropKind(w, at(3, 0), at(-3, 0))).toBe("merge");
  });

  it("make a structure work faster and better", () => {
    const w = world();
    const s = w.spawners[0]!;
    const base = w.refill(s);
    s.level = 1;
    expect(w.refill(s)).toBe(Math.round(base / LEVEL_SPEED));
    s.level = 3;
    expect(w.refill(s)).toBe(Math.round(base / LEVEL_SPEED ** 2));
    expect([0, 1, 2, 3, 4, 5, 6].map(speedSteps)).toEqual([0, 1, 1, 2, 2, 3, 3]);
    expect([0, 1, 2, 3, 4, 5, 6].map(betterSteps)).toEqual([0, 0, 1, 1, 2, 2, 3]);
    const camp = w.machines[w.addMachine(cat.machineId("camp")!, mid + 2, mid)]!;
    const cap = w.storeCap(camp);
    camp.level = 2;
    expect(w.storeCap(camp)).toBe(2 * cap);
    expect(w.fuelEnergy(id("rock:1"), camp)).toBe(Math.round(w.fuelEnergy(id("rock:1")) * LEVEL_SPEED));
  });

  it("let a spawner drop items a level higher now and then", () => {
    const w = world();
    const s = w.spawners[0]!;
    s.level = 6;
    let up = 0;
    for (let i = 0; i < 400; i++) {
      s.stock = 1;
      const e = tap(w, { x: s.x, y: s.y });
      if (e.kind !== "spawn") throw new Error(e.kind);
      if (cat.level[e.item] === 1) up++;
      w.setItem(e.to.x, e.to.y, -1);
    }
    // 3 better steps: 45 % of 400.
    expect(up).toBeGreaterThan(130);
    expect(up).toBeLessThan(230);
  });

  it("keep a structure's level through a save, and stop growing a levelled one into another", () => {
    const w = world();
    w.spawners[0]!.level = 2;
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect(back.spawners[0]!.level).toBe(2);
    w.setItem(mid, mid, id("plan:mine"));
    const on = { x: w.spawners[0]!.x, y: w.spawners[0]!.y };
    expect(dropKind(w, at(0, 0), on)).toBe("none");
    expect(drag(w, at(0, 0), on)).toMatchObject({ kind: "refused", reason: { why: "levelled" } });
  });
});

describe("taking apart", () => {
  const pile = cat.spawnerId("pile")!;

  it("splits a levelled structure into two a level down, sharing the stock", () => {
    const w = world();
    const s = w.spawners[0]!;
    s.level = 2;
    s.stock = 3;
    const on = { x: s.x, y: s.y };
    const e = takeApart(w, on);
    if (e.kind !== "parted") throw new Error(e.kind);
    expect(e.copy).not.toBeNull();
    expect(w.spawners.map((x) => [x.kind, x.level, x.stock])).toEqual([
      [pile, 1, 2],
      [pile, 1, 1],
    ]);
    expect(w.spawnerAt(e.copy!.x, e.copy!.y)).toBe(1);
  });

  it("shares a levelled container's contents with its copy, spilling nothing", () => {
    const w = world();
    const box = addBox(w, cat.containerId("box")!, at(2, 0));
    const c = w.containers[box]!;
    c.level = 2;
    c.held = [{ item: id("rock:0"), count: 7 }]; // a level-1 box holds 4
    const e = takeApart(w, at(2, 0));
    if (e.kind !== "parted") throw new Error(e.kind);
    expect(e.spilled).toEqual([]);
    expect(w.containers.map((x) => [x.level, x.held[0]?.item, x.held[0]?.count])).toEqual([
      [1, id("rock:0"), 4],
      [1, id("rock:0"), 3],
    ]);
  });

  it("gives a machine made for an item back unset, with that item", () => {
    const w = world();
    w.era = 1;
    w.ground[mid * MAP + mid + 2] = 2;
    const m = w.addMachine(cat.machineId("forge")!, mid + 2, mid);
    w.setMerge(m, id("rock:2"), id("rock:2"));
    w.machines[m]!.buffer = [1];
    const e = takeApart(w, at(2, 0));
    if (e.kind !== "parted") throw new Error(e.kind);
    expect(e.items.map((p) => p.item)).toEqual([id("rock:3")]);
    expect(e.spilled.map((p) => p.item)).toEqual([id("rock:2")]);
    expect(w.machines[m]).toMatchObject({ output: -1, inputs: [] });
    expect(w.itemAt(e.items[0]!.to.x, e.items[0]!.to.y)).toBe(id("rock:3"));
  });

  it("gives one grown out of another back as that one and the item", () => {
    const w = world();
    const on = { x: w.spawners[0]!.x, y: w.spawners[0]!.y };
    w.setItem(mid, mid, id("plan:mine"));
    drag(w, at(0, 0), on);
    const e = takeApart(w, on);
    if (e.kind !== "parted") throw new Error(e.kind);
    expect(e).toMatchObject({ key: "mine", copy: null });
    expect(w.spawners[0]!.kind).toBe(pile);
    expect(e.items.map((p) => p.item)).toEqual([id("plan:mine")]);
  });

  it("gives one made of two items back as those, and what it held", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "wood:3"]]);
    drag(w, at(0, 0), at(1, 0));
    w.containers[0]!.held = [{ item: id("rock:0"), count: 2 }];
    const e = takeApart(w, at(1, 0));
    if (e.kind !== "parted") throw new Error(e.kind);
    expect(w.containers).toHaveLength(0);
    // The first ingredient as the content lists it stays on the tile.
    expect(w.itemAt(mid + 1, mid)).toBe(id("wood:3"));
    expect(e.items.map((p) => p.item)).toEqual([id("wood:3"), id("tool:1")]);
    expect(e.spilled.map((p) => p.item)).toEqual([id("rock:0"), id("rock:0")]);
  });

  it("never turns a given spawner into the items it is made of", () => {
    const heap = cat.spawnerId("heap")!;
    const w = world();
    const h = w.spawners[w.addSpawner(heap, mid + 2, mid, 1, 0)]!;
    expect(partsOf(w, w.structure(mid + 2, mid)!)).toEqual({ kind: "build", a: id("rock:6"), b: id("rock:6") });
    h.given = true;
    expect(partsOf(w, w.structure(mid + 2, mid)!)).toBeNull();
    // Merged with a made one, the result counts as given too.
    w.era = 1;
    w.addSpawner(heap, mid + 3, mid, 1, 0);
    drag(w, at(3, 0), at(2, 0));
    expect(w.spawners.find((x) => x.kind === heap)).toMatchObject({ level: 1, given: true });
    expect(World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!).spawners.find((x) => x.kind === heap)!.given).toBe(true);
  });

  it("leaves bought and given structures to selling, and refuses a locked one", () => {
    const w = world();
    const s = w.structure(w.spawners[0]!.x, w.spawners[0]!.y)!;
    expect(partsOf(w, s)).toBeNull();
    expect(takeApart(w, s).kind).toBe("none");
    s.thing.level = 1;
    s.thing.locked = true;
    expect(takeApart(w, s)).toMatchObject({ kind: "refused", reason: { why: "locked", apart: true } });
  });
});

describe("drag", () => {
  it("moves an item onto a free tile", () => {
    const w = withItems([[0, 0, "rock:0"]]);
    expect(drag(w, at(0, 0), at(1, 0)).kind).toBe("move");
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:0"));
    expect(w.itemAt(mid, mid)).toBe(-1);
  });

  it("merges same items one level up and frees the source", () => {
    const w = withItems([[0, 0, "rock:2"], [1, 0, "rock:2"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", item: id("rock:3"), recipe: false });
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:3"));
    expect(w.itemAt(mid, mid)).toBe(-1);
  });

  it("merges different items by recipe", () => {
    const w = withItems([[0, 0, "wood:1"], [1, 0, "rock:1"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", item: id("tool:0"), recipe: true });
  });

  it("swaps items that don't merge, including two level-6 items that make nothing", () => {
    const w = withItems([[0, 0, "rock:0"], [1, 0, "wood:0"], [2, 0, "wood:6"], [3, 0, "wood:6"]]);
    expect(drag(w, at(0, 0), at(1, 0)).kind).toBe("swap");
    expect(w.itemAt(mid, mid)).toBe(id("wood:0"));
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:0"));
    expect(drag(w, at(2, 0), at(3, 0)).kind).toBe("swap");
  });

  it("moves spawners onto free tiles", () => {
    const w = world();
    expect(drag(w, at(-1, -1), at(2, 2)).kind).toBe("move");
    expect(w.spawners[0]).toMatchObject({ x: mid + 2, y: mid + 2 });
    expect(w.spawnerAt(mid - 1, mid - 1)).toBe(-1);
  });

  it("swaps a spawner with the item it is dropped on", () => {
    const w = withItems([[1, 1, "rock:0"]]);
    expect(drag(w, at(-1, -1), at(1, 1))).toEqual({ kind: "swap", from: at(-1, -1), to: at(1, 1), items: [{ from: at(1, 1), to: at(-1, -1) }] });
    expect(w.spawnerAt(mid + 1, mid + 1)).toBe(0);
    expect(w.itemAt(mid - 1, mid - 1)).toBe(id("rock:0"));
  });

  it("swaps a spawner with another one it is dropped on, unless that one is locked", () => {
    const w = world();
    addQuarry(w, 1, 1);
    setLocked(w, at(1, 1), true);
    expect(drag(w, at(-1, -1), at(1, 1)).kind).toBe("none");
    setLocked(w, at(1, 1), false);
    expect(drag(w, at(-1, -1), at(1, 1))).toEqual({ kind: "swap", from: at(-1, -1), to: at(1, 1), items: [{ from: at(1, 1), to: at(-1, -1) }] });
    expect(w.spawners[0]).toMatchObject({ x: mid + 1, y: mid + 1 });
    expect(w.spawners[1]).toMatchObject({ x: mid - 1, y: mid - 1, kind: quarry });
    expect(w.spawnerAt(mid + 1, mid + 1)).toBe(0);
    expect(w.spawnerAt(mid - 1, mid - 1)).toBe(1);
  });

  it("does nothing off owned land or onto a spawner", () => {
    const w = withItems([[0, 0, "rock:0"]]);
    expect(drag(w, at(0, 0), at(10, 0)).kind).toBe("none");
    expect(drag(w, at(0, 0), at(-1, -1)).kind).toBe("none");
    expect(w.itemAt(mid, mid)).toBe(id("rock:0"));
  });

  it("opens the next era when the goal item is merged, once", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "tool:1"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", newEra: true });
    expect(w.era).toBe(1);
  });

  it("turns the goal into the new era's first spawner and gives each start spawner a tile of the ring the era opens", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "tool:1"]]);
    const e = drag(w, at(0, 0), at(1, 0));
    // The goal tile, then the tile on the inner edge of ring 2 nearest it: none of it touches owned plots yet.
    expect(e).toMatchObject({ kind: "merge", spawners: [at(1, 0), at(6, 0)] });
    expect(w.itemAt(mid + 1, mid)).toBe(-1);
    expect(cat.spawners[w.spawners[w.spawnerAt(mid + 1, mid)]!.kind]!.key).toBe("hearth");
    const pit = w.spawners[w.spawnerAt(mid + 6, mid)]!;
    expect(cat.spawners[pit.kind]!.key).toBe("pit");
    expect(pit).toMatchObject({ given: true, untapped: true });
    // The tile is the player's, but not its plot nor the tiles beside it.
    expect(plotRing(Math.floor((mid + 6) / 2), Math.floor(mid / 2))).toBe(2);
    expect(w.owned(mid + 6, mid)).toBe(true);
    expect(w.owned(mid + 7, mid)).toBe(false);
    expect(w.owned(mid + 5, mid)).toBe(false);
  });

  it("puts start spawners on tiles touching owned plots first, apart from each other", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const two3 = compile([one, { ...two, start: ["pit", "pit", "pit"] }]);
    const w = World.fromSave(two3, newState(1));
    // A plot of ring 1 to the left, far from the goal on the right.
    w.plots[(mid / 2) * PLOTS + mid / 2 - 3] = 1;
    w.setItem(mid, mid, two3.itemId("tool:1")!);
    w.setItem(mid + 1, mid, two3.itemId("tool:1")!);
    const e = drag(w, at(0, 0), at(1, 0));
    if (e.kind !== "merge") throw new Error();
    const tiles = e.spawners.slice(1);
    expect(tiles).toHaveLength(3);
    // The plot covers tiles mid − 6 and mid − 5, rows mid and mid + 1; ring 2's inner edge is column mid − 7.
    expect(tiles[0]!.x).toBe(mid - 7);
    expect([mid, mid + 1]).toContain(tiles[0]!.y);
    for (const t of tiles) expect(w.owned(t.x, t.y)).toBe(true);
    for (let i = 0; i < tiles.length; i++) for (let j = i + 1; j < tiles.length; j++) expect(Math.max(Math.abs(tiles[i]!.x - tiles[j]!.x), Math.abs(tiles[i]!.y - tiles[j]!.y))).toBeGreaterThan(1);
  });

  it("asks for the land next to a lone start spawner, and stops its glow at its first item", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "tool:1"]]);
    drag(w, at(0, 0), at(1, 0));
    const t = at(6, 0);
    expect(tap(w, t)).toMatchObject({ kind: "refused", reason: { why: "alone" } });
    expect(w.spawners[w.spawnerAt(t.x, t.y)]!.untapped).toBe(true);
    // Its own plot can't be bought from it, only once the plot inside it is.
    const px = Math.floor(t.x / 2);
    const py = Math.floor(t.y / 2);
    expect(canBuyPlot(w, px, py)).toBe(false);
    expect(canBuyPlot(w, px - 1, py)).toBe(true);
    w.currencies[0] = 1000;
    buyPlot(w, px - 1, py);
    expect(canBuyPlot(w, px, py)).toBe(true);
    expect(tap(w, t)).toMatchObject({ kind: "spawn" });
    expect(w.spawners[w.spawnerAt(t.x, t.y)]!.untapped).toBe(false);
  });

  it("asks for the land next to anything lone that is tapped or taken apart", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "tool:1"]]);
    drag(w, at(0, 0), at(1, 0));
    const t = at(6, 0);
    // A container moved onto the lone tile, its spawner swapped out of the way.
    const box = addBox(w, cat.containerId("box")!, at(-3, 3));
    w.containers[box]!.held = [{ item: id("rock:0"), count: 1 }];
    w.removeSpawner(w.spawnerAt(t.x, t.y));
    w.moveContainer(box, t.x, t.y);
    expect(tap(w, t)).toMatchObject({ kind: "refused", reason: { why: "alone" } });
    expect(takeApart(w, t)).toMatchObject({ kind: "refused", reason: { why: "alone" } });
  });

  it("keeps tiles owned on their own and untapped spawners in a save", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "tool:1"]]);
    drag(w, at(0, 0), at(1, 0));
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect(back.owned(mid + 6, mid)).toBe(true);
    expect(back.owned(mid + 7, mid)).toBe(false);
    expect(back.spawners.map((s) => s.untapped)).toEqual(w.spawners.map((s) => s.untapped));
    expect(back.spawners.find((s) => s.x === mid + 6 && s.y === mid)).toMatchObject({ untapped: true });
  });

  it("makes the spawners of a kind glow until one of them is first tapped; a level-up glows on only if both did", () => {
    expect(world().spawners.every((s) => s.untapped)).toBe(true);
    const w = withItems([[0, 0, "rock:6"], [1, 1, "rock:6"], [0, 2, "rock:6"], [1, 3, "rock:6"], [3, 0, "rock:6"], [3, 1, "rock:6"]]);
    for (const [a, b] of [[at(0, 0), at(1, 1)], [at(0, 2), at(1, 3)]] as const) drag(w, a, b);
    const heap = (t: At) => w.spawners[w.spawnerAt(t.x, t.y)]!;
    expect([at(1, 1), at(1, 3)].map((t) => heap(t).untapped)).toEqual([true, true]);
    // Level 1 opens an era after the heap's.
    w.era = 1;
    expect(drag(w, at(1, 1), at(1, 3))).toMatchObject({ kind: "leveled" });
    expect(heap(at(1, 3))).toMatchObject({ level: 1, untapped: true });
    // One tap and the kind is known: none of it glows, not even one made later.
    expect(tap(w, at(1, 3))).toMatchObject({ kind: "spawn" });
    expect(heap(at(1, 3)).untapped).toBe(false);
    drag(w, at(3, 0), at(3, 1));
    expect(heap(at(3, 1)).untapped).toBe(false);
    // Other kinds still glow until tapped themselves.
    expect(w.spawners.filter((s) => s.kind !== heap(at(3, 1)).kind).every((s) => s.untapped)).toBe(true);
  });

  it("stops every spawner of a kind glowing at its first tap, and remembers the kind in a save", () => {
    const w = world();
    const first = w.spawners[0]!;
    const twin = w.spawners[w.addSpawner(first.kind, mid + 4, mid + 4, 4, 0)]!;
    twin.untapped = true;
    expect(tap(w, { x: first.x, y: first.y })).toMatchObject({ kind: "spawn" });
    expect([first.untapped, twin.untapped]).toEqual([false, false]);
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect(back.tapped[first.kind]).toBe(1);
    expect(back.spawners.filter((s) => s.kind === first.kind).every((s) => !s.untapped)).toBe(true);
  });
});

describe("dropKind", () => {
  it("previews every drag outcome without changing the world", () => {
    const w = withItems([[0, 0, "rock:2"], [1, 0, "rock:2"], [2, 0, "wood:0"], [3, 0, "wood:1"], [3, 1, "rock:1"]]);
    const before = [...Array(6)].map((_, i) => w.itemAt(mid + i - 1, mid));
    expect(dropKind(w, at(0, 0), at(1, 0))).toBe("merge");
    expect(dropKind(w, at(3, 0), at(3, 1))).toBe("merge"); // a recipe
    expect(dropKind(w, at(0, 0), at(2, 0))).toBe("swap");
    expect(dropKind(w, at(0, 0), at(0, 1))).toBe("move");
    expect(dropKind(w, at(0, 0), at(0, 0))).toBe("none");
    expect(dropKind(w, at(0, 0), at(-1, -1))).toBe("none"); // a spawner
    expect(dropKind(w, at(0, 0), at(10, 0))).toBe("none"); // not owned
    expect(dropKind(w, at(-1, -1), at(0, 1))).toBe("move"); // spawner onto free land
    expect(dropKind(w, at(-1, -1), at(0, 0))).toBe("swap"); // spawner onto an item
    expect(dropKind(w, at(0, 2), at(0, 1))).toBe("none"); // nothing to drag
    expect([...Array(6)].map((_, i) => w.itemAt(mid + i - 1, mid))).toEqual(before);
    expect(w.spawners[0]).toMatchObject({ x: mid - 1, y: mid - 1 });
  });

  it("agrees with what drag then does", () => {
    const w = withItems([[0, 0, "rock:2"], [1, 0, "rock:2"], [2, 0, "wood:0"], [3, 0, "rock:0"]]);
    for (const [from, to] of [[at(0, 0), at(1, 0)], [at(1, 0), at(2, 0)], [at(2, 0), at(2, 2)], [at(3, 0), at(-1, -1)]] as const) {
      const kind = dropKind(w, from, to);
      expect(drag(w, from, to).kind).toBe(kind);
    }
  });
});

describe("costs", () => {
  it("are paid in currencies and items alike, and say what is short, items first", () => {
    const w = world();
    const rock = id("rock:1");
    const cost = costIn(w, 0, 5, [{ item: rock, count: 1 }]);
    expect(cost.money[0]).toBe(5);
    expect(shortOf(w, cost)).toEqual({ item: { item: rock, count: 1 } });
    w.setItem(mid + 1, mid + 1, rock);
    expect(shortOf(w, cost)).toEqual({ era: 0 });
    w.currencies[0] = 5;
    expect(shortOf(w, cost)).toBeNull();
    expect(canPay(w, cost)).toBe(true);
  });

  it("describe what buying a machine or land would take", () => {
    const w = world();
    const digger = cat.machineId("digger")!;
    expect(machineCost(w, digger).money[cat.machines[digger]!.era]).toBe(machinePrice(w, digger));
    expect(plotCost(w, PLOTS / 2 + 2, PLOTS / 2).money[0]).toBe(plotPrice(w, PLOTS / 2 + 2, PLOTS / 2));
  });
});

describe("buyNear", () => {
  it("places a bought machine on the free land nearest a point, or says why it can't", () => {
    const w = world();
    const digger = cat.machineId("digger")!;
    w.discover(id("rock:1"));
    expect(buyNear(w, digger, { x: mid, y: mid })).toMatchObject({ kind: "refused", reason: { why: "short", short: { era: 0 } } });
    w.currencies[0] = 1000;
    const e = buyNear(w, digger, { x: mid + 0.5, y: mid + 0.5 });
    expect(e).toMatchObject({ kind: "built", at: { x: mid, y: mid } });
    // No free tile left.
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) if (w.free(x, y)) w.setItem(x, y, 0);
    expect(buyNear(w, digger, { x: mid, y: mid })).toMatchObject({ kind: "refused", reason: { why: "noRoom" } });
  });
});

describe("structures", () => {
  it("are found, moved and removed the same way whatever their type", () => {
    const w = world();
    const spawner = w.structure(w.spawners[0]!.x, w.spawners[0]!.y)!;
    expect(spawner.type).toBe("spawner");
    const press = cat.machineId("press")!;
    w.addMachine(press, mid + 1, mid + 1);
    const m = w.structure(mid + 1, mid + 1)!;
    expect([m.type, m.x, m.y, m.key]).toEqual(["machine", mid + 1, mid + 1, "press"]);
    expect(w.structureAt(mid + 1, mid + 1)).toBe(m.thing);
    // Its own tile fits it, ignoring itself.
    expect(w.fits(mid + 1, mid + 1)).toBe(false);
    expect(w.fits(mid + 1, mid + 1, m)).toBe(true);
    expect(w.fits(mid + 2, mid + 1)).toBe(true);
    w.moveStructure(m, mid + 2, mid + 1);
    expect(w.structure(mid + 2, mid + 1)!.thing).toBe(m.thing);
    expect(w.free(mid + 1, mid + 1)).toBe(true);
    w.removeStructure(w.structure(mid + 2, mid + 1)!);
    expect(w.machines).toHaveLength(0);
    expect(w.structure(mid + 2, mid + 1)).toBeNull();
  });
});

describe("reach", () => {
  const sorted = (l: readonly { x: number; y: number }[]) => l.map((t) => `${t.x - mid},${t.y - mid}`).sort();

  it("is the tiles straight next to a machine", () => {
    const w = world();
    w.currencies[0] = 100;
    w.discover(id("tool:1"));
    expect(build(w, cat.machineId("press")!, at(2, 2)).kind).toBe("built");
    expect(sorted(reach(w, at(2, 2)))).toEqual(["1,2", "2,1", "2,3", "3,2"]);
  });

  it("can be worked out for a tile not built on yet, staying on the map", () => {
    expect(sorted(edgeTiles(at(2, 2)))).toEqual(["1,2", "2,1", "2,3", "3,2"]);
    expect(edgeTiles({ x: 0, y: 0 })).toEqual([{ x: 0, y: 1 }, { x: 1, y: 0 }]);
  });

  it("is a spawner's four straight neighbours, and nothing for an item or a free tile", () => {
    const w = world();
    const pile = w.spawners.findIndex((s) => s.kind === cat.spawnerId("pile"));
    const s = w.spawners[pile]!;
    expect(sorted(reach(w, { x: s.x, y: s.y }))).toEqual(sorted([{ x: s.x, y: s.y + 1 }, { x: s.x + 1, y: s.y }, { x: s.x - 1, y: s.y }, { x: s.x, y: s.y - 1 }]));
    w.setItem(mid + 3, mid + 3, id("rock:1"));
    expect(reach(w, at(3, 3))).toEqual([]);
    expect(reach(w, at(3, 2))).toEqual([]);
  });
});

describe("knownPartners", () => {
  const partners = (w: World, k: string) => [...knownPartners(w, id(k))].flatMap((v, i) => (v ? [cat.key[i]] : []));

  it("knows an item merges with itself, but not at the top level", () => {
    const w = world();
    expect(partners(w, "rock:1")).toEqual(["rock:1"]);
    expect(partners(w, "rock:6")).toEqual([]);
  });

  it("adds the other half of a recipe only once it is made or hinted", () => {
    const w = world();
    expect(partners(w, "wood:1")).toEqual(["wood:1"]);
    w.hints.add("rock:1+wood:1");
    expect(partners(w, "wood:1")).toEqual(["rock:1", "wood:1"]);
    expect(partners(w, "rock:3")).toEqual(["rock:3"]); // rock:3 + tool:0, the quarry, still unknown
    w.built.add("spawner:quarry"); // a structure merge made: a known merge too
    expect(partners(w, "tool:0")).toEqual(["rock:3", "tool:0"]);
  });
});

describe("spawners", () => {
  it("drop items beside them until their stock runs out, the tile below first", () => {
    const w = world();
    const events = Array.from({ length: 5 }, () => tap(w, at(-1, -1)));
    expect(events.slice(0, 4).every((e) => e.kind === "spawn")).toBe(true);
    expect(events[4]).toMatchObject({ kind: "refused", reason: { why: "empty", refills: true } });
    // The four tiles straight beside it first: below, right, left, up.
    const spots = events.slice(0, 4).map((e) => (e.kind === "spawn" ? [e.to.x - mid, e.to.y - mid] : null));
    expect(spots).toEqual([[-1, 0], [0, -1], [-2, -1], [-1, -2]]);
  });

  it("drop only onto the 8 tiles touching them, corners after the straight ones", () => {
    const w = world();
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) w.setItem(mid - 1 + dx, mid - 1 + dy, id("wood:3"));
    const corners: [number, number][] = [];
    for (let i = 0; i < 4; i++) {
      const e = tap(w, at(-1, -1));
      if (e.kind === "spawn") corners.push([e.to.x - mid, e.to.y - mid]);
    }
    expect(corners).toEqual([[-2, 0], [0, 0], [-2, -2], [0, -2]]);
    // All 8 taken: nothing comes out, though there is free land further away.
    w.spawners[0]!.stock = 1;
    expect(tap(w, at(-1, -1))).toMatchObject({ kind: "refused", reason: { why: "full" } });
    expect(nearestFree(w, at(-1, -1))).not.toBeNull();
  });

  it("pick items by weight, reproducibly from the seed", () => {
    const pick = (seed: number) => {
      const w = world(seed);
      const out: string[] = [];
      for (let i = 0; i < 200; i++) {
        w.spawners[0]!.stock = 1;
        const e = tap(w, at(-1, -1));
        if (e.kind === "spawn") {
          out.push(cat.key[e.item]!);
          w.setItem(e.to.x, e.to.y, -1);
        }
      }
      return out;
    };
    const a = pick(9);
    expect(pick(9)).toEqual(a);
    const rocks = a.filter((k) => k === "rock:0").length;
    expect(rocks).toBeGreaterThan(130);
    expect(rocks).toBeLessThan(170);
  });

  it("refill one item per refill time while the game runs", () => {
    const w = world();
    tap(w, at(-1, -1));
    tap(w, at(-1, -1));
    expect(w.spawners[0]!.stock).toBe(2);
    for (let i = 0; i < 2 * TICKS_PER_SECOND; i++) step(w);
    expect(w.spawners[0]!.stock).toBe(3);
    for (let i = 0; i < 10 * TICKS_PER_SECOND; i++) step(w);
    expect(w.spawners[0]!.stock).toBe(4);
  });

  it("report a full map", () => {
    const w = world();
    for (let y = mid - 4; y < mid + 4; y++) for (let x = mid - 4; x < mid + 4; x++) if (w.free(x, y)) w.setItem(x, y, id("rock:0"));
    expect(tap(w, at(-1, -1))).toMatchObject({ kind: "refused", reason: { why: "full" } });
    expect(nearestFree(w, at(0, 0))).toBeNull();
  });
});

describe("freeSpot", () => {
  it("finds the free tile nearest a point", () => {
    const w = world();
    // The start spawner sits at (mid - 1, mid - 1); a spot by it goes next door.
    expect(freeSpot(w, { x: mid - 0.5, y: mid - 0.5 })).toEqual({ x: mid - 1, y: mid - 2 });
  });

  it("stays on owned land, however far the point is", () => {
    const w = world();
    expect(freeSpot(w, { x: 0, y: 0 })).toEqual({ x: mid - 4, y: mid - 4 });
  });

  it("is null when no tile is free", () => {
    const w = world();
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) if (w.free(x, y)) w.setItem(x, y, 0);
    expect(freeSpot(w, { x: mid, y: mid })).toBeNull();
  });
});

describe("selling and land", () => {
  it("sells items for their era's currency", () => {
    const w = withItems([[0, 0, "rock:3"], [1, 0, "clay:1"], [2, 0, "rock:0"]]);
    expect(sell(w, at(0, 0))).toMatchObject({ kind: "sold", amount: 9 });
    sell(w, at(1, 0));
    expect(w.currencies).toEqual([9, 10]);
    // Level-0 items clear the tile but pay nothing.
    expect(sell(w, at(2, 0))).toMatchObject({ kind: "sold", amount: 0 });
    expect(w.itemAt(mid + 2, mid)).toBe(-1);
    expect(w.itemAt(mid, mid)).toBe(-1);
  });

  it("buys plots next to owned land, each dearer than the last in its ring", () => {
    const w = world();
    const c = PLOTS / 2;
    w.currencies[0] = 1000;
    // The start land is plots c − 2 to c + 1; ring 1 lies around it.
    expect(plotRing(c + 1, c)).toBe(0);
    expect(plotRing(c + 2, c)).toBe(1);
    expect(plotRing(c - 3, c - 4)).toBe(2);
    expect(canBuyPlot(w, c + 2, c)).toBe(true);
    expect(canBuyPlot(w, c + 3, c)).toBe(false);
    expect(canBuyPlot(w, c, c)).toBe(false);
    const first = plotPrice(w, c + 2, c);
    expect(first).toBe(PLOT_BASE);
    expect(buyPlot(w, c + 2, c)).toEqual({ kind: "plot", px: c + 2, py: c, era: 0, cost: first });
    expect(plotPrice(w, c + 2, c + 1)).toBe(Math.round(PLOT_BASE * PLOT_GROWTH));
    expect(w.owned(mid + 4, mid)).toBe(true);
    expect(w.owned(mid + 5, mid)).toBe(true);
    expect(w.owned(mid + 6, mid)).toBe(false);
    w.currencies[0] = 0;
    expect(buyPlot(w, c + 2, c + 1)).toMatchObject({ kind: "refused", reason: { why: "short", short: { era: 0 } } });
  });

  it("opens a ring with each era, bought in that era's currency, at its own prices", () => {
    const w = world();
    const c = PLOTS / 2;
    w.currencies[0] = 1000;
    w.currencies[1] = 1000;
    buyPlot(w, c + 2, c);
    // Ring 2 waits for era two, whatever money there is.
    expect(plotOpen(w, c + 3, c)).toBe(false);
    expect(canBuyPlot(w, c + 3, c)).toBe(false);
    w.era = 1;
    expect(plotEra(c + 3, c)).toBe(1);
    expect(plotPrice(w, c + 3, c)).toBe(cat.eras[1]!.baseValue * PLOT_BASE);
    expect(buyPlot(w, c + 3, c)).toEqual({ kind: "plot", px: c + 3, py: c, era: 1, cost: 60 });
    expect(w.currencies).toEqual([1000 - PLOT_BASE, 940]);
    // Ring 1 land left over still costs the first era's currency, at ring 1's prices.
    expect(plotCost(w, c - 3, c).money).toEqual([Math.round(PLOT_BASE * PLOT_GROWTH), 0]);
    // No items, ever.
    expect(plotCost(w, c - 3, c).items).toEqual([]);
  });
});

describe("declutter", () => {
  /** Loose items, from level 0 up; rock (fuel) and tool:2 (era goal) are materials. */
  function cluttered(): World {
    return withItems([
      [0, 0, "rock:0"],
      [1, 0, "wood:0"],
      [2, 0, "wood:1"],
      [3, 0, "wood:2"],
      [4, 0, "tool:0"],
      [5, 0, "clay:1"],
      [6, 0, "clay:2"],
      [7, 0, "tool:6"],
    ]);
  }

  it("sells every loose item up to a level for each era's currency, keeping materials", () => {
    const w = cluttered();
    const plan = declutterPlan(w, 1, true);
    // tool:0 makes the quarry: a material, kept.
    expect(plan.tiles).toEqual([at(1, 0), at(2, 0), at(5, 0)]);
    expect(plan.kept).toBe(2);
    const money = [cat.price[id("wood:1")]!, cat.price[id("clay:1")]!];
    expect(plan.money).toEqual(money);
    expect(declutter(w, 1, true)).toMatchObject({ kind: "cleared", tiles: plan.tiles, money });
    expect(w.currencies).toEqual(money);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((dx) => w.itemAt(mid + dx, mid) >= 0)).toEqual([true, false, false, true, true, false, true, true]);
  });

  it("sells materials too when told not to keep them", () => {
    const w = cluttered();
    expect(declutterPlan(w, 2, false)).toMatchObject({ kept: 0 });
    declutter(w, 2, false);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((dx) => w.itemAt(mid + dx, mid) >= 0)).toEqual([false, false, false, false, false, false, false, true]);
  });

  it("never sells top items, and leaves containers alone", () => {
    const w = cluttered();
    w.currencies[0] = 100;
    addBox(w, 0, at(-2, 0));
    w.containers[0]!.held = [{ item: id("wood:0"), count: 2 }];
    declutter(w, 99, false);
    expect(w.itemAt(mid + 7, mid)).toBe(id("tool:6"));
    expect(boxCount(w.containers[0]!)).toBe(2);
    expect(DECLUTTER_MAX).toBe(5);
  });

  it("does nothing when there is nothing to sell", () => {
    const w = withItems([[0, 0, "rock:0"]]);
    expect(declutter(w, 3, true).kind).toBe("none");
    expect(w.itemAt(mid, mid)).toBe(id("rock:0"));
  });

  it("sells every loose copy of one item, materials included", () => {
    const w = withItems([[0, 0, "rock:2"], [3, 1, "rock:2"], [1, 0, "rock:1"]]);
    expect(looseCount(w, id("rock:2"))).toBe(2);
    expect(sellAllLike(w, id("rock:2"))).toMatchObject({ kind: "cleared", items: [id("rock:2"), id("rock:2")] });
    expect(w.currencies[0]).toBe(2 * cat.price[id("rock:2")]!);
    expect(looseCount(w, id("rock:2"))).toBe(0);
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:1"));
  });
});

describe("saving", () => {
  it("round-trips a world exactly", () => {
    const w = withItems([[0, 0, "rock:3"], [2, 1, "tool:0"]]);
    tap(w, at(-1, -1));
    for (let i = 0; i < 7; i++) step(w);
    w.currencies[1] = 5;
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.toSave()).toEqual(w.toSave());
  });

  it("drops unknown items and spawners, and overlaps, from a stale save", () => {
    const w = world();
    const s = w.toSave();
    s.items.push([mid * MAP + mid, "gone:1"], [(mid - 1) * MAP + (mid - 1), "rock:0"], [0, "rock:0"]);
    s.spawners.push({ kind: "gone", x: mid, y: mid, stock: 1, timer: 0 });
    const loaded = World.fromSave(cat, s);
    expect(loaded.itemAt(mid, mid)).toBe(-1);
    expect(loaded.spawnerAt(mid - 1, mid - 1)).toBe(0);
    expect(loaded.itemAt(0, 0)).toBe(-1);
    expect(loaded.spawners).toHaveLength(1);
  });
});

describe("journal", () => {
  it("records discovered items and recipes, once, and saves them", () => {
    const w = withItems([[0, 0, "wood:1"], [1, 0, "rock:1"], [2, 0, "rock:0"], [3, 0, "rock:0"]]);
    expect(w.discovered[id("rock:1")]).toBe(1);
    expect(w.discovered[id("tool:0")]).toBe(0);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", found: true, newItem: true });
    expect(w.discovered[id("tool:0")]).toBe(1);
    expect([...w.recipes]).toEqual(["rock:1+wood:1"]);
    const e = drag(w, at(2, 0), at(3, 0));
    expect(e).toMatchObject({ kind: "merge", found: false, newItem: false }); // rock:1 was already known
    const saved = w.toSave();
    expect(saved.recipes).toEqual(["rock:1+wood:1"]);
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(saved)));
    expect(again.discovered[id("tool:0")]).toBe(1);
    expect(again.recipes.has("rock:1+wood:1")).toBe(true);
  });

  it("lists recipes and chains in the catalog", () => {
    expect(cat.recipes.map((r) => r.key)).toEqual(["rock:1+wood:1", "tool:6+tool:6", "rock:5+wood:6"]);
    expect(cat.chains.map((c) => cat.key[c.first])).toEqual(["rock:0", "wood:0", "tool:0", "clay:0"]);
  });
});

describe("machines", () => {
  const digger = cat.machineId("digger")!;
  const press = cat.machineId("press")!;
  const ticks = (s: number) => s * TICKS_PER_SECOND;
  /** Runs n ticks, collecting the events. */
  const run = (w: World, n: number) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };
  /** A world with money and the given items discovered. */
  function rich(...found: string[]): World {
    const w = world();
    w.currencies[0] = 1000;
    for (const k of found) w.discover(id(k));
    return w;
  }

  it("unlock one level above their output, or by their own item, and only in their era", () => {
    const w = world();
    expect(machineUnlocked(w, digger)).toBe(false);
    w.discover(id("rock:1"));
    expect(machineUnlocked(w, digger)).toBe(true);
    expect(cat.machines[press]!.unlock).toBe(id("tool:1"));
    const late = cat.machineId("late")!;
    w.discover(id("rock:0"));
    expect(machineUnlocked(w, late)).toBe(false);
    w.era = 1;
    expect(machineUnlocked(w, late)).toBe(true);
  });

  it("are bought for a fixed price onto free owned land", () => {
    const w = rich("rock:1");
    expect(build(w, digger, at(-4, 2))).toMatchObject({ kind: "built", cost: 5 });
    expect(w.currencies[0]).toBe(995);
    expect(machinePrice(w, digger)).toBe(5);
    expect(build(w, digger, at(-4, 2)).kind).toBe("none"); // taken
    expect(build(w, digger, at(-5, 2)).kind).toBe("none"); // not owned
    w.currencies[0] = 1;
    expect(build(w, digger, at(0, 2))).toMatchObject({ kind: "refused", reason: { why: "short", short: { era: 0 } } }); // too dear
  });

  it("need a free tile", () => {
    const w = rich("tool:1");
    w.setItem(mid + 1, mid + 1, id("rock:0"));
    expect(canBuild(w, press, at(1, 1))).toBe(false);
    expect(canBuild(w, press, at(-1, -1))).toBe(false); // the start spawner
    expect(canBuild(w, press, at(2, 2))).toBe(true);
    build(w, press, at(2, 2));
    expect(w.machineAt(mid + 2, mid + 2)).toBe(0);
  });

  it("produce on their own and drop the output below first", () => {
    const w = rich("rock:1");
    build(w, digger, at(0, 0));
    expect(run(w, ticks(1) - 1)).toEqual([]);
    const [e] = run(w, 1);
    expect(e).toMatchObject({ kind: "made", item: id("rock:0"), to: at(0, 1) });
    expect(w.itemAt(mid, mid + 1)).toBe(id("rock:0"));
    run(w, ticks(1));
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:0")); // then to the right
  });

  it("report what they are doing", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    expect(machineStatus(w, 0)).toBe("waiting");
    w.machines[0]!.buffer = [2, 1];
    run(w, 1);
    expect(machineStatus(w, 0)).toBe("working");
    w.machines[0]!.progress = cat.machines[press]!.workTicks;
    expect(machineStatus(w, 0)).toBe("blocked");
    const bench = cat.machineId("bench")!;
    w.discover(id("rock:1"));
    build(w, bench, at(-3, -3));
    expect(machineStatus(w, 1)).toBe("unset");
  });

  it("stop when no tile around them is free, and go on once one is", () => {
    const w = rich("rock:1");
    // A corner of the land: two straight neighbours are owned; the diagonal one never counts.
    const corner = { x: mid - 4, y: mid - 4 };
    build(w, digger, corner);
    expect(run(w, ticks(2)).map((e) => "to" in e && e.to)).toEqual([
      { x: mid - 4, y: mid - 3 },
      { x: mid - 3, y: mid - 4 },
    ]);
    expect(run(w, ticks(2))).toEqual([]);
    expect(w.itemAt(mid - 3, mid - 3)).toBe(-1);
    expect(w.machines[0]!.progress).toBe(cat.machines[digger]!.workTicks);
    w.setItem(mid - 4, mid - 3, -1);
    expect(run(w, 1)).toMatchObject([{ kind: "made", to: { x: mid - 4, y: mid - 3 } }]);
  });

  it("take dragged inputs into a small buffer and merge them", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    w.setItem(mid - 2, mid, id("rock:1"));
    expect(dropKind(w, at(-2, 0), at(0, 0))).toBe("feed");
    expect(drag(w, at(-2, 0), at(0, 0))).toMatchObject({ kind: "fed", item: id("rock:1"), machine: 0 });
    expect(w.itemAt(mid - 2, mid)).toBe(-1);
    // Room for two runs: four rocks, then no more.
    for (let i = 0; i < 4; i++) {
      w.setItem(mid - 2, mid, id("rock:1"));
      drag(w, at(-2, 0), at(0, 0));
    }
    expect(w.machines[0]!.buffer).toEqual([4, 0]);
    expect(w.itemAt(mid - 2, mid)).toBe(id("rock:1"));
    expect(dropKind(w, at(-2, 0), at(0, 0))).toBe("none");
    // Items it doesn't use stay where they are.
    w.setItem(mid - 3, mid, id("wood:0"));
    expect(dropKind(w, at(-3, 0), at(0, 0))).toBe("none");
    expect(run(w, ticks(5))).toEqual([]);
    w.setItem(mid - 3, mid, id("wood:1"));
    drag(w, at(-3, 0), at(0, 0));
    expect(w.machines[0]!.buffer).toEqual([4, 1]);
    run(w, 1);
    expect(w.machines[0]!.buffer).toEqual([2, 0]);
    const made = run(w, ticks(2));
    expect(made).toMatchObject([{ kind: "made", item: id("tool:0"), to: at(0, 1) }]);
  });

  it("take inputs lying straight next to them, one every PULL_TICKS ticks", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    w.setItem(mid - 1, mid, id("rock:1")); // left
    w.setItem(mid + 1, mid, id("rock:1")); // right
    w.setItem(mid + 1, mid + 1, id("rock:1")); // diagonal: out of reach
    w.setItem(mid, mid + 1, id("wood:0")); // below, but not an input
    const pulls = run(w, PULL_TICKS * 3).filter((e) => e.kind === "pulled");
    expect(pulls).toMatchObject([
      { from: at(1, 0), to: at(0, 0), item: id("rock:1"), machine: 0 },
      { from: at(-1, 0), to: at(0, 0), item: id("rock:1"), machine: 0 },
    ]);
    expect(w.machines[0]!.buffer).toEqual([2, 0]);
    expect(w.itemAt(mid + 1, mid + 1)).toBe(id("rock:1"));
    expect(w.itemAt(mid, mid + 1)).toBe(id("wood:0"));
  });

  it("move onto free land", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    w.setItem(mid + 1, mid + 1, id("rock:0"));
    expect(dropKind(w, at(0, 0), at(1, 0))).toBe("move");
    expect(dropKind(w, at(0, 0), at(1, 1))).toBe("swap"); // onto the rock
    expect(dropKind(w, at(0, 0), at(4, 4))).toBe("none"); // off owned land
    drag(w, at(0, 0), at(1, 0));
    expect(w.machines[0]).toMatchObject({ x: mid + 1, y: mid });
    expect(w.machineAt(mid, mid)).toBe(-1);
    expect(w.machineAt(mid + 1, mid)).toBe(0);
  });

  it("swap places with the item under where they land", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    w.setItem(mid + 1, mid, id("rock:0"));
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "swap", items: [{ from: at(1, 0), to: at(0, 0) }] });
    expect(w.machines[0]).toMatchObject({ x: mid + 1, y: mid });
    expect(w.itemAt(mid, mid)).toBe(id("rock:0"));
  });

  it("swap places with another structure where they land, unless it is locked", () => {
    const w = rich("tool:1");
    build(w, press, at(-3, -3));
    build(w, press, at(0, 0));
    // Two equal ones whose next level opens only in era two say so.
    expect(drag(w, at(-3, -3), at(0, 0))).toEqual({ kind: "swap", from: at(-3, -3), to: at(0, 0), items: [{ from: at(0, 0), to: at(-3, -3) }], later: 1 });
    expect(w.machines[0]).toMatchObject({ x: mid, y: mid });
    expect(w.machines[1]).toMatchObject({ x: mid - 3, y: mid - 3 });
    // Onto the start spawner, too, but not once it is locked.
    expect(dropKind(w, at(0, 0), at(-1, -1))).toBe("swap");
    w.spawners[0]!.locked = true;
    expect(dropKind(w, at(0, 0), at(-1, -1))).toBe("none");
  });

  it("are saved and loaded with their buffer and progress", () => {
    const w = rich("tool:1", "rock:1");
    build(w, press, at(0, 0));
    build(w, digger, at(-3, -3));
    w.machines[0]!.buffer = [3, 1];
    run(w, 5);
    const again = World.fromSave(cat, w.toSave());
    expect(again.machines).toEqual(w.machines);
    expect(again.machineAt(mid, mid)).toBe(0);
    expect(again.toSave()).toEqual(w.toSave());
  });
});

describe("machines made for one item", () => {
  const bench = cat.machineId("bench")!;
  const ticks = (s: number) => s * TICKS_PER_SECOND;
  const run = (w: World, n: number) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };
  function withBench(...found: string[]): World {
    const w = world();
    w.currencies[0] = 100;
    for (const k of found) w.discover(id(k));
    build(w, bench, at(0, 0));
    return w;
  }

  it("are among the places an item can go only while they have room for it, as are containers that would store it", () => {
    const w = withBench("rock:0", "rock:1", "rock:2", "rock:3");
    w.setMerge(0, id("rock:0"), id("rock:0"));
    for (const [x, y] of [[-3, 2], [-2, 2], [-3, -3]]) expect(w.free(mid + x!, mid + y!) && w.owned(mid + x!, mid + y!)).toBe(true);
    const empty = w.addContainer(0, mid - 3, mid + 2);
    const wood = w.addContainer(0, mid - 2, mid + 2);
    w.containers[wood]!.held = [{ item: id("wood:0"), count: 1 }];
    const where = (k: string) => takers(w, id(k)).map((s) => `${s.type}:${s.index}`);
    expect(where("rock:0")).toEqual(["machine:0", `container:${empty}`]);
    expect(where("wood:0")).toEqual([`container:${empty}`, `container:${wood}`]);
    // Every place it says, a drop would go into.
    for (const s of takers(w, id("rock:0"))) {
      w.setItem(mid - 3, mid - 3, id("rock:0"));
      expect(["feed", "store"]).toContain(dropKind(w, at(-3, -3), { x: s.x, y: s.y }));
    }
    w.machines[0]!.buffer[0] = w.machines[0]!.counts[0]! * BUFFER_RUNS;
    expect(where("rock:0")).toEqual([`container:${empty}`]);
  });

  it("do nothing until set", () => {
    const w = withBench("rock:1");
    expect(cat.machines[bench]).toMatchObject({ makes: "level", output: -1, unlock: id("rock:1") });
    expect(run(w, ticks(10))).toEqual([]);
    w.setItem(mid - 2, mid, id("rock:0"));
    expect(dropKind(w, at(-2, 0), at(0, 0))).toBe("none");
  });

  it("merge what they are set to, holding inputs for two runs", () => {
    const w = withBench("rock:0", "rock:1", "rock:2");
    w.setMerge(0, id("rock:0"), id("rock:0"));
    expect(w.machines[0]).toMatchObject({ inputs: [id("rock:0")], counts: [2], output: id("rock:1") });
    for (let i = 0; i < 5; i++) {
      w.setItem(mid - 2, mid, id("rock:0"));
      drag(w, at(-2, 0), at(0, 0));
    }
    expect(w.machines[0]!.buffer).toEqual([4]);
    expect(w.itemAt(mid - 2, mid)).toBe(id("rock:0")); // the fifth didn't fit
    run(w, ticks(4) - 1);
    expect(run(w, 1)).toMatchObject([{ kind: "made", item: id("rock:1"), to: at(0, 1) }]);
  });

  it("run on their own beside a spawner, taking only the drops they can use", () => {
    // The start pile drops rock:0 (3 in 4) and wood:0, and stands at (-1, -1).
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1)); // right of the pile
    w.setMerge(0, id("rock:0"), id("rock:0"));
    const events = run(w, ticks(20));
    const pulled = events.filter((e) => e.kind === "pulled");
    expect(pulled.length).toBeGreaterThan(2);
    for (const e of pulled) expect(e).toMatchObject({ from: at(-1, -1), item: id("rock:0"), machine: 0 });
    expect(events.some((e) => e.kind === "made" && e.item === id("rock:1"))).toBe(true);
  });

  it("spill a drop its level raised past what they use next to the spawner", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1));
    w.setMerge(0, id("rock:0"), id("rock:0"));
    w.spawners[0]!.level = 6; // nearly half the drops come a level higher
    const spilled = run(w, ticks(20)).flatMap((e) => (e.kind === "pulled" && e.machine < 0 ? [e] : []));
    // Once the tiles around it are full, the rest is thrown away (it stays "at" the spawner).
    const landed = spilled.filter((e) => e.to.x !== e.from.x || e.to.y !== e.from.y);
    expect(landed.length).toBeGreaterThan(0);
    for (const e of landed) expect(Math.max(Math.abs(e.to.x - (mid - 1)), Math.abs(e.to.y - (mid - 1)))).toBe(1);
  });

  it("count a spilled drop never seen before as found", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1));
    w.setMerge(0, id("rock:0"), id("rock:0"));
    w.spawners[0]!.level = 6;
    w.discovered[id("rock:1")] = 0;
    const first = run(w, ticks(20)).find((e) => e.kind === "pulled" && e.machine < 0 && e.item === id("rock:1"));
    expect(first).toMatchObject({ found: true });
  });

  it("spill onto a spawner's corners when the tiles straight beside it are taken, never further", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1));
    w.setMerge(0, id("rock:0"), id("rock:0"));
    // Every tile straight beside the pile but the bench taken.
    for (const t of reach(w, at(-1, -1))) if (w.free(t.x, t.y)) w.setItem(t.x, t.y, id("wood:3"));
    w.spawners[0]!.level = 6;
    const spilled = run(w, ticks(60)).filter((e) => e.kind === "pulled" && e.machine < 0);
    const landed = spilled.filter((e) => e.kind === "pulled" && (e.to.x !== e.from.x || e.to.y !== e.from.y));
    expect(landed.length).toBeGreaterThan(0);
    for (const e of landed) {
      if (e.kind !== "pulled") continue;
      expect([Math.abs(e.to.x - e.from.x), Math.abs(e.to.y - e.from.y)]).toEqual([1, 1]);
    }
    expect(landed.length).toBeLessThanOrEqual(4);
  });

  it("throw away a spill only when there is no room at all, and keep working", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1));
    w.setMerge(0, id("rock:0"), id("rock:0"));
    // Every free tile taken but one right of the bench, for its output.
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) if (w.free(x, y) && !(x === mid + 1 && y === mid - 1)) w.setItem(x, y, id("wood:3"));
    w.spawners[0]!.level = 6; // nearly every other drop comes a level higher
    const events = run(w, ticks(20));
    const pulled = events.filter((e) => e.kind === "pulled");
    for (const e of pulled) {
      if (e.item === id("rock:0")) expect(e).toMatchObject({ machine: 0 });
      // The first spill may take the free tile before the bench's output does; after that, thrown away.
      else if (e.kind === "pulled" && (e.to.x !== mid + 1 || e.to.y !== mid - 1)) expect(e).toMatchObject({ item: id("rock:1"), machine: -1, to: at(-1, -1) });
    }
    expect(pulled.some((e) => e.machine < 0 && e.kind === "pulled" && e.to.x === e.from.x && e.to.y === e.from.y)).toBe(true);
  });

  it("chain: one machine's output feeds the next", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, cat.machineId("digger")!, at(1, 1)); // drops rock:0 at (1, 2)
    build(w, bench, at(2, 2)); // (1, 2) is left of it
    w.setMerge(1, id("rock:0"), id("rock:0"));
    const made = run(w, ticks(12)).filter((e) => e.kind === "made" && e.machine === 1);
    expect(made.length).toBeGreaterThan(0);
    expect(made[0]).toMatchObject({ item: id("rock:1") });
  });

  it("chain: a machine hands its output straight to a machine beside it that uses it", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, cat.machineId("digger")!, at(1, 1));
    build(w, bench, at(1, 2)); // right below the digger, where its output would land
    w.setMerge(1, id("rock:0"), id("rock:0"));
    // The digger makes one rock:0 a second: the first two go straight into the bench.
    const first = run(w, ticks(2)).filter((e) => e.kind === "made");
    expect(first).toMatchObject([
      { machine: 0, item: id("rock:0"), into: 1, container: -1, to: at(1, 2) },
      { machine: 0, item: id("rock:0"), into: 1, container: -1, to: at(1, 2) },
    ]);
    expect(w.itemAt(mid + 2, mid + 1)).toBe(-1); // nothing on the ground beside the digger
    // The bench (4 s for two) keeps taking them in while it works; only once it holds two runs does the digger's output land beside it.
    const later: GameEvent[] = [];
    while (!later.some((e) => e.kind === "made" && e.machine === 0 && e.into === -1) && later.length < 100) later.push(...run(w, 1));
    expect(later.filter((e) => e.kind === "made" && e.machine === 0).at(-1)).toMatchObject({ into: -1, container: -1 });
    expect(w.machines[1]!.buffer).toEqual([4]);
    expect(later.some((e) => e.kind === "made" && e.machine === 1 && e.item === id("rock:1"))).toBe(true);
  });

  it("keep their merge through a save", () => {
    const w = withBench("rock:0", "rock:1", "rock:2");
    w.setMerge(0, id("rock:0"), id("rock:0"));
    w.machines[0]!.buffer[0] = 1;
    expect(w.toSave().machines[0]).toMatchObject({ kind: "bench", merge: "rock:0+rock:0", buffer: [1] });
    const again = World.fromSave(cat, w.toSave());
    expect(again.machines).toEqual(w.machines);
  });
});

describe("recipe hints", () => {
  /** A fresh world in which the player has made these items. */
  function made(...keys: string[]): World {
    const w = world();
    for (const k of keys) w.discover(id(k));
    return w;
  }

  it("offer only a recipe whose ingredients have both been made", () => {
    expect(nextHint(world(), 0)).toBeNull();
    expect(nextHint(made("rock:1"), 0)).toBeNull();
    const w = made("rock:1", "wood:1");
    expect(nextHint(w, 0)?.key).toBe("rock:1+wood:1");
    expect(hintPrice(w, 0)).toBe(HINT_PER_LEVEL * 2);
  });

  it("need the currency, then reveal the recipe and price the next by its ingredients' levels", () => {
    const w = made("rock:1", "wood:1");
    const price = hintPrice(w, 0);
    expect(buyHint(w, 0)).toMatchObject({ kind: "refused", reason: { why: "short" } });
    w.currencies[0] = 100;
    expect(buyHint(w, 0)).toEqual({ kind: "hint", recipe: "rock:1+wood:1", era: 0, cost: price });
    expect(w.currencies[0]).toBe(100 - price);
    expect(w.hints.has("rock:1+wood:1")).toBe(true);
    const next = nextHint(w, 0);
    if (next && "on" in next) throw new Error("expected an item merge next");
    expect(hintPrice(w, 0)).toBe(next ? Math.max(1, HINT_PER_LEVEL * (w.cat.level[next.a]! + w.cat.level[next.b]!)) : 0);
  });

  it("count an item only once it has been made: not a lower level, a spawner's drop or a hint for its recipe", () => {
    const w = made("rock:1", "wood:1");
    w.hints.add("rock:1+wood:1");
    // The Mine plan needs two top tools; a tool of a lower level isn't enough.
    w.discover(id("tool:0"));
    expect(nextHint(w, 0)).toBeNull();
    w.discover(id("tool:6"));
    expect(nextHint(w, 0)?.key).toBe("tool:6+tool:6");
  });

  it("offer structure merges too, after the era's recipes", () => {
    const w = made("rock:4", "rock:5");
    expect(nextHint(w, 0)?.key).toBe("rock:4+rock:5");
    w.currencies[0] = 100;
    expect(buyHint(w, 0)).toMatchObject({ kind: "hint", recipe: "rock:4+rock:5" });
    expect(knownPartners(w, id("rock:4"))[id("rock:5")]).toBe(1);
    expect(World.fromSave(cat, w.toSave()).hints.has("rock:4+rock:5")).toBe(true);
    // Once the structure has been made, its merge needs no hint.
    const again = made("rock:4", "rock:5");
    again.built.add("spawner:pile");
    expect(nextHint(again, 0)?.key).not.toBe("rock:4+rock:5");
  });

  it("offer an era's goal structure in that era, though the structure is of the next", () => {
    const [one, two] = TEST_ERAS as [EraDef, EraDef];
    const goalCat = compile([{ ...one, goal: "machine:oven" }, { ...two, foundation: undefined }]);
    const w = World.fromSave(goalCat, newState(1));
    w.discover(goalCat.itemId("rock:4")!);
    w.discover(goalCat.itemId("wood:5")!);
    expect(nextHint(w, 0)?.key).toBe("rock:4+wood:5");
  });

  it("offer a structure grown from another once the structure and the item have both been had", () => {
    const w = World.fromSave(cat, newState(1));
    for (const r of cat.recipes) if (r.era === 0) w.recipes.add(r.key);
    for (const b of cat.builds) if (b.recipeEra === 0) w.built.add(structureKey(cat, b.out));
    w.spawners.splice(0, w.spawners.length);
    w.built.delete("spawner:pile");
    const plan = cat.itemId("plan:mine")!;
    w.discover(plan);
    // The plan alone isn't enough: a Pile must have been made, or stand on the land.
    expect(nextHint(w, 0)).toBeNull();
    w.addSpawner(cat.spawnerId("pile")!, mid, mid, 0, 0);
    expect(nextHint(w, 0)?.key).toBe("plan:mine+spawner:pile");
    expect(hintPrice(w, 0)).toBe(HINT_PER_LEVEL * (LEVELS - 1 + cat.level[plan]!));
    w.currencies[0] = 1000;
    expect(buyHint(w, 0)).toMatchObject({ kind: "hint", recipe: "plan:mine+spawner:pile" });
    expect(World.fromSave(cat, w.toSave()).hints.has("plan:mine+spawner:pile")).toBe(true);
  });

  it("skip recipes already made and eras not reached", () => {
    const w = made("rock:1", "wood:1");
    w.recipes.add("rock:1+wood:1");
    expect(nextHint(w, 0)).toBeNull();
    expect(nextHint(w, 1)).toBeNull();
  });

  it("are kept in the save", () => {
    const w = world();
    w.hints.add("rock:1+wood:1");
    expect(World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!).hints.has("rock:1+wood:1")).toBe(true);
  });
});

describe("energy", () => {
  const camp = cat.machineId("camp")!;
  const eater = cat.machineId("eater")!;
  const run = (w: World, n: number) => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };
  /** A world with the eater at (1, 1) and, if asked, a camp right of it at (2, 1) holding `energy`. */
  function setup(energy?: number): World {
    const w = world();
    w.currencies[0] = 100;
    w.discover(id("wood:0"));
    build(w, eater, at(1, 1));
    if (energy !== undefined) {
      build(w, camp, at(2, 1));
      w.machines[1]!.energy = energy;
    }
    return w;
  }

  it("stops a machine that needs energy with no camp touching it", () => {
    const w = setup();
    expect(run(w, 40).some((e) => e.kind === "made")).toBe(false);
    expect(machineStatus(w, 0)).toBe("noEnergy");
  });

  it("tells a machine is starved of energy before its inputs are there, but not while it runs or before a bench is set", () => {
    // The press and the bench, using energy.
    const powered = compile(TEST_ERAS.map((e, i) => (i > 0 ? e : { ...e, machines: e.machines!.map((m) => (m.id === "press" || m.id === "bench" ? { ...m, energy: 1 } : m)) })));
    const w = World.fromSave(powered, newState(1));
    w.discover(powered.itemId("rock:1")!);
    const press = w.addMachine(powered.machineId("press")!, mid + 2, mid + 1);
    const bench = w.addMachine(powered.machineId("bench")!, mid + 4, mid + 1);
    expect(machineStatus(w, press)).toBe("waiting");
    expect(starved(w, press)).toBe(true);
    expect(starved(w, bench)).toBe(false);
    const camp = w.addMachine(powered.machineId("camp")!, mid + 3, mid + 1);
    expect(starved(w, press)).toBe(true); // the camp is empty
    w.machines[camp]!.energy = 1;
    expect(starved(w, press)).toBe(false);
    w.machines[camp]!.energy = 0;
    w.machines[press]!.progress = 0;
    expect(starved(w, press)).toBe(false);
  });

  it("runs a machine on a camp's energy, a run's worth at a time", () => {
    const w = setup(4);
    run(w, 1);
    expect(w.machines[1]!.energy).toBe(2);
    expect(machineStatus(w, 0)).toBe("working");
    const made = run(w, 2 * TICKS_PER_SECOND + 1).filter((e) => e.kind === "made");
    expect(made).toHaveLength(2);
    expect(w.machines[1]!.energy).toBe(0);
    expect(machineStatus(w, 0)).toBe("noEnergy");
  });

  it("feeds a camp fuel lying next to it, but nothing else, until it is full", () => {
    const w = setup(0);
    // Left of the camp is the eater; below, above and right of it are free.
    w.setItem(mid + 2, mid + 2, id("rock:1")); // 2 energy
    w.setItem(mid + 3, mid + 1, id("wood:1")); // not fuel
    w.setItem(mid + 2, mid, id("rock:2")); // 4 energy
    run(w, PULL_TICKS * 4);
    expect(w.itemAt(mid + 3, mid + 1)).toBe(id("wood:1"));
    expect(w.itemAt(mid + 2, mid + 2)).toBe(-1);
    expect(w.itemAt(mid + 2, mid)).toBe(-1);
  });

  it("takes fuel dropped on it by hand, and refuses what isn't fuel", () => {
    const w = setup(0);
    w.setItem(mid, mid + 3, id("rock:2"));
    w.setItem(mid + 1, mid + 3, id("wood:2"));
    expect(dropKind(w, at(1, 3), at(2, 1))).toBe("none");
    expect(drag(w, at(0, 3), at(2, 1))).toMatchObject({ kind: "fed", machine: 1 });
    expect(w.machines[1]!.energy).toBe(4);
  });

  it("is handed fuel straight from a machine beside it", () => {
    const w = world();
    w.currencies[0] = 100;
    w.discover(id("rock:1"));
    build(w, cat.machineId("digger")!, at(1, 1)); // makes rock:0
    build(w, camp, at(1, 2)); // right below it
    const made = run(w, TICKS_PER_SECOND + 1).filter((e) => e.kind === "made");
    expect(made[0]).toMatchObject({ into: 1 });
    expect(w.machines[1]!.energy).toBe(1);
  });

  it("survives a save", () => {
    const w = setup(3);
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.machines[1]!.energy).toBe(3);
  });
});

describe("item costs", () => {
  const eater = cat.machineId("eater")!;

  it("make the first machine of a kind free of items, the next cost them", () => {
    const w = world();
    w.currencies[0] = 100;
    w.discover(id("wood:0"));
    expect(machineItems(w, eater)).toEqual([]);
    expect(build(w, eater, at(1, 1)).kind).toBe("built");
    expect(machineItems(w, eater)).toEqual([{ item: id("rock:1"), count: 2 }]);
    expect(build(w, eater, at(2, 2))).toMatchObject({ kind: "refused", reason: { why: "short", short: { item: { item: id("rock:1"), count: 2 } } } });
    w.setItem(mid - 3, mid + 3, id("rock:1"));
    expect(missingItem(w, machineItems(w, eater))).toEqual({ item: id("rock:1"), count: 2 });
    expect(build(w, eater, at(2, 2))).toMatchObject({ kind: "refused", reason: { why: "short", short: { item: { item: id("rock:1"), count: 2 } } } });
    expect(w.itemAt(mid - 3, mid + 3)).toBe(id("rock:1")); // nothing taken when it can't be bought
  });

  it("take items out of containers first, then off the land", () => {
    const w = world();
    w.currencies[0] = 100;
    w.discover(id("wood:0"));
    build(w, eater, at(1, 1));
    addBox(w, cat.containerId("box")!, at(-3, 3));
    w.containers[0]!.held = [{ item: id("rock:1"), count: 1 }];
    w.setItem(mid - 4, mid - 4, id("rock:1"));
    w.setItem(mid + 3, mid + 3, id("rock:1"));
    expect(itemsHeld(w, id("rock:1"))).toBe(3);
    const before = w.currencies[0]!;
    const price = machinePrice(w, eater);
    expect(build(w, eater, at(2, 2)).kind).toBe("built");
    expect(w.currencies[0]).toBe(before - price);
    expect(w.containers[0]).toMatchObject({ held: [] });
    expect(w.itemAt(mid - 4, mid - 4)).toBe(-1); // first in reading order
    expect(w.itemAt(mid + 3, mid + 3)).toBe(id("rock:1"));
  });

});

describe("containers", () => {
  const box = cat.containerId("box")!;
  const digger = cat.machineId("digger")!;
  /** A world with money, a digger at (-4, 2) and a box at `boxAt`. */
  function setup(boxAt?: [number, number]): World {
    const w = world();
    w.currencies[0] = 1000;
    w.discover(id("rock:1"));
    build(w, digger, at(-4, 2));
    if (boxAt) addBox(w, box, at(...boxAt));
    return w;
  }
  const run = (w: World, n: number) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };

  it("take dropped items of one kind up to their capacity, and give them back one per tap", () => {
    const w = withItems([[1, 0, "rock:0"], [2, 0, "rock:0"], [3, 0, "wood:0"], [1, 1, "rock:0"]]);
    w.currencies[0] = 10;
    addBox(w, box, at(0, 0));
    expect(dropKind(w, at(1, 0), at(0, 0))).toBe("store");
    expect(drag(w, at(1, 0), at(0, 0))).toMatchObject({ kind: "stored", item: id("rock:0") });
    expect(dropKind(w, at(3, 0), at(0, 0))).toBe("none"); // another kind
    drag(w, at(2, 0), at(0, 0));
    expect(dropKind(w, at(1, 1), at(0, 0))).toBe("none"); // full
    expect(w.containers[0]).toMatchObject({ held: [{ item: id("rock:0"), count: 2 }] });
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "taken", item: id("rock:0") });
    tap(w, at(0, 0));
    expect(w.containers[0]).toMatchObject({ held: [] });
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "refused", reason: { why: "empty", refills: false } });
    // Empty, it takes any kind again.
    expect(drag(w, at(3, 0), at(0, 0)).kind).toBe("stored");
  });

  it("give items out only onto the 8 tiles touching them, corners last", () => {
    const w = withItems([[1, 0, "rock:0"], [2, 0, "rock:0"]]);
    w.currencies[0] = 10;
    addBox(w, box, at(0, 0));
    drag(w, at(1, 0), at(0, 0));
    drag(w, at(2, 0), at(0, 0));
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) w.setItem(mid + dx, mid + dy, id("wood:3"));
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "taken", to: at(-1, 1) });
    for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1]] as const) w.setItem(mid + dx, mid + dy, id("wood:3"));
    // All 8 taken: nothing comes out, though there is free land further away.
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "refused", reason: { why: "full" } });
    expect(boxCount(w.containers[0]!)).toBe(1);
  });

  it("move with what they hold", () => {
    const w = withItems([[1, 0, "rock:0"]]);
    w.currencies[0] = 10;
    addBox(w, box, at(0, 0));
    drag(w, at(1, 0), at(0, 0));
    expect(drag(w, at(0, 0), at(2, 2)).kind).toBe("move");
    expect(w.containerAt(mid + 2, mid + 2)).toBe(0);
    expect(boxCount(w.containers[0]!)).toBe(1);
    expect(w.cell(mid, mid)).toBe(0);
  });

  it("sell all they hold at once", () => {
    const w = withItems([[1, 0, "rock:2"], [2, 0, "rock:2"]]);
    addBox(w, box, at(0, 0));
    drag(w, at(1, 0), at(0, 0));
    drag(w, at(2, 0), at(0, 0));
    expect(sellContainer(w, 0)).toMatchObject({ kind: "sold", count: 2, amount: 2 * cat.price[id("rock:2")]! });
    expect(w.currencies[0]).toBe(2 * cat.price[id("rock:2")]!);
    expect(boxCount(w.containers[0]!)).toBe(0);
    expect(sellContainer(w, 0).kind).toBe("none");
  });

  it("double what they hold with each level", () => {
    const w = world();
    addBox(w, box, at(0, 0));
    expect(w.capacity(0)).toBe(2);
    w.containers[0]!.level = 2;
    expect(w.capacity(0)).toBe(8);
  });

  it("catch a machine's output next to it, and stop the machine when full", () => {
    // The digger at (-4, 2) drops below itself first: (-4, 3).
    const w = setup([-3, 2]);
    const made = run(w, 3 * TICKS_PER_SECOND).filter((e) => e.kind === "made");
    expect(made).toHaveLength(2);
    expect(made[0]).toMatchObject({ container: 0, to: at(-3, 2) });
    expect(w.containers[0]).toMatchObject({ held: [{ item: id("rock:0"), count: 2 }] });
    expect(w.itemAt(mid - 4, mid + 3)).toBe(-1); // nothing spilled onto the ground
    expect(machineStatus(w, 0)).toBe("blocked");
    tap(w, at(-3, 2));
    expect(run(w, 1).some((e) => e.kind === "made")).toBe(true);
  });

  it("next to a machine are filled one at a time: the one it last put into, else the first with room, the row below first", () => {
    const made = (w: World) => {
      for (;;) {
        const e = step(w).find((e) => e.kind === "made");
        if (e) return e;
      }
    };
    // Two new containers: the one below first.
    const w = setup([-3, 2]);
    addBox(w, box, at(-4, 3));
    expect(made(w)).toMatchObject({ container: 1, to: at(-4, 3) });
    // Started on the right, it stays there after one is added below, until full.
    const v = setup([-3, 2]);
    expect(made(v)).toMatchObject({ to: at(-3, 2) });
    addBox(v, box, at(-4, 3));
    expect(made(v)).toMatchObject({ to: at(-3, 2) });
    expect(made(v)).toMatchObject({ to: at(-4, 3) });
    // Emptying the first doesn't draw it back while the one below has room.
    tap(v, at(-3, 2));
    tap(v, at(-3, 2));
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(v.toSave())));
    expect(again.machines[0]!.last).toBe(0);
    expect(made(again)).toMatchObject({ to: at(-4, 3) });
    expect(made(again)).toMatchObject({ to: at(-3, 2) });
    // Moved, it starts afresh: the one below first.
    v.moveMachine(0, mid - 1, mid + 2);
    expect(v.machines[0]!.last).toBe(-1);
  });

  it("holding something else are passed over: output goes onto the ground", () => {
    const w = withItems([[0, 0, "wood:0"]]);
    w.currencies[0] = 1000;
    w.discover(id("rock:1"));
    build(w, digger, at(-4, 2));
    addBox(w, box, at(-3, 2));
    drag(w, at(0, 0), at(-3, 2));
    const made = run(w, TICKS_PER_SECOND).filter((e) => e.kind === "made");
    expect(made[0]).toMatchObject({ container: -1, to: at(-4, 3) });
  });

  it("feed a machine next to them", () => {
    const w = world();
    w.currencies[0] = 1000;
    w.discover(id("tool:1"));
    const press = cat.machineId("press")!;
    build(w, press, at(-3, 0));
    addBox(w, box, at(-2, 0));
    w.setItem(mid, mid + 3, id("rock:1"));
    drag(w, { x: mid, y: mid + 3 }, at(-2, 0));
    run(w, PULL_TICKS * 2);
    expect(w.machines[0]!.buffer[0]).toBe(1);
    expect(boxCount(w.containers[0]!)).toBe(0);
  });

  it("survive a save", () => {
    const w = setup([-3, 2]);
    w.containers[0]!.level = 1;
    run(w, 2 * TICKS_PER_SECOND);
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.toSave()).toEqual(w.toSave());
    expect(again.containers[0]).toMatchObject({ level: 1, held: [{ item: id("rock:0"), count: 2 }] });
    expect(again.containerAt(mid - 3, mid + 2)).toBe(0);
  });
});

describe("containers holding several kinds (hoppers)", () => {
  const bin = cat.containerId("bin")!;
  const press = cat.machineId("press")!;

  it("take each kind up to their capacity, a new kind while one is free, and give them out in turn", () => {
    const w = withItems([[1, 0, "rock:0"], [2, 0, "rock:0"], [3, 0, "wood:0"], [1, 1, "tool:0"], [2, 1, "rock:0"]]);
    addBox(w, bin, at(0, 0));
    drag(w, at(1, 0), at(0, 0));
    drag(w, at(2, 0), at(0, 0));
    expect(dropKind(w, at(2, 1), at(0, 0))).toBe("none"); // rock is full
    expect(drag(w, at(3, 0), at(0, 0)).kind).toBe("stored");
    expect(dropKind(w, at(1, 1), at(0, 0))).toBe("none"); // both kinds taken
    expect(w.containers[0]!.held).toEqual([
      { item: id("rock:0"), count: 2 },
      { item: id("wood:0"), count: 1 },
    ]);
    const taps = [tap(w, at(0, 0)), tap(w, at(0, 0)), tap(w, at(0, 0))].map((e) => (e.kind === "taken" ? cat.key[e.item] : e.kind));
    expect(taps).toEqual(["rock:0", "wood:0", "rock:0"]);
    expect(w.containers[0]!.held).toEqual([]);
  });

  it("feed a machine touching it every input it needs", () => {
    const w = world();
    w.currencies[0] = 1000;
    w.discover(id("tool:1"));
    build(w, press, at(-3, 0));
    addBox(w, bin, at(-2, 0));
    w.containers[0]!.held = [
      { item: id("rock:1"), count: 2 },
      { item: id("wood:1"), count: 1 },
    ];
    const made = [];
    for (let i = 0; i < 4 * TICKS_PER_SECOND; i++) made.push(...step(w).filter((e) => e.kind === "made"));
    expect(made).toContainEqual(expect.objectContaining({ item: id("tool:0") }));
    expect(w.containers[0]!.held).toEqual([]);
  });

  it("add up when two merge, keeping kinds apart, and survive a save", () => {
    const w = world();
    addBox(w, bin, at(0, 0));
    addBox(w, bin, at(1, 0));
    w.containers[0]!.held = [{ item: id("rock:0"), count: 2 }];
    w.containers[1]!.held = [
      { item: id("wood:0"), count: 1 },
      { item: id("rock:0"), count: 1 },
    ];
    w.era = 1;
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "leveled", level: 1 });
    expect(w.containers[0]!.held).toEqual([
      { item: id("wood:0"), count: 1 },
      { item: id("rock:0"), count: 3 },
    ]);
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.containers[0]!.held).toEqual(w.containers[0]!.held);
  });
});

describe("selling anything", () => {
  const eater = cat.machineId("eater")!;
  const box = cat.containerId("box")!;

  it("sells an item for its price, like the sell button", () => {
    const w = withItems([[0, 0, "tool:1"]]);
    const price = salePrice(w, id("tool:1"));
    expect(refund(w, at(0, 0))!.money[0]).toBe(price);
    expect(sellAt(w, at(0, 0))).toMatchObject({ kind: "sold", amount: price });
    expect(w.itemAt(mid, mid)).toBe(-1);
  });

  it("doesn't sell a structure made by merging, nor a given spawner", () => {
    const w = world();
    addQuarry(w, 1, 0);
    addBox(w, box, at(2, 0));
    w.machines[w.addMachine(cat.machineId("oven")!, mid + 3, mid)]!.energy = 0;
    for (const t of [at(-1, -1), at(1, 0), at(2, 0), at(3, 0)]) {
      expect(refund(w, t)).toBeNull();
      expect(sellAt(w, t).kind).toBe("none");
    }
    expect(w.spawners).toHaveLength(2);
  });

  it("sells a machine for half of what building it again costs, giving back half its items and its inputs in full", () => {
    const w = world();
    w.currencies[0] = 1000;
    w.discover(id("wood:0"));
    w.discover(id("tool:1"));
    const press = cat.machineId("press")!;
    build(w, eater, at(-4, 2));
    const pressPrice = machinePrice(w, press);
    expect(build(w, press, at(-2, -3)).kind).toBe("built");
    w.machines[1]!.buffer[0] = 2; // two rock:1 inside
    w.setItem(mid - 4, mid - 4, id("rock:1"));
    w.setItem(mid - 3, mid - 4, id("rock:1"));
    const eaterPrice = machinePrice(w, eater);
    expect(build(w, eater, at(1, 1)).kind).toBe("built"); // took both rock:1
    // The press, alone of its kind: half its price and no items back, its inputs at full price.
    let before = w.currencies[0]!;
    expect(sellAt(w, at(-2, -3))).toMatchObject({ kind: "dismantled", at: at(-2, -3), key: "press", items: [] });
    expect(w.currencies[0]).toBe(before + Math.floor(pressPrice * SELL_BACK) + 2 * salePrice(w, id("rock:1")));
    expect(w.machineAt(mid - 2, mid - 3)).toBe(-1);
    expect(w.free(mid - 2, mid - 3)).toBe(true);
    // The second eater: half its price and one of its two rock:1, on the tile it stood on.
    before = w.currencies[0]!;
    expect(sellAt(w, at(1, 1))).toMatchObject({ kind: "dismantled", items: [at(1, 1)] });
    expect(w.currencies[0]).toBe(before + Math.floor(eaterPrice * SELL_BACK));
    expect(w.itemAt(mid + 1, mid + 1)).toBe(id("rock:1"));
    // The machine left keeps its tile under its new index.
    expect(w.machines).toHaveLength(1);
    expect(w.machineAt(mid - 4, mid + 2)).toBe(0);
    expect(World.fromSave(cat, w.toSave()).toSave()).toEqual(w.toSave());
  });

  it("never gains from selling and buying back", () => {
    const w = world();
    w.currencies[0] = 1000;
    w.discover(id("wood:0"));
    for (let i = 0; i < 3; i++) {
      build(w, eater, at(1, 1));
      sellAt(w, at(1, 1));
    }
    expect(w.currencies[0]).toBeLessThan(1000);
  });

  it("finds nothing to sell on empty land", () => {
    const w = world();
    expect(refund(w, at(2, 2))).toBeNull();
    expect(sellAt(w, at(2, 2)).kind).toBe("none");
  });
});

describe("locks", () => {
  const eater = cat.machineId("eater")!;
  const box = cat.containerId("box")!;

  function setup(): World {
    const w = world();
    addQuarry(w, 1, 0);
    w.currencies[0] = 1000;
    w.discover(id("wood:0"));
    build(w, eater, at(-3, 2));
    addBox(w, box, at(2, 2));
    return w;
  }

  it("keeps a locked spawner, machine or container from moving or being sold until unlocked", () => {
    const w = setup();
    for (const t of [at(1, 0), at(-3, 2), at(2, 2)]) {
      expect(setLocked(w, t, true)).toEqual({ kind: "locked", at: t, locked: true });
      expect(w.lockedAt(t.x, t.y)).toBe(true);
      expect(dropKind(w, t, at(3, -3))).toBe("none");
      expect(drag(w, t, at(3, -3)).kind).toBe("none");
      expect(sellAt(w, t)).toMatchObject({ kind: "refused", reason: { why: "locked", apart: false } });
    }
    // A bought machine's price still shows, for the panel.
    expect(refund(w, at(-3, 2))).not.toBeNull();
    expect(w.spawners).toHaveLength(2);
    expect(w.machines).toHaveLength(1);
    expect(w.containers).toHaveLength(1);
    expect(setLocked(w, at(-3, 2), false)).toMatchObject({ kind: "locked", locked: false });
    expect(drag(w, at(-3, 2), at(3, -3)).kind).toBe("move");
    expect(w.lockedAt(mid + 3, mid - 3)).toBe(false);
    expect(sellAt(w, at(3, -3)).kind).toBe("dismantled");
  });

  it("still lets a locked unit work: a spawner drops, a container takes and gives items", () => {
    const w = setup();
    setLocked(w, at(1, 0), true);
    setLocked(w, at(2, 2), true);
    expect(tap(w, at(1, 0)).kind).toBe("spawn");
    w.setItem(mid + 3, mid + 3, id("rock:2"));
    expect(drag(w, at(3, 3), at(2, 2)).kind).toBe("stored");
    expect(tap(w, at(2, 2)).kind).toBe("taken");
  });

  it("only locks structures, and does nothing when the lock is already so", () => {
    const w = setup();
    w.setItem(mid - 4, mid - 4, id("rock:1"));
    expect(setLocked(w, at(-4, -4), true).kind).toBe("none");
    expect(setLocked(w, at(3, -3), true).kind).toBe("none");
    expect(setLocked(w, at(1, 0), false).kind).toBe("none");
  });

  it("is saved per structure, and left out of the save when unlocked", () => {
    const w = setup();
    w.discover(id("tool:1"));
    expect(build(w, cat.machineId("press")!, at(-2, -3)).kind).toBe("built");
    setLocked(w, at(-2, -3), true);
    setLocked(w, at(2, 2), true);
    expect(w.lockedAt(mid - 2, mid - 3)).toBe(true);
    const s = w.toSave();
    expect(s.machines.map((m) => m.locked)).toEqual([undefined, true]);
    expect(s.containers[0]!.locked).toBe(true);
    expect(s.spawners.every((sp) => !("locked" in sp))).toBe(true);
    const again = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(s)))!);
    expect(again.toSave()).toEqual(s);
    expect(again.lockedAt(mid - 2, mid - 3)).toBe(true);
    expect(again.lockedAt(mid - 3, mid + 2)).toBe(false);
  });
});

describe("skipping quiet ticks", () => {
  /** A small factory: a bench pulling from the pile, a digger into a box that a second bench empties, a digger onto the land, an eater on a camp with fuel lying by. */
  function factory(): World {
    const w = world(7);
    w.currencies[0] = 1000;
    for (const k of ["rock:0", "rock:1", "rock:2", "wood:0"]) w.discover(id(k));
    w.spawners[0]!.stock = 1;
    const bench = cat.machineId("bench")!;
    const digger = cat.machineId("digger")!;
    const built = [
      build(w, bench, at(0, -1)),
      build(w, digger, at(-4, 2)),
      build(w, bench, at(-3, 3)),
      build(w, digger, at(2, -3)),
      build(w, cat.machineId("eater")!, at(1, 2)),
      build(w, cat.machineId("camp")!, at(2, 2)),
    ];
    expect(built.map((e) => e.kind)).not.toContain("none");
    w.setMerge(0, id("rock:0"), id("rock:0"));
    w.setMerge(2, id("rock:0"), id("rock:0"));
    addBox(w, cat.containerId("box")!, at(-4, 3));
    for (const [dx, dy] of [[3, 2], [2, 3], [2, 1]] as const) w.setItem(mid + dx, mid + dy, id("rock:1"));
    return w;
  }

  /** Runs n ticks, jumping over the quiet ones when `fast`; returns each event with its tick. */
  function run(w: World, n: number, fast: boolean): string[] {
    const log: string[] = [];
    const end = w.tick + n;
    while (w.tick < end) {
      const quiet = fast ? Math.min(quietTicks(w) - 1, end - w.tick) : 0;
      if (quiet > 0) skip(w, quiet);
      else for (const e of step(w)) log.push(`${w.tick} ${JSON.stringify(e)}`);
    }
    return log;
  }

  it("ends in the same world, with the same events at the same ticks, as stepping every tick", () => {
    const slow = factory();
    const fast = factory();
    const a = run(slow, 4000, false);
    const b = run(fast, 4000, true);
    // Runs, pulls and the box all happened (until the land filled up).
    expect(a.length).toBeGreaterThan(40);
    for (const k of ['"made"', '"pulled"', '"container":0']) expect(a.some((e) => e.includes(k))).toBe(true);
    expect(b).toEqual(a);
    expect(fast.toSave()).toEqual(slow.toSave());
  });

  it("finds nothing to do in a game with full spawners and no machines", () => {
    const w = world();
    expect(quietTicks(w)).toBe(Infinity);
    w.spawners[0]!.stock = 0;
    expect(quietTicks(w)).toBe(w.refill(w.spawners[0]!) - w.spawners[0]!.timer);
  });
});

describe("belts", () => {
  // Era one with belts: 2 tiles a second (10 ticks a tile), 2 coins each.
  const big = compile(
    TEST_ERAS.map((e, i) =>
      i > 0 ? e : { ...e, machines: [...(e.machines ?? []), { id: "belt", name: e.name, inputs: [], belt: true, time: 0.5, price: 2, items: [{ item: "rock:1", count: 1 }] }, { id: "divider", name: e.name, inputs: [], belt: true, split: true, time: 0.5, price: 2 }, { id: "bridge", name: e.name, inputs: [], belt: true, cross: true, time: 0.5, price: 2 }, { id: "sorter", name: e.name, inputs: [], belt: true, sort: true, time: 0.5, price: 2 }] },
    ),
  );
  const belt = big.machineId("belt")!;
  const box = big.containerId("box")!;
  const rock = (l: number) => big.itemId(`rock:${l}`)!;
  const run = (w: World, n: number) => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };
  /** Lays a belt on each tile, facing `dir` (0 down, 1 right, 2 left, 3 up). */
  function lay(w: World, dir: number, ...tiles: At[]): void {
    for (const t of tiles) {
      w.addMachine(belt, t.x, t.y);
      w.machines[w.machines.length - 1]!.dir = dir;
    }
  }
  /** A box at (0, -3) holding two rock:0, belts down from (0, -2) to (0, 0), and a second box at (0, 1) unless `end` is false. */
  function setup(end = true): World {
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 1000;
    addBox(w, box, at(0, -3));
    w.containers[0]!.held = [{ item: rock(0), count: 2 }];
    lay(w, 0, at(0, -2), at(0, -1), at(0, 0));
    if (end) addBox(w, box, at(0, 1));
    return w;
  }

  it("split at a divider: ahead, left and right in turn, passing a side that can't take one, never onto the ground", () => {
    // Box (0, -3) with six rocks, a belt down at (0, -2), a divider facing down at (0, -1);
    // ahead (0, 0) a box, its left (1, -1) a box, its right (-1, -1) free ground.
    const w = World.fromSave(big, newState(1));
    addBox(w, box, at(0, -3));
    w.containers[0]!.held = [{ item: rock(0), count: 2 }];
    lay(w, 0, at(0, -2));
    w.addMachine(big.machineId("divider")!, mid, mid - 1);
    w.machines[1]!.dir = 0;
    expect(reach(w, at(0, -1))).toEqual([at(0, -2), at(0, 0), at(1, -1), at(-1, -1)]);
    addBox(w, box, at(0, 0));
    addBox(w, box, at(1, -1));
    run(w, 300);
    expect(boxCount(w.containers[1]!)).toBe(1);
    expect(boxCount(w.containers[2]!)).toBe(1);
    expect(w.itemAt(mid - 1, mid - 1)).toBe(-1);
    // With a belt on its right leading away, that side takes its turn too.
    w.containers[0]!.held = [{ item: rock(0), count: 2 }];
    w.containers[1]!.held = [];
    w.containers[2]!.held = [];
    lay(w, 2, at(-1, -1));
    run(w, 300);
    expect([boxCount(w.containers[1]!), boxCount(w.containers[2]!)]).toEqual([1, 0]);
    expect(w.itemAt(mid - 2, mid - 1)).toBe(rock(0));
  });

  it("carry items one at a time from a container behind, tile by tile, into a container ahead", () => {
    const w = setup();
    const first = run(w, PULL_TICKS);
    expect(first).toContainEqual(expect.objectContaining({ kind: "conveyed", item: rock(0), from: at(0, -3), to: at(0, -2) }));
    expect(w.machines[0]).toMatchObject({ load: rock(0), progress: 0 });
    expect(machineStatus(w, 0)).toBe("working");
    const later = run(w, 60);
    expect(later).toContainEqual(expect.objectContaining({ kind: "conveyed", from: at(0, -2), to: at(0, -1) }));
    expect(later).toContainEqual(expect.objectContaining({ kind: "made", item: rock(0), container: 1, to: at(0, 1) }));
    run(w, 60);
    expect(w.containers[1]).toMatchObject({ held: [{ item: rock(0), count: 2 }] });
    expect(boxCount(w.containers[0]!)).toBe(0);
    expect(w.machines.every((m) => m.load < 0)).toBe(true);
    expect(machineStatus(w, 0)).toBe("waiting");
  });

  it("drop an item on a free tile at the end, and wait while it lies there", () => {
    const w = setup(false);
    run(w, 100);
    expect(w.itemAt(mid, mid + 1)).toBe(rock(0));
    expect(w.machines[2]!.load).toBe(rock(0));
    expect(machineStatus(w, 2)).toBe("blocked");
    expect(quietTicks(w)).toBe(Infinity);
    w.setItem(mid, mid + 1, -1);
    run(w, 1);
    expect(w.itemAt(mid, mid + 1)).toBe(rock(0));
    expect(w.machines[2]!.load).toBe(-1);
  });

  it("pick up an item lying behind, take a spawner's drops, and feed a machine ahead", () => {
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 1000;
    w.addSpawner(big.spawnerId("quarry")!, mid - 3, mid, 6, 0); // drops rock:1
    lay(w, 1, at(-2, 0), at(-1, 0));
    w.discover(rock(1));
    w.discover(big.itemId("tool:1")!);
    build(w, big.machineId("press")!, at(0, 0)); // takes 2 rock:1 + 1 wood:1 a run
    run(w, 60);
    expect(w.machines[2]!.buffer[0]).toBeGreaterThanOrEqual(1);
    expect(w.spawners.at(-1)!.stock).toBeLessThan(6);
    const loose = World.fromSave(big, newState(1));
    loose.setItem(mid - 3, mid, rock(2));
    loose.addMachine(belt, mid - 2, mid);
    loose.machines.at(-1)!.dir = 1;
    run(loose, PULL_TICKS);
    expect(loose.itemAt(mid - 3, mid)).toBe(-1);
    expect(loose.machines.at(-1)!.load).toBe(rock(2));
  });

  it("take a machine's output only when pointing away from it", () => {
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 1000;
    const digger = big.machineId("digger")!;
    w.discover(rock(1));
    build(w, digger, at(0, 0)); // makes rock:0, first onto the tile below
    lay(w, 3, at(0, 1)); // facing into it
    run(w, 25);
    expect(w.machines[1]!.load).toBe(-1);
    expect(w.itemAt(mid + 1, mid)).toBe(rock(0)); // its next free tile, to the right
    w.machines[1]!.dir = 0; // now away from it
    w.setItem(mid + 1, mid, rock(5));
    w.setItem(mid - 1, mid, rock(5));
    w.setItem(mid, mid - 1, rock(5));
    run(w, 40);
    // Into the belt, which carried it on to the free tile ahead.
    expect(w.itemAt(mid, mid + 2)).toBe(rock(0));
  });

  /** Two lines crossing on a bridge at (0, 0): right from (-1, 0) to (1, 0) and down from (0, -1) to (0, 1). */
  function crossing(): World {
    const w = World.fromSave(big, newState(1));
    lay(w, 1, at(-1, 0), at(1, 0));
    lay(w, 0, at(0, -1), at(0, 1));
    w.addMachine(big.machineId("bridge")!, mid, mid);
    return w;
  }
  const carry = (w: World, i: number, item: number) => {
    w.machines[i]!.load = item;
    w.machines[i]!.progress = 0;
  };

  it("cross on a bridge without mixing", () => {
    const w = crossing();
    carry(w, 0, rock(0));
    carry(w, 2, rock(1));
    run(w, 60);
    expect(w.itemAt(mid + 2, mid)).toBe(rock(0));
    expect(w.itemAt(mid, mid + 2)).toBe(rock(1));
    // Up and left as well: each goes on the way it was heading.
    const v = crossing();
    for (const [i, dir] of [[0, 2], [1, 2], [2, 3], [3, 3]] as const) v.machines[i]!.dir = dir;
    carry(v, 1, rock(0));
    carry(v, 3, rock(1));
    run(v, 60);
    expect(v.itemAt(mid - 2, mid)).toBe(rock(0));
    expect(v.itemAt(mid, mid - 2)).toBe(rock(1));
  });

  it("keep one way over a bridge running while the other is stuck", () => {
    const w = crossing();
    // The way right ends on an item, so it backs up over the bridge.
    w.setItem(mid + 2, mid, rock(3));
    carry(w, 0, rock(0));
    run(w, 40);
    carry(w, 0, rock(0));
    run(w, 40);
    expect(w.machines[4]!.load).toBe(rock(0));
    expect(machineStatus(w, 4)).toBe("blocked");
    carry(w, 2, rock(1));
    run(w, 60);
    expect(w.itemAt(mid, mid + 2)).toBe(rock(1));
  });

  it("put nothing on a bridge but from a belt pointing at it, nor when a belt across faces back", () => {
    const w = crossing();
    // The player can't drop on it, it takes nothing lying beside it, and it can't be turned.
    w.setItem(mid + 1, mid + 1, rock(0));
    expect(dropKind(w, at(1, 1), at(0, 0))).toBe("none");
    expect(turnBelt(w, at(0, 0))).toEqual({ kind: "none" });
    expect(reach(w, at(0, 0))).toHaveLength(4);
    w.machines[1]!.dir = 2;
    carry(w, 0, rock(0));
    run(w, 40);
    expect(w.machines[0]!.load).toBe(rock(0));
    expect(w.machines[4]!.load).toBe(-1);
  });

  it("lay a bridge over a belt already there, which keeps what it carried going", () => {
    const w = World.fromSave(big, newState(1));
    const bridge = big.machineId("bridge")!;
    w.discover(big.itemId("rock:1")!);
    lay(w, 0, at(0, -1), at(0, 0), at(0, 1));
    carry(w, 1, rock(0));
    // Not without the money, nor over a divider or another bridge.
    expect(bridgeOver(w, bridge, at(0, 0)).kind).toBe("refused");
    expect(w.machines).toHaveLength(3);
    w.currencies[0] = 10;
    expect(bridgeOver(w, bridge, at(0, 0))).toMatchObject({ kind: "built", cost: 2 });
    // Two for the bridge, half the belt's two back.
    expect(w.currencies[0]).toBe(9);
    expect(bridgeOver(w, bridge, at(0, 0))).toEqual({ kind: "none" });
    run(w, 60);
    expect(w.itemAt(mid, mid + 2)).toBe(rock(0));
  });

  it("sort: the item set goes ahead, everything else to the sides, never onto the ground", () => {
    const w = World.fromSave(big, newState(1));
    w.addMachine(big.machineId("sorter")!, mid, mid);
    const sorter = w.machines[0]!;
    sorter.dir = 1;
    lay(w, 1, at(1, 0));
    lay(w, 3, at(0, -1));
    lay(w, 0, at(0, 1));
    const pass = (item: number) => {
      sorter.load = item;
      sorter.progress = 0;
      for (let i = 0; i < 30; i++) for (const e of step(w)) if (e.kind === "conveyed" && e.from.x === mid && e.from.y === mid) return [e.to.x - mid, e.to.y - mid];
      return null;
    };
    // Not set yet: everything goes ahead.
    expect(pass(rock(0))).toEqual([1, 0]);
    // Dropping an item sets it (used up), another one sets it anew, the same one is carried.
    w.setItem(mid - 2, mid, rock(1));
    expect(drag(w, at(-2, 0), at(0, 0))).toMatchObject({ kind: "targeted", item: rock(1) });
    expect([sorter.pick, w.itemAt(mid - 2, mid)]).toEqual([rock(1), -1]);
    w.setItem(mid - 2, mid, rock(1));
    expect(dropKind(w, at(-2, 0), at(0, 0))).toBe("feed");
    w.setItem(mid - 2, mid, rock(2));
    expect(dropKind(w, at(-2, 0), at(0, 0))).toBe("target");
    w.setItem(mid - 2, mid, -1);
    expect(pass(rock(1))).toEqual([1, 0]);
    run(w, 40);
    const sides = [pass(rock(0)), pass(rock(0))];
    expect(sides).toContainEqual([0, -1]);
    expect(sides).toContainEqual([0, 1]);
    expect(World.fromSave(big, w.toSave()).machines[0]!.pick).toBe(rock(1));
    // Nothing at its sides: it keeps the item.
    const v = World.fromSave(big, newState(1));
    v.addMachine(big.machineId("sorter")!, mid, mid);
    Object.assign(v.machines[0]!, { pick: rock(1), load: rock(0), progress: 0 });
    run(v, 40);
    expect(v.machines[0]!.load).toBe(rock(0));
  });

  it("run over two bridges in a row, join as if straight on, and end where nothing crosses", () => {
    const w = World.fromSave(big, newState(1));
    lay(w, 1, at(-1, 0));
    for (const x of [0, 1]) w.addMachine(big.machineId("bridge")!, mid + x, mid);
    lay(w, 1, at(2, 0));
    expect([0, 1, 2, 3].map((i) => beltJoins(w, i))).toEqual([0, 0, 0, 0]);
    expect(beltEnds(w, 0)).toBe(END_BACK);
    expect(beltEnds(w, 3)).toBe(END_FRONT);
    // Nothing comes over the bridge from below: the belt above it is closed at its back.
    lay(w, 3, at(0, -1));
    expect(beltEnds(w, 4)).toBe(END_BACK | END_FRONT);
    carry(w, 0, rock(0));
    run(w, 60);
    expect(w.itemAt(mid + 3, mid)).toBe(rock(0));
  });

  it("keep both ways over a bridge in a save, skip quiet ticks alike, and give both items back when sold", () => {
    const w = crossing();
    carry(w, 0, rock(0));
    carry(w, 2, rock(1));
    run(w, 14);
    expect([w.machines[4]!.load, w.machines[4]!.cross!.load]).toEqual([rock(0), rock(1)]);
    const saved = w.toSave();
    const a = World.fromSave(big, saved);
    expect(a.toSave()).toEqual(saved);
    const b = World.fromSave(big, saved);
    for (let left = 60; left > 0; ) {
      const quiet = Math.min(left, quietTicks(b) - 1);
      if (quiet > 0) skip(b, quiet);
      left -= quiet;
      if (left > 0) step(b), left--;
    }
    run(a, 60);
    expect(b.toSave()).toEqual(a.toSave());
    expect(refund(w, at(0, 0))!.money[0]).toBe(Math.floor(2 * SELL_BACK) + salePrice(w, rock(0)) + salePrice(w, rock(1)));
  });

  it("pass nothing to a belt facing straight back", () => {
    const w = World.fromSave(big, newState(1));
    lay(w, 1, at(0, 0));
    lay(w, 2, at(1, 0));
    w.machines[0]!.load = rock(0);
    w.machines[0]!.progress = 0;
    run(w, 30);
    expect(w.machines[0]!.load).toBe(rock(0));
    expect(w.machines[1]!.load).toBe(-1);
  });

  it("turn any time with what they carry, and work the tiles behind and ahead", () => {
    const w = setup();
    run(w, PULL_TICKS + 3);
    expect(reach(w, at(0, -2))).toEqual([at(0, -3), at(0, -1)]);
    expect(turnBelt(w, at(0, -2))).toMatchObject({ kind: "turned", dir: 2 });
    expect(w.machines[0]!.load).toBe(rock(0));
    expect(reach(w, at(0, -2))).toEqual([at(1, -2), at(-1, -2)]);
  });

  it("cost the same each, items from the second on, and lie on any land", () => {
    const w = World.fromSave(big, newState(1));
    expect(machinePrice(w, belt)).toBe(2);
    w.addMachine(belt, mid, mid);
    w.addMachine(belt, mid + 1, mid);
    expect(machinePrice(w, belt)).toBe(2);
    expect(machineItems(w, belt)).toEqual([{ item: rock(1), count: 1 }]);
    expect(big.machines[belt]!.ground).toBe(-1);
    expect(machineStatus(w, 0)).toBe("waiting");
    // An item may be dropped on an empty one, but they don't light up as takers.
    w.setItem(mid, mid + 1, rock(3));
    expect(dropKind(w, at(0, 1), at(0, 0))).toBe("feed");
    expect(takers(w, rock(3))).toEqual([]);
  });

  it("join their neighbours for drawing: bending from one side fed, else straight with joins", () => {
    const w = World.fromSave(big, newState(1));
    const joins = () => w.machines.map((_, i) => beltJoins(w, i));
    // Right, right, then up: the last bends from its left.
    lay(w, 1, at(0, 0), at(1, 0));
    lay(w, 3, at(2, 0));
    expect(joins()).toEqual([0, 0, JOIN_BEND | JOIN_LEFT]);
    // Fed from behind as well, it runs straight, joined on that side.
    lay(w, 3, at(2, 1));
    expect(joins()[2]).toBe(JOIN_LEFT);
    // A belt passing by behind feeds nothing: it bends again.
    w.machines[3]!.dir = 1;
    expect(joins()[2]).toBe(JOIN_BEND | JOIN_LEFT);
    // Fed from both sides, it runs straight, joined on both.
    lay(w, 2, at(3, 0));
    expect(joins()[2]).toBe(JOIN_LEFT | JOIN_RIGHT);
    // Nothing feeds the last: plain straight.
    expect(joins()[4]).toBe(0);
    // A spawner behind counts as feeding it: straight, with its side joined.
    const v = World.fromSave(big, newState(1));
    v.addSpawner(big.spawnerId("quarry")!, mid, mid + 1, 6, 0);
    lay(v, 3, at(0, 0));
    lay(v, 1, at(-1, 0));
    expect(beltJoins(v, 1)).toBe(0);
    expect(beltJoins(v, 0)).toBe(JOIN_LEFT);
    // A divider's sides feed the belts there; a divider itself keeps its own look.
    const d = World.fromSave(big, newState(1));
    d.addMachine(big.machineId("divider")!, mid + 5, mid);
    d.machines[0]!.dir = 1;
    lay(d, 1, at(5, -1), at(5, 1));
    lay(d, 1, at(4, 0));
    expect(beltJoins(d, 1)).toBe(JOIN_BEND | JOIN_RIGHT);
    expect(beltJoins(d, 2)).toBe(JOIN_BEND | JOIN_LEFT);
    expect(beltJoins(d, 0)).toBe(0);
  });

  it("tell drawing which ends meet something: closed where nothing does, run on under a structure", () => {
    const w = World.fromSave(big, newState(1));
    const ends = (i: number) => beltEnds(w, i);
    // Alone, both ends are closed.
    lay(w, 1, at(0, 0));
    expect(ends(0)).toBe(END_BACK | END_FRONT);
    // A belt on behind and ahead joins both ends; one facing straight back joins neither.
    lay(w, 1, at(-1, 0), at(1, 0));
    expect(ends(0)).toBe(0);
    w.machines[2]!.dir = 2;
    expect(ends(0) & END_FRONT).toBe(END_FRONT);
    // A spawner behind feeds it and a machine ahead takes from it: it runs on under both.
    const v = World.fromSave(big, newState(1));
    v.addSpawner(big.spawnerId("quarry")!, mid - 1, mid, 6, 0);
    const machine = big.machines.findIndex((k) => !k.belt);
    v.addMachine(machine, mid + 1, mid);
    lay(v, 1, at(0, 0));
    expect(beltEnds(v, 1)).toBe(UNDER_BACK | UNDER_FRONT);
    // Turned to face the spawner, which takes nothing, it is closed there; the machine is behind it now.
    v.machines[1]!.dir = 2;
    expect(beltEnds(v, 1)).toBe(UNDER_BACK | END_FRONT);
    // A bend has no back end to close.
    const b = World.fromSave(big, newState(1));
    lay(b, 1, at(0, 0));
    lay(b, 3, at(1, 0));
    expect(beltJoins(b, 1) & JOIN_BEND).toBe(JOIN_BEND);
    expect(beltEnds(b, 1)).toBe(END_FRONT);
    // A divider draws an arm only to the sides it hands to: a belt not facing back, a machine or a container.
    const d = World.fromSave(big, newState(1));
    d.addMachine(big.machineId("divider")!, mid, mid);
    d.machines[0]!.dir = 1;
    lay(d, 1, at(-1, 0), at(1, 0));
    expect(beltEnds(d, 0)).toBe(0);
    lay(d, 3, at(0, -1));
    expect(beltEnds(d, 0)).toBe(ARM_LEFT);
    d.machines[3]!.dir = 0;
    expect(beltEnds(d, 0)).toBe(0);
    d.addContainer(0, mid, mid + 1);
    expect(beltEnds(d, 0)).toBe(ARM_RIGHT | UNDER_RIGHT);
    // A spawner at a side takes nothing: no arm there.
    const e = World.fromSave(big, newState(1));
    e.addMachine(big.machineId("divider")!, mid, mid);
    e.machines[0]!.dir = 1;
    e.addMachine(machine, mid, mid - 1);
    e.addSpawner(big.spawnerId("quarry")!, mid, mid + 1, 6, 0);
    expect(beltEnds(e, 0)).toBe(END_BACK | END_FRONT | ARM_LEFT | UNDER_LEFT);
  });

  it("skip quiet ticks to the same world as stepping, and survive a save mid-way", () => {
    const a = setup();
    const b = setup();
    for (let i = 0; i < 200; i++) {
      const q = quietTicks(b);
      if (q > 1 && q < Infinity) {
        skip(b, q - 1);
        run(a, q - 1);
      }
      step(a);
      step(b);
    }
    expect(b.toSave()).toEqual(a.toSave());
    const w = setup();
    run(w, PULL_TICKS + 4);
    turnBelt(w, at(0, -1));
    const again = World.fromSave(big, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.machines[0]).toMatchObject({ load: rock(0), progress: w.machines[0]!.progress, dir: 0 });
    expect(again.machines[1]).toMatchObject({ load: -1, progress: -1, dir: 2 });
  });
});

describe("foundations", () => {
  const late = cat.machineId("late")!;
  const floor = id("clay:2");
  const PRICE = 4;
  /** A world in era two with its floor unlocked and `n` tiles' worth of coins for it. */
  function eraTwo(n: number): World {
    const w = world();
    w.era = 1;
    w.discover(id("rock:0"));
    w.discover(id("rock:1"));
    w.discover(floor);
    w.currencies[1] = n * PRICE;
    return w;
  }

  it("come with the era that brings one, once its item is made, and its machines and later ones stand on it", () => {
    expect(cat.foundation).toEqual([null, { price: PRICE, unlock: floor }]);
    expect(cat.machines[late]!.ground).toBe(1);
    expect(cat.machines[cat.machineId("digger")!]!.ground).toBe(-1);
    const w = world();
    expect(foundationEra(w)).toBe(-1);
    expect(layFoundation(w, at(0, 0))).toEqual({ kind: "none" });
    w.era = 1;
    w.currencies[1] = PRICE;
    expect(foundationEra(w)).toBe(-1);
    expect(layFoundation(w, at(0, 0))).toEqual({ kind: "none" });
    w.discover(floor);
    expect(foundationEra(w)).toBe(1);
  });

  it("are bought tile by tile, under whatever is there", () => {
    const w = eraTwo(1);
    w.setItem(mid, mid, id("rock:0"));
    expect(layFoundation(w, at(1, 1))).toEqual({ kind: "ground", at: at(1, 1), era: 1, money: [0, 0] });
    expect(w.groundAt(mid + 1, mid + 1)).toBe(1);
    expect(w.currencies[1]).toBe(0);
    // Laid already, and nothing left to pay with.
    expect(layFoundation(w, at(1, 1))).toEqual({ kind: "none" });
    expect(layFoundation(w, at(0, 0))).toMatchObject({ kind: "refused", reason: { why: "short" } });
    // Not on wild land.
    w.currencies[1] = PRICE;
    expect(layFoundation(w, at(10, 0))).toEqual({ kind: "none" });
    // Under an item, which stays.
    expect(layFoundation(w, at(0, 0)).kind).toBe("ground");
    expect(w.itemAt(mid, mid)).toBe(id("rock:0"));
  });

  it("must lie under the machines that need them, to build or move them there", () => {
    const w = eraTwo(1);
    expect(canBuild(w, late, at(1, 1))).toBe(false);
    expect(buyNear(w, late, { x: mid, y: mid })).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
    layFoundation(w, at(1, 1));
    w.currencies[1] = 1000;
    expect(canBuild(w, late, at(1, 1))).toBe(true);
    expect(buyNear(w, late, { x: mid, y: mid })).toMatchObject({ kind: "built", at: at(1, 1) });
    // Older machines stand anywhere.
    expect(canBuild(w, cat.machineId("digger")!, at(2, 2))).toBe(true);
    // Off its floor it can't go, and says why; onto another floor tile it can.
    expect(dropKind(w, at(1, 1), at(2, 1))).toBe("none");
    expect(drag(w, at(1, 1), at(2, 1))).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
    layFoundation(w, at(2, 1));
    expect(drag(w, at(1, 1), at(2, 1)).kind).toBe("move");
  });

  it("keep a machine from trading places with one that would leave its floor", () => {
    const w = eraTwo(1);
    layFoundation(w, at(1, 1));
    w.currencies[1] = 1000;
    build(w, late, at(1, 1));
    w.currencies[0] = 1000;
    build(w, cat.machineId("digger")!, at(2, 2));
    // The digger may go anywhere, but the late machine can't go where it stood.
    expect(dropKind(w, at(2, 2), at(1, 1))).toBe("none");
    expect(drag(w, at(2, 2), at(1, 1))).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
  });

  it("come off for half their price, but not from under a machine that needs them", () => {
    const w = eraTwo(2);
    layFoundation(w, at(1, 1));
    layFoundation(w, at(2, 2));
    w.currencies[1] = 1000;
    build(w, late, at(1, 1));
    expect(removeFoundation(w, at(1, 1))).toMatchObject({ kind: "refused", reason: { why: "standing" } });
    expect(removeFoundation(w, at(3, 3))).toEqual({ kind: "none" });
    const before = w.currencies[1]!;
    expect(removeFoundation(w, at(2, 2))).toEqual({ kind: "ground", at: at(2, 2), era: -1, money: [0, PRICE / 2] });
    expect(w.groundAt(mid + 2, mid + 2)).toBe(-1);
    expect(w.currencies[1]).toBe(before + PRICE / 2);
  });

  it("save and load, on owned land only", () => {
    const w = eraTwo(1);
    layFoundation(w, at(1, 1));
    const s = w.toSave();
    expect(s.ground).toEqual({ two: [(mid + 1) * MAP + mid + 1] });
    s.ground["two"]!.push(0);
    s.ground["one"] = [mid * MAP + mid];
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(s)));
    expect(again.toSave().ground).toEqual({ two: [(mid + 1) * MAP + mid + 1] });
  });
});

describe("machine plans, boosts and goal machines", () => {
  /** A world in era two with floor laid on a square of tiles around the centre. */
  function eraTwo(): World {
    const w = world();
    w.era = 1;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (w.owned(mid + dx, mid + dy)) w.ground[(mid + dy) * MAP + mid + dx] = 2;
    return w;
  }
  const run = (w: World, n: number) => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };

  it("never boost a spawner that drops fuel, so a camp can't run on its own boost", () => {
    const w = eraTwo();
    // The pile drops rock, the fuel of era one.
    const pile = w.addSpawner(cat.spawnerId("pile")!, mid, mid, 0, 0);
    w.machines[w.addMachine(cat.machineId("brazier")!, mid + 1, mid)]!.energy = 6;
    expect(boostStore(w, w.spawners[pile]!)).toBe(-1);
    const ticks = w.cat.spawners[cat.spawnerId("pile")!]!.refillTicks;
    run(w, ticks);
    expect(w.spawners[pile]!.stock).toBe(1);
  });

  it("make a spawner touching a store with energy refill twice as fast, using energy per item", () => {
    const slow = eraTwo();
    const fast = eraTwo();
    for (const w of [slow, fast]) {
      w.discover(id("rock:0"));
      w.addSpawner(cat.spawnerId("pit")!, mid, mid, 0, 0);
    }
    fast.machines[fast.addMachine(cat.machineId("brazier")!, mid + 1, mid)]!.energy = 2;
    const ticks = slow.cat.spawners[cat.spawnerId("pit")!]!.refillTicks;
    run(slow, ticks * 2);
    run(fast, ticks * 2);
    const pit = (w: World) => w.spawners.find((s) => s.x === mid && s.y === mid)!;
    expect(pit(slow).stock).toBe(2);
    // Twice as fast while the energy lasts (one per item), then as usual.
    expect(fast.machines[0]!.energy).toBe(0);
    expect(pit(fast).stock).toBe(3);
  });

  describe("an energy store with a reach", () => {
    // Era two's brazier reaching two tiles, burning no fuel at all.
    const far = compile(TEST_ERAS.map((e, i) => (i !== 1 ? e : { ...e, machines: e.machines!.map((m) => (m.id === "brazier" ? { ...m, store: { capacity: 6, boost: 1, reach: 2, burns: [] } } : m)) })));
    const setup = (dx: number, dy: number) => {
      const w = World.fromSave(far, newState(1));
      w.era = 1;
      const eater = w.addMachine(far.machineId("eater")!, mid, mid);
      const brazier = w.addMachine(far.machineId("brazier")!, mid + dx, mid + dy);
      w.machines[brazier]!.energy = 6;
      return { w, eater, brazier };
    };

    it("powers machines up to its reach away, diagonals included", () => {
      for (const [dx, dy] of [[2, 2], [-2, 1], [0, 2], [1, 1]] as const) {
        const { w, eater } = setup(dx, dy);
        expect(starved(w, eater)).toBe(false);
      }
      const { w, eater } = setup(3, 0);
      expect(starved(w, eater)).toBe(true);
    });

    it("boosts spawners in its reach and shows its reach as a square", () => {
      const { w, brazier } = setup(2, 2);
      w.discover(far.itemId("rock:0")!);
      const pit = w.addSpawner(far.spawnerId("pit")!, mid - 0, mid + 4, 0, 0);
      expect(boostStore(w, w.spawners[pit]!)).toBe(brazier);
      expect(reach(w, { x: mid + 2, y: mid + 2 })).toHaveLength(24);
    });

    it("burns only the fuel it is made for", () => {
      const { w, brazier } = setup(2, 2);
      w.machines[brazier]!.energy = 0;
      w.setItem(mid + 3, mid + 2, far.itemId("rock:1")!);
      for (let i = 0; i < PULL_TICKS * 2; i++) step(w);
      expect(w.itemAt(mid + 3, mid + 2)).toBe(far.itemId("rock:1")!);
      expect(w.machines[brazier]!.energy).toBe(0);
    });

    it("must reach two tiles or more, and burn known chains", () => {
      const bad = (store: object) => () => compile(TEST_ERAS.map((e, i) => (i !== 1 ? e : { ...e, machines: e.machines!.map((m) => (m.id === "brazier" ? { ...m, store: { capacity: 6, ...store } } : m)) })));
      expect(bad({ reach: 1 })).toThrow(/reach/);
      expect(bad({ burns: ["coal"] })).toThrow(/unknown chain "coal"/);
    });
  });

  it("refill boosted spawners the same when quiet ticks are skipped", () => {
    const make = () => {
      const w = eraTwo();
      w.discover(id("rock:0"));
      w.addSpawner(cat.spawnerId("pit")!, mid, mid, 0, 0);
      w.machines[w.addMachine(cat.machineId("brazier")!, mid + 1, mid)]!.energy = 5;
      return w;
    };
    const a = make();
    const b = make();
    run(a, 300);
    while (b.tick < 300) {
      const quiet = Math.min(quietTicks(b) - 1, 300 - b.tick);
      if (quiet > 0) skip(b, quiet);
      else step(b);
    }
    expect(b.toSave()).toEqual(a.toSave());
  });

});

describe("the power grid", () => {
  const cat = compile(
    TEST_ERAS.map((e, i) =>
      i > 0
        ? e
        : {
            ...e,
            machines: [
              ...(e.machines ?? []),
              { id: "generator", name: e.name, inputs: [], store: { capacity: 100, reach: 2, burns: ["rock"], grid: 5 }, price: 1 },
              { id: "battery", name: e.name, inputs: [], store: { capacity: 60, burns: [], grid: 5 }, price: 1 },
              { id: "pole", name: e.name, inputs: [], pole: { link: 5, reach: 2 }, price: 1 },
              { id: "assembler", name: e.name, inputs: [], makes: "recipe", basic: true, time: 1, price: 1 },
            ],
          },
    ),
  );
  const put = (w: World, key: string, dx: number, dy: number) => w.machines[w.addMachine(cat.machineId(key)!, mid + dx, mid + dy)]!;
  const fresh = () => World.fromSave(cat, newState(1));
  const run = (w: World, n: number) => {
    for (let i = 0; i < n; i++) step(w);
  };

  it("brings a generator's energy along poles, to what is two tiles around one", () => {
    const w = fresh();
    const g = put(w, "generator", -9, 0);
    g.energy = 40;
    put(w, "pole", -4, 0);
    put(w, "pole", 1, 0);
    const near = put(w, "eater", 3, 2);
    const far = put(w, "eater", 4, 0);
    run(w, 1);
    expect([near.progress >= 0, far.progress >= 0]).toEqual([true, false]);
    expect(g.energy).toBe(38);
    expect(gridEnergy(w, 1)).toEqual({ held: 38, cap: 100 });
    // Six tiles off, a pole isn't linked: the grid is worked out anew when one moves.
    w.moveMachine(2, mid + 2, mid);
    expect(w.grid.group[2]).not.toBe(w.grid.group[0]);
    expect(starved(w, 4)).toBe(true);
  });

  it("draws no more wires than keep every pole linked", () => {
    const w = fresh();
    for (const [x, y] of [[0, 0], [3, 0], [0, 3], [3, 3]] as const) put(w, "pole", x, y);
    expect(w.grid.wires).toHaveLength(3);
    expect(w.grid.stores).toEqual([[]]);
  });

  it("fills a battery from a generator more than half full, and runs on it when that is empty", () => {
    const w = fresh();
    const g = put(w, "generator", 0, 0);
    const b = put(w, "battery", 3, 0);
    put(w, "pole", 7, 0);
    g.energy = 90;
    run(w, 100);
    expect([g.energy, b.energy]).toEqual([50, 40]);
    g.energy = 1;
    const eater = put(w, "eater", 9, 0);
    run(w, 1);
    expect(eater.progress).toBeGreaterThanOrEqual(0);
    expect([g.energy, b.energy]).toEqual([1, 38]);
  });

  it("skips quiet ticks alike while a battery fills", () => {
    const w = fresh();
    put(w, "generator", 0, 0).energy = 100;
    put(w, "battery", 3, 0);
    put(w, "pole", 7, 0);
    put(w, "eater", 8, 1);
    const saved = w.toSave();
    const a = World.fromSave(cat, saved);
    const b = World.fromSave(cat, saved);
    run(a, 300);
    for (let left = 300; left > 0; ) {
      const quiet = Math.min(left, quietTicks(b) - 1);
      if (quiet > 0) skip(b, quiet);
      left -= quiet;
      if (left > 0) step(b), left--;
    }
    expect(b.toSave()).toEqual(a.toSave());
  });

  it("lets an assembler take a recipe's level 0 items", () => {
    const w = fresh();
    const m = put(w, "assembler", 0, 0);
    const id = (k: string) => cat.itemId(k)!;
    w.setItem(mid + 1, mid, id("tool:0"));
    // Not before the player merged it by hand.
    expect(dropKind(w, at(1, 0), at(0, 0))).toBe("none");
    w.recipes.add("rock:1+wood:1");
    expect(drag(w, at(1, 0), at(0, 0))).toMatchObject({ kind: "targeted" });
    expect([m.inputs, m.counts, m.output]).toEqual([[id("rock:0"), id("wood:0")], [2, 2], id("tool:0")]);
    m.buffer = [2, 2];
    run(w, 25);
    expect(m.buffer).toEqual([0, 0]);
    expect(w.cells.includes(id("tool:0") + 1)).toBe(true);
  });
});

/** Steps two copies of a world alike, one tick by tick and one skipping quiet ticks, and expects the same world. */
function expectSkipsAlike(c: ReturnType<typeof compile>, w: World, ticks: number): World {
  const a = World.fromSave(c, w.toSave());
  const b = World.fromSave(c, w.toSave());
  for (let i = 0; i < ticks; i++) step(a);
  for (let left = ticks; left > 0; ) {
    const quiet = Math.min(left, quietTicks(b) - 1);
    if (quiet > 0) skip(b, quiet);
    left -= quiet;
    if (left > 0) step(b), left--;
  }
  expect(b.toSave()).toEqual(a.toSave());
  return a;
}

describe("air tubes and arms", () => {
  const big = compile(
    TEST_ERAS.map((e, i) =>
      i > 0 ? e : { ...e, machines: [...(e.machines ?? []), { id: "belt", name: e.name, inputs: [], belt: true, time: 0.5, price: 2 }, { id: "tube", name: e.name, inputs: [], belt: true, tube: 4, time: 0.5, price: 2 }, { id: "arm", name: e.name, inputs: [], arm: 3, time: 1, energy: 2, price: 2 }] },
    ),
  );
  const rock = (l: number) => big.itemId(`rock:${l}`)!;
  const box = big.containerId("box")!;
  const add = (w: World, kind: string, dx: number, dy: number, dir = 1) => {
    const i = w.addMachine(big.machineId(kind)!, mid + dx, mid + dy);
    w.machines[i]!.dir = dir;
    return i;
  };
  const fresh = () => {
    const w = World.fromSave(big, newState(1));
    w.plots.fill(1);
    return w;
  };
  const load = (w: World, i: number, item: number) => Object.assign(w.machines[i]!, { load: item, progress: 0 });
  const run = (w: World, n: number) => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };

  it("send an item under whatever lies between the ends, up to the tube's length", () => {
    const w = fresh();
    const a = add(w, "tube", 0, 0);
    const b = add(w, "tube", 4, 0);
    add(w, "belt", 1, 0, 0);
    w.setItem(mid + 2, mid, rock(2));
    expect([tubeTo(w, w.machines[a]!), tubeTo(w, w.machines[b]!)]).toEqual([b, -1]);
    expect([tubeExit(w, w.machines[a]!), tubeExit(w, w.machines[b]!)]).toEqual([false, true]);
    expect(reach(w, at(0, 0))).toContainEqual(at(4, 0));
    expect(reach(w, at(0, 0))).not.toContainEqual(at(1, 0));
    load(w, a, rock(0));
    expect(run(w, 60).filter((e) => e.kind === "conveyed" || e.kind === "made")).toMatchObject([{ from: at(0, 0), to: at(4, 0) }, { from: at(4, 0), to: at(5, 0) }]);
    expect([w.itemAt(mid + 5, mid), w.itemAt(mid + 2, mid)]).toEqual([rock(0), rock(2)]);
    expect(w.machines[2]!.load).toBe(-1);
  });

  it("don't pair past their length, facing another way, or with a plain belt, and then carry like one", () => {
    for (const [dx, dir] of [[5, 1], [3, 2], [3, 0]] as const) {
      const w = fresh();
      const a = add(w, "tube", 0, 0);
      add(w, "tube", dx, 0, dir);
      expect(tubeTo(w, w.machines[a]!)).toBe(-1);
      load(w, a, rock(0));
      run(w, 15);
      expect(w.itemAt(mid + 1, mid)).toBe(rock(0));
    }
  });

  it("pair up in twos along a line, and an exit takes nothing from behind", () => {
    const w = fresh();
    const line = [0, 3, 4, 7].map((x) => add(w, "tube", x, 0));
    expect(line.map((i) => tubeTo(w, w.machines[i]!))).toEqual([line[1], -1, line[3], -1]);
    const behind = add(w, "belt", 2, 0);
    load(w, behind, rock(1));
    w.setItem(mid + 6, mid, rock(2));
    load(w, line[0]!, rock(0));
    expect(beltEnds(w, line[0]!) & END_FRONT).toBe(END_FRONT);
    expect(beltEnds(w, line[1]!) & END_BACK).toBe(END_BACK);
    expectSkipsAlike(big, w, 150);
    run(w, 150);
    expect(w.itemAt(mid + 8, mid)).toBe(rock(0));
    expect([w.machines[behind]!.load, w.itemAt(mid + 6, mid)]).toEqual([rock(1), rock(2)]);
  });

  /** An arm in the middle with a full energy store beside it. */
  function armed(): World {
    const w = fresh();
    add(w, "arm", 0, 0, 0);
    const stove = w.addMachine(big.machineId("stove")!, mid, mid + 1);
    w.machines[stove]!.energy = 6;
    return w;
  }

  it("carry the item set to the tile chosen, from boxes before the ground, for energy", () => {
    const w = armed();
    const arm = w.machines[0]!;
    expect(machineStatus(w, 0)).toBe("unset");
    w.setItem(mid + 1, mid, rock(1));
    expect(drag(w, at(1, 0), at(0, 0))).toMatchObject({ kind: "targeted", item: rock(1) });
    expect(machineStatus(w, 0)).toBe("unset");
    expect(aimArm(w, at(0, 0), at(4, 0)).kind).toBe("none");
    expect(aimArm(w, at(0, 0), at(0, 0)).kind).toBe("none");
    expect(aimArm(w, at(0, 0), at(3, -3))).toEqual({ kind: "aimed", at: at(0, 0), to: at(3, -3) });
    expect(machineStatus(w, 0)).toBe("waiting");
    w.setItem(mid - 3, mid - 3, rock(1));
    w.setItem(mid - 2, mid, rock(0));
    w.setItem(mid - 4, mid, rock(1));
    addBox(w, box, at(-3, 3));
    w.containers[0]!.held = [{ item: rock(1), count: 1 }];
    addBox(w, box, at(3, -3));
    const energy = w.machines[1]!.energy;
    const events = run(w, 100);
    expect(events.filter((e) => e.kind === "pulled")).toMatchObject([{ from: at(-3, 3) }, { from: at(-3, -3) }]);
    expect(w.containers[1]!.held).toEqual([{ item: rock(1), count: 2 }]);
    expect(w.machines[1]!.energy).toBe(energy - 4);
    // What it isn't set to, or can't reach, stays.
    expect([w.itemAt(mid - 2, mid), w.itemAt(mid - 4, mid)]).toEqual([rock(0), rock(1)]);
    expect(arm.load).toBe(-1);
  });

  it("wait for energy and for room, never take from the tile they fill, and feed belts and machines", () => {
    const w = armed();
    Object.assign(w.machines[0]!, { pick: rock(0), to: { dx: 2, dy: 0 } });
    w.setItem(mid + 2, mid, rock(0));
    w.setItem(mid - 1, mid, rock(0));
    expect(machineStatus(w, 0)).toBe("blocked");
    expect(quietTicks(w)).toBe(Infinity);
    run(w, 60);
    expect(w.itemAt(mid - 1, mid)).toBe(rock(0));
    w.setItem(mid + 2, mid, -1);
    w.machines[1]!.energy = 1;
    expect([machineStatus(w, 0), starved(w, 0)]).toEqual(["noEnergy", true]);
    run(w, 60);
    expect(w.itemAt(mid - 1, mid)).toBe(rock(0));
    w.machines[1]!.energy = 2;
    const belt = add(w, "belt", 2, 0);
    run(w, 60);
    expect(w.itemAt(mid + 3, mid)).toBe(rock(0));
    expect(w.machines[belt]!.load).toBe(-1);
  });

  it("keep what they are set to and carry in a save, skip quiet ticks alike, and give it back when sold", () => {
    const w = armed();
    Object.assign(w.machines[0]!, { pick: rock(0), to: { dx: -2, dy: 1 } });
    for (const x of [1, 2, 3]) w.setItem(mid + x, mid, rock(0));
    run(w, PULL_TICKS + 5);
    expect(w.machines[0]!.load).toBe(rock(0));
    const saved = w.toSave();
    expect(World.fromSave(big, parseState(JSON.parse(JSON.stringify(saved)))!).toSave()).toEqual(saved);
    const after = expectSkipsAlike(big, w, 200);
    expect(after.itemAt(mid - 2, mid + 1)).toBe(rock(0));
    expect(itemsHeld(w, rock(0))).toBe(2);
    expect(refund(w, at(0, 0))!.money[0]).toBe(Math.floor(2 * SELL_BACK) + salePrice(w, rock(0)));
    // Moved, it puts things beside its new place.
    drag(w, at(0, 0), at(0, -2));
    expect(w.machines[0]!.to).toEqual({ dx: -2, dy: 1 });
  });

  it("give their item back first when taken apart, with what they carry", () => {
    const real = gameCatalog();
    const v = World.fromSave(real, newState(1));
    v.plots.fill(1);
    v.addMachine(real.machineId("robotarm")!, 5, 5);
    const stone = real.itemId("stone:0")!;
    Object.assign(v.machines[0]!, { pick: stone, load: stone, progress: 3 });
    expect(takeApart(v, { x: 5, y: 5 })).toMatchObject({ kind: "parted", items: [{ item: stone }], spilled: [{ item: stone }] });
    expect(v.machines[0]).toMatchObject({ pick: -1, load: -1, progress: -1 });
    expect(takeApart(v, { x: 5, y: 5 })).toMatchObject({ kind: "parted", items: [{ item: real.itemId("control:4") }] });
    expect(real.machines[v.machines[0]!.kind]!.key).toBe("assembler");
  });

  it("are refused as anything but a plain belt, or with a product", () => {
    const bad = (m: object) => () => compile(TEST_ERAS.map((e, i) => (i > 0 ? e : { ...e, machines: [...(e.machines ?? []), { id: "x", name: e.name, inputs: [], price: 2, ...m }] })));
    expect(bad({ time: 1, tube: 4 })).toThrow("tube");
    expect(bad({ belt: true, time: 0.5, split: true, tube: 4 })).toThrow("tube");
    expect(bad({ belt: true, time: 0.5, tube: 1 })).toThrow("tube");
    expect(bad({ arm: 3, makes: "recipe", time: 1 })).toThrow("arm");
    expect(bad({ arm: 0, time: 1 })).toThrow("arm");
  });
});
