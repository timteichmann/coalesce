// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState, parseState } from "../core/state.ts";
import { TICKS_PER_SECOND, compile } from "./catalog.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";
import type { EraDef } from "./content.ts";
import { buildSpawner, foundationEra, layFoundation, removeFoundation, spawnerCost, spawnerPlaced, spawnerPrice, spawnerUnlocked, buyNear, canPay, costIn, machineCost, plotCost, shortOf, declutter, declutterPlan, DECLUTTER_MAX, looseCount, sellAllLike, setLocked, edgeTiles, footprint, reach, refund, sellAt, SELL_BACK, boostStore, itemsHeld, machineItems, missingItem, knownPartners, takers, research, researchable, salePrice, MACHINE_PRICE_GROWTH, PULL_TICKS, buildContainer, canPlaceContainer, containerPrice, sellContainer, upgradeContainer, upgradePrice, benchMerges, benchLocked, buyHint, hintPrice, HINT_PER_LEVEL, nextHint, build, machineStatus, starved, buyPlot, turnCart, canBuild, canMergeOnBench, targetMerge, maxLevel, partsOf, takeApart, setBench, canBuyPlot, drag, dropKind, machinePrice, machineUnlocked, nearestFree, freeSpot, plotPrice, plotEra, plotOpen, PLOT_BASE, PLOT_GROWTH, sell, step, tap, quietTicks, skip, type GameEvent } from "./rules.ts";
import { LEVEL_SPEED, MAP, PLOTS, World, betterSteps, perkBonus, plotRing, speedSteps } from "./world.ts";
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
const quarryPlan = id("plan:quarry");

/** Buys a quarry onto a tile relative to the centre, from a plan put down at (3, 3) and enough money. */
function raiseQuarry(w: World, dx: number, dy: number): GameEvent {
  w.discover(quarryPlan);
  w.setItem(mid + 3, mid + 3, quarryPlan);
  w.currencies[0]! += spawnerPrice(w, quarry);
  return buildSpawner(w, quarry, at(dx, dy));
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
    expect(w.containers[0]).toMatchObject({ item: -1, count: 0 });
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

  it("shows a structure merge as a partner once made", () => {
    const w = world();
    expect(knownPartners(w, id("tool:1"))[id("wood:3")]).toBe(0);
    w.built.add("container:basket");
    expect(knownPartners(w, id("tool:1"))[id("wood:3")]).toBe(1);
    expect(knownPartners(w, id("wood:3"))[id("tool:1")]).toBe(1);
  });

  it("isn't bought", () => {
    const w = world();
    w.currencies[0] = 1000;
    expect(buildContainer(w, cat.containerId("basket")!, at(0, 0)).kind).toBe("none");
    expect(buildSpawner(w, cat.spawnerId("heap")!, at(0, 0)).kind).toBe("none");
  });

  it("saves which kinds the player has made", () => {
    const w = withItems([[0, 0, "rock:6"], [1, 1, "rock:6"]]);
    drag(w, at(0, 0), at(1, 1));
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect([...back.built]).toEqual(["spawner:heap"]);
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
    basket.item = id("rock:0");
    basket.count = 3;
    w.era = 1;
    w.setItem(mid, mid, id("clay:3"));
    const e = drag(w, at(0, 0), at(1, 0));
    expect(e).toMatchObject({ kind: "assembled", key: "container:chest", spilled: [], lost: 0 });
    expect(w.containers[0]).toMatchObject({ kind: cat.containerId("chest")!, item: id("rock:0"), count: 3 });
  });

  it("puts out what a machine held when it grows into a structure that holds none of it", () => {
    const one = TEST_ERAS[0]!;
    const two = TEST_ERAS[1]!;
    // The press (era one, takes rock:1 and wood:1) grows into a box of era two.
    const c = compile([
      { ...one, machines: one.machines!.map((m) => (m.id === "press" ? { ...m, size: 1 } : m)) },
      { ...two, containers: [...(two.containers ?? []), { id: "crate", name: one.name, price: 0, capacity: 2, upgrades: 0, upgradePrice: 0, made: { a: "machine:press", b: "clay:5" } }] },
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

  it("makes a recipe machine only for a recipe of an era before the one open now", () => {
    // Not for what a machine of its own makes: tool:0 is the press's.
    const set = withMachine("mixer");
    expect(targetMerge(set.w, set.m, id("tool:0"))).toBeNull();
    // Without the press it is the mixer's to make.
    const [one, ...rest] = TEST_ERAS;
    const free = compile([{ ...one!, machines: one!.machines!.filter((k) => k.id !== "press") }, ...rest]);
    const w = World.fromSave(free, newState(1));
    w.era = 1;
    w.ground[mid * MAP + mid + 2] = 2;
    const m = w.addMachine(free.machineId("mixer")!, mid + 2, mid);
    expect(targetMerge(w, m, id("tool:0"))).toEqual([id("rock:1"), id("wood:1")]);
    expect(targetMerge(w, m, id("rock:3"))).toBeNull();
    w.era = 0;
    expect(targetMerge(w, m, id("tool:0"))).toBeNull();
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
    const c = compile(TEST_ERAS.map((e, i) => (i === 1 ? { ...e, machines: [...e.machines!, { id: "big", name: e.name, inputs: [], makes: "level" as const, time: 1, price: 0, made: { a: "machine:forge", b: "clay:3" } }] } : e)));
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
    w.containers[0]!.item = id("rock:0");
    w.containers[0]!.count = 2;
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
    expect(takeApart(w, s)).toMatchObject({ kind: "refused", reason: { why: "locked" } });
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

  it("makes a spawner's plan from a recipe, which opens the spawner for buying", () => {
    const w = withItems([[0, 0, "rock:3"], [1, 0, "tool:0"]]);
    expect(spawnerUnlocked(w, quarry)).toBe(false);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", item: quarryPlan, recipe: true, found: true });
    expect(w.itemAt(mid + 1, mid)).toBe(quarryPlan);
    expect(w.spawners).toHaveLength(1);
    expect(spawnerUnlocked(w, quarry)).toBe(true);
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
    raiseQuarry(w, 1, 1);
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

  it("turns the goal into the new era's first spawner and places its start spawners nearby", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "tool:1"]]);
    const e = drag(w, at(0, 0), at(1, 0));
    // The goal tile, then the nearest free tile (ties go to the one above).
    expect(e).toMatchObject({ kind: "merge", spawners: [at(1, 0), at(1, -1)] });
    expect(w.itemAt(mid + 1, mid)).toBe(-1);
    expect(cat.spawners[w.spawners[w.spawnerAt(mid + 1, mid)]!.kind]!.key).toBe("hearth");
    expect(cat.spawners[w.spawners[w.spawnerAt(mid + 1, mid - 1)]!.kind]!.key).toBe("pit");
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
  it("places a bought structure on the free land nearest a point, or says why it can't", () => {
    const w = world();
    const box = { type: "container", kind: cat.containerId("box")! } as const;
    expect(buyNear(w, box, { x: mid, y: mid })).toMatchObject({ kind: "refused", reason: { why: "short", short: { era: 0 } } });
    w.currencies[0] = 1000;
    const e = buyNear(w, box, { x: mid + 0.5, y: mid + 0.5 });
    expect(e).toMatchObject({ kind: "placed", at: { x: mid, y: mid } });
    // A 2 × 2 press with no 2 × 2 spot left.
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) if (w.free(x, y) && (x + y) % 2 === 0) w.setItem(x, y, 0);
    expect(buyNear(w, { type: "machine", kind: cat.machineId("press")! }, { x: mid, y: mid })).toMatchObject({ kind: "refused", reason: { why: "noRoom", size: 2 } });
  });
});

describe("structures", () => {
  it("are found, moved and removed the same way whatever their type", () => {
    const w = world();
    const spawner = w.structure(w.spawners[0]!.x, w.spawners[0]!.y)!;
    expect(spawner.type).toBe("spawner");
    expect(spawner.size).toBe(1);
    const press = cat.machineId("press")!;
    w.addMachine(press, mid + 1, mid + 1);
    const m = w.structure(mid + 2, mid + 2)!;
    expect([m.type, m.x, m.y, m.size, m.key]).toEqual(["machine", mid + 1, mid + 1, 2, "press"]);
    expect(w.structureAt(mid + 1, mid + 1)).toBe(m.thing);
    // Moving by a tile overlaps its old footprint: still fits, ignoring itself.
    expect(w.fits(mid + 2, mid + 1, m.size, m)).toBe(true);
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

  it("is the tiles straight next to a machine's whole footprint, from any of its tiles", () => {
    const w = world();
    w.currencies[0] = 100;
    w.discover(id("tool:1"));
    expect(build(w, cat.machineId("press")!, at(2, 2)).kind).toBe("built"); // covers (2..3, 2..3)
    const ring = ["1,2", "1,3", "2,1", "2,4", "3,1", "3,4", "4,2", "4,3"];
    expect(sorted(reach(w, at(2, 2)))).toEqual(ring);
    expect(sorted(reach(w, at(3, 3)))).toEqual(ring);
  });

  it("can be worked out for a footprint not built yet, staying on the map", () => {
    expect(sorted(edgeTiles(at(2, 2), 2))).toEqual(["1,2", "1,3", "2,1", "2,4", "3,1", "3,4", "4,2", "4,3"]);
    expect(edgeTiles({ x: 0, y: 0 }, 1)).toEqual([{ x: 0, y: 1 }, { x: 1, y: 0 }]);
  });

  it("starts from a structure's footprint, whichever of its tiles is asked", () => {
    const w = world();
    w.currencies[0] = 100;
    w.discover(id("tool:1"));
    build(w, cat.machineId("press")!, at(2, 2));
    expect(footprint(w, at(3, 3))).toEqual({ corner: at(2, 2), size: 2 });
    expect(footprint(w, at(4, 4))).toBeNull();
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
    expect(partners(w, "rock:3")).toEqual(["rock:3"]); // rock:3 + tool:0 still unknown
    w.recipes.add("rock:3+tool:0"); // makes a spawner: still a known merge
    expect(partners(w, "tool:0")).toEqual(["rock:3", "tool:0"]);
  });
});

describe("research", () => {
  it("adds ever smaller steps that never stop", () => {
    expect(perkBonus(0.1, 0)).toBe(0);
    expect(perkBonus(0.1, 1)).toBeCloseTo(0.1);
    expect(perkBonus(0.1, 2)).toBeCloseTo(0.15);
    expect(perkBonus(0.1, 10)).toBeCloseTo(0.2929, 3);
    expect(perkBonus(0.1, 101) - perkBonus(0.1, 100)).toBeGreaterThan(0);
  });

  it("uses up a top item instead of selling it, and only a top item", () => {
    const w = withItems([[0, 0, "rock:6"], [1, 0, "rock:5"], [2, 0, "clay:6"]]);
    expect(researchable(w, id("rock:5"))).toBe(false);
    expect(researchable(w, id("clay:6"))).toBe(false); // its chain has no perk
    expect(research(w, at(1, 0)).kind).toBe("none");
    expect(research(w, at(0, 0))).toMatchObject({ kind: "researched", item: id("rock:6"), count: 1 });
    expect(w.itemAt(mid, mid)).toBe(-1);
    expect(w.currencies[0]).toBe(0); // no currency for it
    expect(w.research[cat.chain[id("rock:0")]!]).toBe(1);
  });

  it("makes listed spawners refill faster", () => {
    const w = withItems([[0, 0, "rock:6"]]);
    const pile = cat.spawnerId("pile")!;
    const before = w.refillTicks[pile]!;
    research(w, at(0, 0));
    expect(w.refillTicks[pile]).toBe(Math.round(before / 1.1));
    expect(w.refillTicks[cat.spawnerId("quarry")!]).toBe(cat.spawners[cat.spawnerId("quarry")!]!.refillTicks);
  });

  it("makes listed machines work faster", () => {
    const w = withItems([[0, 0, "wood:6"], [1, 0, "wood:6"]]);
    const digger = cat.machineId("digger")!;
    research(w, at(0, 0));
    research(w, at(1, 0));
    expect(w.workTicks[digger]).toBe(Math.round(cat.machines[digger]!.workTicks / 1.15));
  });

  it("raises what an era's items sell for", () => {
    const w = withItems([[0, 0, "tool:6"], [1, 0, "rock:2"]]);
    const base = cat.price[id("rock:2")]!;
    research(w, at(0, 0)); // step 1: +100 %
    expect(salePrice(w, id("rock:2"))).toBe(base * 2);
    expect(salePrice(w, id("clay:2"))).toBe(cat.price[id("clay:2")]); // another era
    expect(sell(w, at(1, 0))).toMatchObject({ amount: base * 2 });
  });

  it("chance perks: free drops, drops a level higher, two items from one run", () => {
    // A bonus this big makes the chance all but certain.
    const w = world();
    w.bonus.free = 1e9;
    tap(w, at(-1, -1));
    expect(w.spawners[0]!.stock).toBe(w.maxStock[0]);
    w.bonus.free = 0;
    w.bonus.upgrade = 1e9;
    const e = tap(w, at(-1, -1));
    expect(e.kind === "spawn" && [id("rock:1"), id("wood:1")].includes(e.item)).toBe(true);
    w.bonus.upgrade = 0;
    w.bonus.double = 1e9;
    w.currencies[0] = 100;
    build(w, cat.machineId("digger")!, at(1, 1));
    const made: GameEvent[] = [];
    for (let i = 0; i <= cat.machines[cat.machineId("digger")!]!.workTicks; i++) made.push(...step(w).filter((e) => e.kind === "made"));
    expect(made).toHaveLength(2);
  });

  it("survives a save", () => {
    const w = withItems([[0, 0, "rock:6"], [1, 0, "rock:6"]]);
    research(w, at(0, 0));
    research(w, at(1, 0));
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.toSave().research).toEqual({ rock: 2 });
    expect(again.refillTicks).toEqual(w.refillTicks);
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
  it("finds the free land nearest a point that the footprint fits on", () => {
    const w = world();
    // The start spawner sits at (mid - 1, mid - 1); a 1 × 1 spot by it goes next door.
    expect(freeSpot(w, 1, { x: mid - 0.5, y: mid - 0.5 })).toEqual({ x: mid - 1, y: mid - 2 });
    // A 2 × 2 one keeps clear of it, centred as near as it can be.
    const s = freeSpot(w, 2, { x: mid, y: mid })!;
    expect(w.fits(s.x, s.y, 2)).toBe(true);
    expect(s).toEqual({ x: mid, y: mid - 1 });
  });

  it("stays on owned land, however far the point is", () => {
    const w = world();
    expect(freeSpot(w, 1, { x: 0, y: 0 })).toEqual({ x: mid - 4, y: mid - 4 });
  });

  it("is null when nothing of that size fits", () => {
    const w = world();
    expect(freeSpot(w, 9, { x: mid, y: mid })).toBeNull();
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
  /** Loose items, from level 0 up; rock (fuel), clay:2 (a foundation) and tool:2 (era goal) are materials. */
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
    expect(plan.tiles).toEqual([at(1, 0), at(2, 0), at(4, 0), at(5, 0)]);
    expect(plan.kept).toBe(1);
    const money = [cat.price[id("wood:1")]! + cat.price[id("tool:0")]!, cat.price[id("clay:1")]!];
    expect(plan.money).toEqual(money);
    expect(declutter(w, 1, true)).toMatchObject({ kind: "cleared", tiles: plan.tiles, money });
    expect(w.currencies).toEqual(money);
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((dx) => w.itemAt(mid + dx, mid) >= 0)).toEqual([true, false, false, true, false, false, true, true]);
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
    expect(buildContainer(w, 0, at(-2, 0)).kind).toBe("placed");
    w.containers[0]!.item = id("wood:0");
    w.containers[0]!.count = 2;
    declutter(w, 99, false);
    expect(w.itemAt(mid + 7, mid)).toBe(id("tool:6"));
    expect(w.containers[0]!.count).toBe(2);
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
    expect(cat.recipes.map((r) => r.key)).toEqual(["rock:1+wood:1", "rock:3+tool:0", "tool:6+tool:6", "clay:2+rock:2", "rock:5+wood:6"]);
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

  it("are bought for rising prices onto free owned land", () => {
    const w = rich("rock:1");
    expect(build(w, digger, at(-4, 2))).toMatchObject({ kind: "built", cost: 5 });
    expect(w.currencies[0]).toBe(995);
    expect(machinePrice(w, digger)).toBe(Math.round(5 * MACHINE_PRICE_GROWTH));
    expect(build(w, digger, at(-4, 2)).kind).toBe("none"); // taken
    expect(build(w, digger, at(-5, 2)).kind).toBe("none"); // not owned
    w.currencies[0] = 1;
    expect(build(w, digger, at(0, 2))).toMatchObject({ kind: "refused", reason: { why: "short", short: { era: 0 } } }); // too dear
  });

  it("need their whole footprint free", () => {
    const w = rich("tool:1");
    w.setItem(mid + 1, mid + 1, id("rock:0"));
    expect(canBuild(w, press, at(0, 0))).toBe(false);
    expect(canBuild(w, press, at(2, 2))).toBe(true);
    build(w, press, at(2, 2));
    for (const [dx, dy] of [[2, 2], [3, 2], [2, 3], [3, 3]] as const) expect(w.machineAt(mid + dx, mid + dy)).toBe(0);
    expect(w.spawnerAt(mid + 2, mid + 2)).toBe(-1);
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
    expect(dropKind(w, at(-2, 0), at(1, 1))).toBe("feed");
    expect(drag(w, at(-2, 0), at(1, 1))).toMatchObject({ kind: "fed", item: id("rock:1"), machine: 0 });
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
    drag(w, at(-3, 0), at(0, 1));
    expect(w.machines[0]!.buffer).toEqual([4, 1]);
    run(w, 1);
    expect(w.machines[0]!.buffer).toEqual([2, 0]);
    const made = run(w, ticks(2));
    expect(made).toMatchObject([{ kind: "made", item: id("tool:0"), to: at(0, 2) }]);
  });

  it("take inputs lying straight next to them, one every PULL_TICKS ticks", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    w.setItem(mid - 1, mid + 1, id("rock:1")); // left side
    w.setItem(mid + 2, mid, id("rock:1")); // right side
    w.setItem(mid - 1, mid - 1, id("rock:1")); // diagonal: out of reach
    w.setItem(mid, mid + 2, id("wood:0")); // below, but not an input
    const pulls = run(w, PULL_TICKS * 3).filter((e) => e.kind === "pulled");
    expect(pulls).toMatchObject([
      { from: at(2, 0), to: at(0, 0), item: id("rock:1"), machine: 0 },
      { from: at(-1, 1), to: at(0, 0), item: id("rock:1"), machine: 0 },
    ]);
    expect(w.machines[0]!.buffer).toEqual([2, 0]);
    expect(w.itemAt(mid - 1, mid - 1)).toBe(id("rock:1"));
    expect(w.itemAt(mid, mid + 2)).toBe(id("wood:0"));
  });

  it("move by any tile of their footprint, onto free land", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    w.setItem(mid + 3, mid + 3, id("rock:0"));
    expect(dropKind(w, at(1, 1), at(2, 1))).toBe("move"); // overlaps itself
    expect(dropKind(w, at(1, 1), at(3, 3))).toBe("swap"); // onto the rock
    expect(dropKind(w, at(1, 1), at(4, 4))).toBe("none"); // off owned land
    drag(w, at(1, 1), at(2, 1));
    expect(w.machines[0]).toMatchObject({ x: mid + 1, y: mid });
    expect(w.machineAt(mid, mid)).toBe(-1);
    expect(w.machineAt(mid + 2, mid + 1)).toBe(0);
  });

  it("swap places with the items under where they land, each to a tile they leave", () => {
    const w = rich("tool:1");
    build(w, press, at(0, 0));
    // One step right: the two items on the right column go through to the left one.
    w.setItem(mid + 2, mid, id("rock:0"));
    w.setItem(mid + 2, mid + 1, id("wood:0"));
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({
      kind: "swap",
      items: [{ from: at(2, 0), to: at(0, 0) }, { from: at(2, 1), to: at(0, 1) }],
    });
    expect(w.machines[0]).toMatchObject({ x: mid + 1, y: mid });
    expect(w.itemAt(mid, mid)).toBe(id("rock:0"));
    expect(w.itemAt(mid, mid + 1)).toBe(id("wood:0"));
    // Diagonally onto items: the far corner goes to the near one.
    w.setItem(mid + 3, mid + 2, id("rock:1"));
    drag(w, at(1, 0), at(2, 1));
    expect(w.machines[0]).toMatchObject({ x: mid + 2, y: mid + 1 });
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:1"));
    expect(w.free(mid + 1, mid + 1)).toBe(true);
    expect(w.free(mid + 2, mid)).toBe(true);
  });

  it("swap places with one of their size lying exactly where they land, nothing else", () => {
    const w = rich("tool:1");
    build(w, press, at(-3, -3));
    build(w, press, at(0, 0));
    // Partly over the other: refused, and so is any spot over a smaller structure (the start spawner).
    expect(dropKind(w, at(-3, -3), at(-1, -1))).toBe("none");
    expect(dropKind(w, at(0, 0), at(-1, -1))).toBe("none");
    expect(dropKind(w, at(0, 0), at(-2, -2))).toBe("none");
    // A small one onto the big one doesn't fit either.
    expect(dropKind(w, at(-1, -1), at(0, 0))).toBe("none");
    // Exactly over it, held by any of its tiles: they trade places.
    // Two equal ones whose next level opens only in era two say so.
    expect(drag(w, at(-2, -2), at(1, 1))).toEqual({ kind: "swap", from: at(-2, -2), to: at(1, 1), items: [{ from: at(0, 0), to: at(-3, -3) }], later: 1 });
    expect(w.machines[0]).toMatchObject({ x: mid, y: mid });
    expect(w.machines[1]).toMatchObject({ x: mid - 3, y: mid - 3 });
    for (const [x, y, m] of [[0, 0, 0], [1, 1, 0], [-3, -3, 1], [-2, -2, 1]] as const) expect(w.machineAt(mid + x, mid + y)).toBe(m);
  });

  it("are saved and loaded with their buffer and progress", () => {
    const w = rich("tool:1", "rock:1");
    build(w, press, at(0, 0));
    build(w, digger, at(-3, -3));
    w.machines[0]!.buffer = [3, 1];
    run(w, 5);
    const again = World.fromSave(cat, w.toSave());
    expect(again.machines).toEqual(w.machines);
    expect(again.machineAt(mid + 1, mid + 1)).toBe(0);
    expect(again.toSave()).toEqual(w.toSave());
  });
});

describe("workbenches", () => {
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
    expect(setBench(w, 0, id("rock:0"), id("rock:0"))).toMatchObject({ kind: "bench" });
    for (const [x, y] of [[-3, 2], [-2, 2], [-3, -3]]) expect(w.free(mid + x!, mid + y!) && w.owned(mid + x!, mid + y!)).toBe(true);
    const empty = w.addContainer(0, mid - 3, mid + 2);
    const wood = w.addContainer(0, mid - 2, mid + 2);
    w.containers[wood]!.item = id("wood:0");
    w.containers[wood]!.count = 1;
    const where = (k: string) => takers(w, id(k)).map((s) => `${s.type}:${s.index}`);
    expect(where("rock:0")).toEqual(["machine:0", `container:${empty}`]);
    expect(where("wood:0")).toEqual([`container:${empty}`, `container:${wood}`]);
    // Every place it says, a drop would go into.
    for (const s of takers(w, id("rock:0"))) {
      w.setItem(mid - 3, mid - 3, id("rock:0"));
      expect(["feed", "store"]).toContain(dropKind(w, at(-3, -3), { x: s.x, y: s.y }));
    }
    w.machines[0]!.buffer[0] = w.machines[0]!.counts[0]! * w.machines[0]!.runs;
    expect(where("rock:0")).toEqual([`container:${empty}`]);
  });

  it("do nothing until set", () => {
    const w = withBench("rock:1");
    expect(cat.machines[bench]).toMatchObject({ workbench: true, output: -1, unlock: id("rock:1") });
    expect(run(w, ticks(10))).toEqual([]);
    w.setItem(mid - 2, mid, id("rock:0"));
    expect(dropKind(w, at(-2, 0), at(0, 0))).toBe("none");
  });

  it("take only merges made by hand, one level behind the frontier", () => {
    const w = withBench("rock:0", "rock:1");
    // rock:0 + rock:0 makes rock:1, but rock:2 hasn't been made: still the frontier.
    expect(canMergeOnBench(w, id("rock:0"), id("rock:0"))).toBe(false);
    w.discover(id("rock:2"));
    expect(canMergeOnBench(w, id("rock:0"), id("rock:0"))).toBe(true);
    // A recipe counts only once made by hand, and never one that makes a spawner.
    w.discover(id("wood:1"));
    w.discover(id("tool:0"));
    w.discover(id("tool:1"));
    expect(canMergeOnBench(w, id("rock:1"), id("wood:1"))).toBe(false);
    w.recipes.add("rock:1+wood:1");
    expect(canMergeOnBench(w, id("wood:1"), id("rock:1"))).toBe(true);
    w.discover(id("rock:3"));
    w.recipes.add("rock:3+tool:0");
    expect(canMergeOnBench(w, id("rock:3"), id("tool:0"))).toBe(false);
    // rock:3 is made now too, so rock:1 + rock:1 (making rock:2) is behind the frontier as well.
    expect(benchMerges(w)).toEqual([
      [id("rock:0"), id("rock:0")],
      [id("rock:1"), id("rock:1")],
      [id("rock:1"), id("wood:1")],
    ]);
    // Made by hand but waiting for the frontier (rock:4, wood:2, tool:2 not made); never one that makes a spawner.
    expect(benchLocked(w)).toEqual([
      [id("rock:2"), id("rock:2")],
      [id("wood:0"), id("wood:0")],
      [id("tool:0"), id("tool:0")],
    ]);
  });

  it("merge what they are set to, holding inputs for one run only", () => {
    const w = withBench("rock:0", "rock:1", "rock:2");
    expect(setBench(w, 0, id("rock:0"), id("rock:0"))).toMatchObject({ kind: "bench", output: id("rock:1") });
    for (let i = 0; i < 3; i++) {
      w.setItem(mid - 2, mid, id("rock:0"));
      drag(w, at(-2, 0), at(0, 0));
    }
    expect(w.machines[0]!.buffer).toEqual([2]);
    expect(w.itemAt(mid - 2, mid)).toBe(id("rock:0")); // the third didn't fit
    run(w, ticks(4) - 1);
    expect(run(w, 1)).toMatchObject([{ kind: "made", item: id("rock:1"), to: at(0, 1) }]);
  });

  it("run on their own beside a spawner, taking only the drops they can use", () => {
    // The start pile drops rock:0 (3 in 4) and wood:0, and stands at (-1, -1).
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1)); // right of the pile
    setBench(w, 0, id("rock:0"), id("rock:0"));
    const events = run(w, ticks(20));
    const pulled = events.filter((e) => e.kind === "pulled");
    expect(pulled.length).toBeGreaterThan(2);
    for (const e of pulled) expect(e).toMatchObject({ from: at(-1, -1), item: id("rock:0"), machine: 0 });
    expect(events.some((e) => e.kind === "made" && e.item === id("rock:1"))).toBe(true);
  });

  it("spill a drop a perk raised past what they use next to the spawner", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1));
    setBench(w, 0, id("rock:0"), id("rock:0"));
    w.bonus.upgrade = 1000; // nearly every drop comes a level higher
    const spilled = run(w, ticks(20)).flatMap((e) => (e.kind === "pulled" && e.machine < 0 ? [e] : []));
    // Once the tiles around it are full, the rest is thrown away (it stays "at" the spawner).
    const landed = spilled.filter((e) => e.to.x !== e.from.x || e.to.y !== e.from.y);
    expect(landed.length).toBeGreaterThan(0);
    for (const e of landed) expect(Math.max(Math.abs(e.to.x - (mid - 1)), Math.abs(e.to.y - (mid - 1)))).toBe(1);
  });

  it("spill onto a spawner's corners when the tiles straight beside it are taken, never further", () => {
    const w = world();
    w.currencies[0] = 100;
    for (const k of ["rock:0", "rock:1", "rock:2"]) w.discover(id(k));
    build(w, bench, at(0, -1));
    setBench(w, 0, id("rock:0"), id("rock:0"));
    // Every tile straight beside the pile but the bench taken.
    for (const t of reach(w, at(-1, -1))) if (w.free(t.x, t.y)) w.setItem(t.x, t.y, id("wood:3"));
    w.bonus.upgrade = 1000;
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
    setBench(w, 0, id("rock:0"), id("rock:0"));
    // Every free tile taken but one right of the bench, for its output.
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) if (w.free(x, y) && !(x === mid + 1 && y === mid - 1)) w.setItem(x, y, id("wood:3"));
    w.bonus.upgrade = 1; // every other drop comes a level higher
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
    setBench(w, 1, id("rock:0"), id("rock:0"));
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
    setBench(w, 1, id("rock:0"), id("rock:0"));
    // The digger makes one rock:0 a second: the first two go straight into the bench.
    const first = run(w, ticks(2)).filter((e) => e.kind === "made");
    expect(first).toMatchObject([
      { machine: 0, item: id("rock:0"), into: 1, container: -1, to: at(1, 2) },
      { machine: 0, item: id("rock:0"), into: 1, container: -1, to: at(1, 2) },
    ]);
    expect(w.itemAt(mid + 2, mid + 1)).toBe(-1); // nothing on the ground beside the digger
    // The bench (4 s) takes in one more run while it works; after that the digger's output lands beside it.
    expect(run(w, ticks(2)).filter((e) => e.kind === "made")).toMatchObject([{ machine: 0, into: 1 }, { machine: 0, into: 1 }]);
    expect(run(w, ticks(1)).filter((e) => e.kind === "made")).toMatchObject([{ machine: 0, into: -1, container: -1 }]);
    expect(run(w, ticks(4)).some((e) => e.kind === "made" && e.machine === 1 && e.item === id("rock:1"))).toBe(true);
  });

  it("change their merge any time, putting what they held on the free tiles beside them", () => {
    const w = withBench("rock:0", "rock:1", "rock:2", "rock:3");
    setBench(w, 0, id("rock:0"), id("rock:0"));
    w.setItem(mid - 2, mid, id("rock:0"));
    drag(w, at(-2, 0), at(0, 0));
    expect(setBench(w, 0, id("rock:1"), id("rock:1"))).toMatchObject({ kind: "bench", output: id("rock:2"), items: [id("rock:0")], to: [at(0, 1)], lost: 0 });
    expect(w.itemAt(mid, mid + 1)).toBe(id("rock:0"));
    expect(w.machines[0]!.buffer).toEqual([0]);
    expect(setBench(w, 0, -1, -1)).toMatchObject({ kind: "bench", output: -1, items: [] });
  });

  it("give back the inputs of a run in progress, and a finished run's output", () => {
    const w = withBench("rock:0", "rock:1", "rock:2", "rock:3");
    setBench(w, 0, id("rock:0"), id("rock:0"));
    w.machines[0]!.buffer[0] = 2;
    run(w, 1);
    expect(w.machines[0]!.progress).toBeGreaterThanOrEqual(0);
    expect(setBench(w, 0, id("rock:1"), id("rock:1"))).toMatchObject({ items: [id("rock:0"), id("rock:0")], lost: 0 });
    expect(w.machines[0]!.progress).toBe(-1);
    w.machines[0]!.progress = w.workTicks[w.machines[0]!.kind]!;
    expect(setBench(w, 0, -1, -1)).toMatchObject({ items: [id("rock:2")], lost: 0 });
  });

  it("put what they held further out when no tile beside them is free", () => {
    const w = withBench("rock:0", "rock:1", "rock:2", "rock:3");
    setBench(w, 0, id("rock:0"), id("rock:0"));
    for (const t of reach(w, at(0, 0))) if (w.free(t.x, t.y)) w.setItem(t.x, t.y, id("wood:3"));
    w.machines[0]!.buffer[0] = 2;
    const e = setBench(w, 0, id("rock:1"), id("rock:1"));
    expect(e).toMatchObject({ kind: "bench", items: [id("rock:0"), id("rock:0")], lost: 0 });
  });

  it("throw away what they held only when there is no room at all", () => {
    const w = withBench("rock:0", "rock:1", "rock:2", "rock:3");
    setBench(w, 0, id("rock:0"), id("rock:0"));
    for (let y = 0; y < MAP; y++) for (let x = 0; x < MAP; x++) if (w.free(x, y)) w.setItem(x, y, id("wood:3"));
    w.machines[0]!.buffer[0] = 2;
    expect(setBench(w, 0, id("rock:1"), id("rock:1"))).toMatchObject({ kind: "bench", items: [], lost: 2 });
    expect(w.machines[0]!.buffer).toEqual([0]);
  });

  it("keep what they hold when set to the merge they already make", () => {
    const w = withBench("rock:0", "rock:1", "rock:2");
    setBench(w, 0, id("rock:0"), id("rock:0"));
    w.machines[0]!.buffer[0] = 1;
    expect(setBench(w, 0, id("rock:0"), id("rock:0"))).toMatchObject({ kind: "bench", items: [], lost: 0 });
    expect(w.machines[0]!.buffer).toEqual([1]);
  });

  it("keep their merge through a save", () => {
    const w = withBench("rock:0", "rock:1", "rock:2");
    setBench(w, 0, id("rock:0"), id("rock:0"));
    w.machines[0]!.buffer[0] = 1;
    expect(w.toSave().machines[0]).toMatchObject({ kind: "bench", merge: "rock:0+rock:0", buffer: [1] });
    const again = World.fromSave(cat, w.toSave());
    expect(again.machines).toEqual(w.machines);
  });
});

describe("recipe hints", () => {
  it("offer a recipe whose ingredients the owned spawners reach", () => {
    const w = world();
    expect(nextHint(w, 0)?.key).toBe("rock:1+wood:1");
    expect(hintPrice(w, 0)).toBe(HINT_PER_LEVEL * 2);
  });

  it("need the currency, then reveal the recipe and price the next by its ingredients' levels", () => {
    const w = world();
    const price = hintPrice(w, 0);
    expect(buyHint(w, 0)).toMatchObject({ kind: "refused", reason: { why: "short" } });
    w.currencies[0] = 100;
    expect(buyHint(w, 0)).toEqual({ kind: "hint", recipe: "rock:1+wood:1", era: 0, cost: price });
    expect(w.currencies[0]).toBe(100 - price);
    expect(w.hints.has("rock:1+wood:1")).toBe(true);
    const next = nextHint(w, 0);
    expect(hintPrice(w, 0)).toBe(next ? Math.max(1, HINT_PER_LEVEL * (w.cat.level[next.a]! + w.cat.level[next.b]!)) : 0);
  });

  it("cost less with the hints perk, but at least 1", () => {
    const w = world();
    w.bonus.hints = 1;
    expect(hintPrice(w, 0)).toBe(Math.max(1, Math.round(HINT_PER_LEVEL)));
    w.bonus.hints = 100;
    expect(hintPrice(w, 0)).toBe(1);
  });

  it("count an item only once it has been made, not when its recipe was hinted", () => {
    const w = world();
    w.hints.add("rock:1+wood:1");
    // The quarry needs a tool, which no spawner drops.
    expect(nextHint(w, 0)).toBeNull();
    w.discover(id("tool:0"));
    expect(nextHint(w, 0)?.key).toBe("rock:3+tool:0");
  });

  it("skip recipes already made and eras not reached", () => {
    const w = world();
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

  it("tells a machine is starved of energy before its inputs are there, but not while it runs or before a workbench is set", () => {
    // The press and the bench, using energy.
    const powered = compile(TEST_ERAS.map((e, i) => (i > 0 ? e : { ...e, machines: e.machines!.map((m) => (m.id === "press" || m.id === "bench" ? { ...m, energy: 1 } : m)) })));
    const w = World.fromSave(powered, newState(1));
    w.discover(powered.itemId("rock:1")!);
    const press = w.addMachine(powered.machineId("press")!, mid + 1, mid + 1);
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

  it("reaches two machines touching each other from a 2 × 2 store, fed from one side", () => {
    // A 1 × 1 store never touches two machines that touch each other: its four neighbours are all one colour of the chessboard.
    const big = compile(TEST_ERAS.map((e) => ({ ...e, machines: e.machines?.map((m) => (m.id === "camp" ? { ...m, size: 2 } : m)) })));
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 100;
    w.discover(big.itemId("wood:0")!);
    w.setItem(mid - 3, mid - 3, big.itemId("rock:1")!); // the second eater's item cost
    w.setItem(mid - 3, mid - 2, big.itemId("rock:1")!);
    const kind = big.machineId("eater")!;
    build(w, kind, at(1, 1));
    build(w, kind, at(2, 1));
    build(w, big.machineId("camp")!, at(1, 2)); // covers (1..2, 2..3), below both eaters
    w.setItem(mid + 1, mid + 4, big.itemId("rock:2")!); // 2 energy, below the camp
    w.setItem(mid + 2, mid + 4, big.itemId("rock:2")!);
    const made = run(w, TICKS_PER_SECOND + PULL_TICKS * 2).filter((e) => e.kind === "made");
    expect(new Set(made.map((e) => (e.kind === "made" ? e.machine : -1)))).toEqual(new Set([0, 1]));
    expect(w.itemAt(mid + 1, mid + 4)).toBe(-1);
    expect(w.itemAt(mid + 2, mid + 4)).toBe(-1);
  });

  it("perks: fuel gives more energy, stores hold more", () => {
    const w = setup(0);
    w.bonus.fuel = 0.5;
    w.bonus.store = 1;
    expect(w.fuelEnergy(id("rock:2"))).toBe(6);
    expect(w.storeCap({ kind: camp, level: 0 })).toBe(8);
    w.setItem(mid, mid + 3, id("rock:2"));
    drag(w, at(0, 3), at(2, 1));
    expect(w.machines[1]!.energy).toBe(6);
    // Below the old capacity of 4 it would be full; now it still takes fuel.
    w.setItem(mid, mid + 3, id("rock:1"));
    expect(drag(w, at(0, 3), at(2, 1))).toMatchObject({ kind: "fed" });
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
    buildContainer(w, cat.containerId("box")!, at(-3, 3));
    w.containers[0]!.item = id("rock:1");
    w.containers[0]!.count = 1;
    w.setItem(mid - 4, mid - 4, id("rock:1"));
    w.setItem(mid + 3, mid + 3, id("rock:1"));
    expect(itemsHeld(w, id("rock:1"))).toBe(3);
    const before = w.currencies[0]!;
    const price = machinePrice(w, eater);
    expect(build(w, eater, at(2, 2)).kind).toBe("built");
    expect(w.currencies[0]).toBe(before - price);
    expect(w.containers[0]).toMatchObject({ count: 0, item: -1 });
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
    if (boxAt) buildContainer(w, box, at(...boxAt));
    return w;
  }
  const run = (w: World, n: number) => {
    const out = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };

  it("are bought for rising prices onto a free owned tile", () => {
    const w = world();
    w.currencies[0] = 10;
    expect(buildContainer(w, box, at(0, 0))).toMatchObject({ kind: "placed", cost: 4 });
    expect(w.containerAt(mid, mid)).toBe(0);
    expect(w.machineAt(mid, mid)).toBe(-1);
    expect(w.spawnerAt(mid, mid)).toBe(-1);
    expect(containerPrice(w, box)).toBe(Math.round(4 * MACHINE_PRICE_GROWTH));
    expect(buildContainer(w, box, at(0, 0)).kind).toBe("none"); // taken
    expect(buildContainer(w, box, at(-5, 0)).kind).toBe("none"); // not owned
  });

  it("take dropped items of one kind up to their capacity, and give them back one per tap", () => {
    const w = withItems([[1, 0, "rock:0"], [2, 0, "rock:0"], [3, 0, "wood:0"], [1, 1, "rock:0"]]);
    w.currencies[0] = 10;
    buildContainer(w, box, at(0, 0));
    expect(dropKind(w, at(1, 0), at(0, 0))).toBe("store");
    expect(drag(w, at(1, 0), at(0, 0))).toMatchObject({ kind: "stored", item: id("rock:0") });
    expect(dropKind(w, at(3, 0), at(0, 0))).toBe("none"); // another kind
    drag(w, at(2, 0), at(0, 0));
    expect(dropKind(w, at(1, 1), at(0, 0))).toBe("none"); // full
    expect(w.containers[0]).toMatchObject({ item: id("rock:0"), count: 2 });
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "taken", item: id("rock:0") });
    tap(w, at(0, 0));
    expect(w.containers[0]).toMatchObject({ item: -1, count: 0 });
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "refused", reason: { why: "empty", refills: false } });
    // Empty, it takes any kind again.
    expect(drag(w, at(3, 0), at(0, 0)).kind).toBe("stored");
  });

  it("give items out only onto the 8 tiles touching them, corners last", () => {
    const w = withItems([[1, 0, "rock:0"], [2, 0, "rock:0"]]);
    w.currencies[0] = 10;
    buildContainer(w, box, at(0, 0));
    drag(w, at(1, 0), at(0, 0));
    drag(w, at(2, 0), at(0, 0));
    for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, -1]] as const) w.setItem(mid + dx, mid + dy, id("wood:3"));
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "taken", to: at(-1, 1) });
    for (const [dx, dy] of [[1, 1], [-1, -1], [1, -1]] as const) w.setItem(mid + dx, mid + dy, id("wood:3"));
    // All 8 taken: nothing comes out, though there is free land further away.
    expect(tap(w, at(0, 0))).toMatchObject({ kind: "refused", reason: { why: "full" } });
    expect(w.containers[0]!.count).toBe(1);
  });

  it("move with what they hold", () => {
    const w = withItems([[1, 0, "rock:0"]]);
    w.currencies[0] = 10;
    buildContainer(w, box, at(0, 0));
    drag(w, at(1, 0), at(0, 0));
    expect(drag(w, at(0, 0), at(2, 2)).kind).toBe("move");
    expect(w.containerAt(mid + 2, mid + 2)).toBe(0);
    expect(w.containers[0]!.count).toBe(1);
    expect(w.cell(mid, mid)).toBe(0);
  });

  it("may be bigger than a tile: the whole footprint is the container", () => {
    const big = compile(TEST_ERAS.map((e) => ({ ...e, containers: e.containers?.map((c) => (c.made ? c : { ...c, size: 2 })) })));
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 1000;
    w.setItem(mid + 3, mid, big.itemId("rock:0")!);
    const kind = big.containerId("box")!;
    expect(buyNear(w, { type: "container", kind }, { x: mid + 1, y: mid + 1 })).toMatchObject({ kind: "placed", at: at(0, 0) });
    for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) expect(w.containerAt(mid + dx, mid + dy)).toBe(0);
    expect(w.structure(mid + 1, mid + 1)).toMatchObject({ type: "container", size: 2, x: mid, y: mid });
    expect(drag(w, at(3, 0), at(1, 1))).toMatchObject({ kind: "stored" });
    // A tap anywhere on it gives out onto the tiles touching its footprint, the row below first.
    expect(tap(w, at(1, 0))).toMatchObject({ kind: "taken", to: at(0, 2) });
    expect(canPlaceContainer(w, kind, at(1, 1))).toBe(false);
    expect(drag(w, at(0, 0), at(2, 2)).kind).toBe("move");
    expect(w.cell(mid, mid)).toBe(0);
    expect(w.containerAt(mid + 3, mid + 3)).toBe(0);
    const again = World.fromSave(big, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.containerAt(mid + 3, mid + 3)).toBe(0);
    expect(sellAt(again, at(2, 2)).kind).toBe("dismantled");
    expect(again.containerAt(mid + 3, mid + 3)).toBe(-1);
  });

  it("sell all they hold at once", () => {
    const w = withItems([[1, 0, "rock:2"], [2, 0, "rock:2"]]);
    w.currencies[0] = 4;
    buildContainer(w, box, at(0, 0));
    drag(w, at(1, 0), at(0, 0));
    drag(w, at(2, 0), at(0, 0));
    expect(sellContainer(w, 0)).toMatchObject({ kind: "sold", count: 2, amount: 2 * cat.price[id("rock:2")]! });
    expect(w.currencies[0]).toBe(2 * cat.price[id("rock:2")]!);
    expect(w.containers[0]!.count).toBe(0);
    expect(sellContainer(w, 0).kind).toBe("none");
  });

  it("double what they hold with each upgrade, for doubling prices, up to their limit", () => {
    const w = world();
    w.currencies[0] = 100;
    buildContainer(w, box, at(0, 0));
    expect(w.capacity(0)).toBe(2);
    expect(upgradePrice(w, 0)).toBe(6);
    expect(upgradeContainer(w, 0)).toMatchObject({ kind: "upgraded", cost: 6 });
    expect(w.capacity(0)).toBe(4);
    expect(upgradePrice(w, 0)).toBe(12);
    upgradeContainer(w, 0);
    expect(w.capacity(0)).toBe(8);
    expect(upgradePrice(w, 0)).toBe(0);
    expect(upgradeContainer(w, 0).kind).toBe("none");
    expect(w.currencies[0]).toBe(100 - 4 - 6 - 12);
  });

  it("catch a machine's output next to it, and stop the machine when full", () => {
    // The digger at (-4, 2) drops below itself first: (-4, 3).
    const w = setup([-3, 2]);
    const made = run(w, 3 * TICKS_PER_SECOND).filter((e) => e.kind === "made");
    expect(made).toHaveLength(2);
    expect(made[0]).toMatchObject({ container: 0, to: at(-3, 2) });
    expect(w.containers[0]).toMatchObject({ item: id("rock:0"), count: 2 });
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
    buildContainer(w, box, at(-4, 3));
    expect(made(w)).toMatchObject({ container: 1, to: at(-4, 3) });
    // Started on the right, it stays there after one is added below, until full.
    const v = setup([-3, 2]);
    expect(made(v)).toMatchObject({ to: at(-3, 2) });
    buildContainer(v, box, at(-4, 3));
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
    buildContainer(w, box, at(-3, 2));
    drag(w, at(0, 0), at(-3, 2));
    const made = run(w, TICKS_PER_SECOND).filter((e) => e.kind === "made");
    expect(made[0]).toMatchObject({ container: -1, to: at(-4, 3) });
  });

  it("feed a machine next to them", () => {
    const w = world();
    w.currencies[0] = 1000;
    w.discover(id("tool:1"));
    const press = cat.machineId("press")!;
    build(w, press, at(-4, 0));
    buildContainer(w, box, at(-2, 0));
    w.setItem(mid, mid + 3, id("rock:1"));
    drag(w, { x: mid, y: mid + 3 }, at(-2, 0));
    run(w, PULL_TICKS * 2);
    expect(w.machines[0]!.buffer[0]).toBe(1);
    expect(w.containers[0]!.count).toBe(0);
  });

  it("survive a save", () => {
    const w = setup([-3, 2]);
    upgradeContainer(w, 0);
    run(w, 2 * TICKS_PER_SECOND);
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.toSave()).toEqual(w.toSave());
    expect(again.containers[0]).toMatchObject({ level: 1, count: 2, item: id("rock:0") });
    expect(again.containerAt(mid - 3, mid + 2)).toBe(0);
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

  it("sells a bought spawner for half of what buying it again costs (its plan at what it sells for)", () => {
    const w = world();
    raiseQuarry(w, 1, 0);
    raiseQuarry(w, 3, 0);
    expect(w.spawners).toHaveLength(3);
    const half = Math.floor((Math.round(cat.spawners[quarry]!.price * MACHINE_PRICE_GROWTH) + salePrice(w, quarryPlan)) * SELL_BACK);
    expect(half).toBeGreaterThan(0);
    const before = w.currencies[0]!;
    expect(refund(w, at(1, 0))).toEqual({ money: [half, 0], items: [] });
    expect(sellAt(w, at(1, 0))).toMatchObject({ kind: "dismantled", at: at(1, 0), key: "quarry", items: [] });
    expect(w.currencies[0]).toBe(before + half);
    expect(w.spawnerAt(mid + 1, mid)).toBe(-1);
    expect(w.free(mid + 1, mid)).toBe(true);
    // The spawner after it keeps its tile under its new index, and still drops.
    expect(w.spawnerAt(mid + 3, mid)).toBe(1);
    expect(tap(w, at(3, 0))).toMatchObject({ kind: "spawn", item: id("rock:1") });
    // The world still saves and loads the same.
    expect(World.fromSave(cat, w.toSave()).toSave()).toEqual(w.toSave());
  });

  it("takes a start spawner off for nothing and keeps its stock for when it is put back", () => {
    const w = world();
    const pile = cat.spawnerId("pile")!;
    w.spawners[0]!.stock = 1;
    w.spawners[0]!.timer = 7;
    expect(refund(w, at(-1, -1))).toEqual({ money: [0, 0], items: [] });
    const before = w.currencies[0]!;
    expect(sellAt(w, at(-1, -1))).toMatchObject({ kind: "dismantled", key: "pile", money: [0, 0] });
    expect(w.currencies[0]).toBe(before);
    expect(w.spawners).toHaveLength(0);
    // Saved while off the map.
    const again = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect(again.parked.get(pile)).toEqual({ stock: 1, timer: 7 });
    // Back for free, at most one, with the stock it left with.
    expect(spawnerUnlocked(again, pile)).toBe(true);
    expect(spawnerCost(again, pile)).toEqual(costIn(again, 0, 0));
    expect(buildSpawner(again, pile, at(2, 2))).toMatchObject({ kind: "raised", spawner: pile, cost: 0 });
    expect(again.spawners[0]).toMatchObject({ x: mid + 2, y: mid + 2, stock: 1, timer: 7 });
    expect(again.parked.size).toBe(0);
    expect(spawnerPlaced(again, pile)).toBe(true);
    expect(buildSpawner(again, pile, at(3, 2))).toMatchObject({ kind: "refused", reason: { why: "one" } });
    expect(buyNear(again, { type: "spawner", kind: pile }, at(0, 0))).toMatchObject({ kind: "refused", reason: { why: "one" } });
  });

  it("takes a start spawner off once a bought spawner stands for every chain it drops, and only then", () => {
    // The Pile drops rock and wood; the Quarry drops rock, a Wood lot (made like the Quarry) wood.
    const big = compile(
      TEST_ERAS.map((e, i) =>
        i > 0
          ? e
          : {
              ...e,
              recipes: [...e.recipes, { a: "wood:3", b: "tool:0", out: "spawner:woodlot" }],
              spawners: [...e.spawners, { id: "woodlot", name: e.name, plan: e.name, spawns: [{ item: "wood:1", weight: 1 }], stock: 6, refill: 1 }],
            },
      ),
    );
    const [p, q, l] = (["pile", "quarry", "woodlot"] as const).map((k) => big.spawnerId(k)!);
    expect(big.spawners[p!]!.outgrownBy).toEqual([[q], [l]]);
    expect(cat.spawners[cat.spawnerId("pile")!]!.outgrownBy).toEqual([]); // no bought spawner drops wood
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 1000;
    for (const s of [q!, l!]) w.discover(big.spawners[s]!.plan);
    w.spawners[0]!.stock = 2;
    // One plan of each to pay with.
    const plans = () => [q!, l!].forEach((s, i) => w.setItem(mid + 3, mid + 3 - i, big.spawners[s]!.plan));
    plans();
    expect(buildSpawner(w, q!, at(1, 0))).toMatchObject({ kind: "raised", retired: [] });
    expect(w.spawnerAt(mid - 1, mid - 1)).toBe(0);
    expect(buildSpawner(w, l!, at(2, 0))).toMatchObject({ kind: "raised", retired: [{ at: at(-1, -1), spawner: p }] });
    expect(w.spawners.map((s) => s.kind)).toEqual([q, l]);
    expect(w.parked.get(p!)?.stock).toBe(2);
    // Put back, it stays until another spawner that outgrows it is bought.
    expect(buildSpawner(w, p!, at(-1, -1))).toMatchObject({ kind: "raised", retired: [] });
    plans();
    expect(buildSpawner(w, q!, at(1, 1))).toMatchObject({ kind: "raised", retired: [{ spawner: p }] });
    expect(w.parked.has(p!)).toBe(true);
  });

  it("buys a spawner with its plan and money, the price growing with each one owned and falling again when one is sold", () => {
    const w = world();
    const base = cat.spawners[quarry]!.price;
    expect(buildSpawner(w, quarry, at(1, 0)).kind).toBe("none"); // no plan made yet
    w.discover(quarryPlan);
    expect(spawnerCost(w, quarry)).toEqual(costIn(w, 0, base, [{ item: quarryPlan, count: 1 }]));
    w.currencies[0] = base;
    expect(buildSpawner(w, quarry, at(1, 0))).toMatchObject({ kind: "refused", reason: { why: "short" } });
    w.setItem(mid + 3, mid + 3, quarryPlan);
    expect(buildSpawner(w, quarry, at(1, 0))).toMatchObject({ kind: "raised", at: at(1, 0), spawner: quarry, cost: base });
    expect(w.currencies[0]).toBe(0);
    expect(itemsHeld(w, quarryPlan)).toBe(0);
    expect(w.spawners[1]).toMatchObject({ kind: quarry, stock: 6 }); // comes full
    expect(spawnerPrice(w, quarry)).toBe(Math.round(base * MACHINE_PRICE_GROWTH));
    sellAt(w, at(1, 0));
    expect(spawnerPrice(w, quarry)).toBe(base);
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
    expect(sellAt(w, at(-1, -2))).toMatchObject({ kind: "dismantled", at: at(-2, -3), key: "press", size: 2, items: [] });
    expect(w.currencies[0]).toBe(before + Math.floor(pressPrice * SELL_BACK) + 2 * salePrice(w, id("rock:1")));
    expect(w.machineAt(mid - 2, mid - 3)).toBe(-1);
    expect(w.free(mid - 1, mid - 2)).toBe(true);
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

  it("sells a container for half its price and upgrades, and what it holds in full", () => {
    const w = world();
    w.currencies[0] = 1000;
    buildContainer(w, box, at(0, 0));
    upgradeContainer(w, 0);
    upgradeContainer(w, 0);
    w.containers[0]!.item = id("rock:2");
    w.containers[0]!.count = 3;
    const before = w.currencies[0]!;
    const cost = 4 + 6 + 12;
    expect(refund(w, at(0, 0))).toEqual({ money: [Math.floor(cost * SELL_BACK) + 3 * salePrice(w, id("rock:2")), 0], items: [] });
    expect(sellAt(w, at(0, 0))).toMatchObject({ kind: "dismantled", key: "box" });
    expect(w.currencies[0]).toBe(before + Math.floor(cost * SELL_BACK) + 3 * salePrice(w, id("rock:2")));
    expect(w.containers).toHaveLength(0);
    expect(w.free(mid, mid)).toBe(true);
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
    raiseQuarry(w, 1, 0);
    w.currencies[0] = 1000;
    w.discover(id("wood:0"));
    build(w, eater, at(-3, 2));
    buildContainer(w, box, at(2, 2));
    return w;
  }

  it("keeps a locked spawner, machine or container from moving or being sold until unlocked", () => {
    const w = setup();
    for (const t of [at(1, 0), at(-3, 2), at(2, 2)]) {
      expect(setLocked(w, t, true)).toEqual({ kind: "locked", at: t, locked: true });
      expect(w.lockedAt(t.x, t.y)).toBe(true);
      expect(dropKind(w, t, at(3, -3))).toBe("none");
      expect(drag(w, t, at(3, -3)).kind).toBe("none");
      expect(sellAt(w, t)).toMatchObject({ kind: "refused", reason: { why: "locked" } });
      // Its price still shows, for the panel.
      expect(refund(w, t)).not.toBeNull();
    }
    expect(w.spawners).toHaveLength(2);
    expect(w.machines).toHaveLength(1);
    expect(w.containers).toHaveLength(1);
    expect(setLocked(w, at(1, 0), false)).toMatchObject({ kind: "locked", locked: false });
    expect(drag(w, at(1, 0), at(3, -3)).kind).toBe("move");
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
    // Any tile of a bigger machine locks all of it.
    setLocked(w, at(-1, -2), true);
    setLocked(w, at(2, 2), true);
    expect(w.lockedAt(mid - 2, mid - 3)).toBe(true);
    const s = w.toSave();
    expect(s.machines.map((m) => m.locked)).toEqual([undefined, true]);
    expect(s.containers[0]!.locked).toBe(true);
    expect(s.spawners.every((sp) => !("locked" in sp))).toBe(true);
    const again = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(s)))!);
    expect(again.toSave()).toEqual(s);
    expect(again.lockedAt(mid - 1, mid - 2)).toBe(true);
    expect(again.lockedAt(mid - 3, mid + 2)).toBe(false);
  });
});

describe("skipping quiet ticks", () => {
  /** A small factory: a workbench pulling from the pile, a digger into a box that a second workbench empties, a digger onto the land, an eater on a camp with fuel lying by. */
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
      buildContainer(w, cat.containerId("box")!, at(-4, 3)),
      build(w, bench, at(-3, 3)),
      build(w, digger, at(2, -3)),
      build(w, cat.machineId("eater")!, at(1, 2)),
      build(w, cat.machineId("camp")!, at(2, 2)),
      setBench(w, 0, id("rock:0"), id("rock:0")),
      setBench(w, 2, id("rock:0"), id("rock:0")),
    ];
    expect(built.map((e) => e.kind)).not.toContain("none");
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
    expect(quietTicks(w)).toBe(w.refillTicks[w.spawners[0]!.kind]! - w.spawners[0]!.timer);
  });
});

describe("carts", () => {
  // Era one with a cart: 2 tiles a second (10 ticks a tile), 3 tiles ahead, 1 energy a trip.
  const big = compile(
    TEST_ERAS.map((e, i) =>
      i > 0 ? e : { ...e, machines: [...(e.machines ?? []), { id: "cart", name: e.name, inputs: [], cart: { range: 3 }, time: 0.5, energy: 1, price: 1 }] },
    ),
  );
  const cart = big.machineId("cart")!;
  const box = big.containerId("box")!;
  const camp = big.machineId("camp")!;
  const rock = (l: number) => big.itemId(`rock:${l}`)!;
  const run = (w: World, n: number) => {
    const out: GameEvent[] = [];
    for (let i = 0; i < n; i++) out.push(...step(w));
    return out;
  };
  /**
   * A box at (2, -3) holding two rock:0, a cart below it at (2, -2) facing
   * down, a camp with energy to its left at (1, -2), and a second box
   * `dist` tiles ahead of the cart.
   */
  function setup(dist = 3): World {
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 1000;
    buildContainer(w, box, at(2, -3));
    w.containers[0]!.item = rock(0);
    w.containers[0]!.count = 2;
    build(w, cart, at(2, -2));
    build(w, camp, at(1, -2));
    w.machines[1]!.energy = 4;
    buildContainer(w, box, at(2, -2 + dist));
    return w;
  }

  it("bring one item at a time from the container behind to a structure ahead, and drive back", () => {
    const w = setup();
    const events = run(w, PULL_TICKS);
    expect(events).toContainEqual(expect.objectContaining({ kind: "pulled", item: rock(0), machine: 0 }));
    expect(w.machines[0]).toMatchObject({ load: rock(0), dist: 3 });
    expect(w.machines[1]!.energy).toBe(3);
    expect(machineStatus(w, 0)).toBe("working");
    // 3 tiles at 10 ticks: there after 30 ticks.
    const made = run(w, 30).filter((e) => e.kind === "made");
    expect(made).toEqual([expect.objectContaining({ item: rock(0), container: 1, to: at(2, 1) })]);
    expect(w.containers[1]).toMatchObject({ item: rock(0), count: 1 });
    // And back again before the next trip.
    run(w, 30);
    expect(w.machines[0]!.progress).toBe(-1);
    run(w, PULL_TICKS + 60);
    expect(w.containers[1]!.count).toBe(2);
    expect(w.containers[0]!.count).toBe(0);
    expect(machineStatus(w, 0)).toBe("waiting");
  });

  it("only set off when the end of the way takes the item, and with energy", () => {
    const w = setup();
    w.containers[1]!.item = rock(1);
    w.containers[1]!.count = 1;
    run(w, PULL_TICKS * 2);
    expect(w.machines[0]!.progress).toBe(-1);
    expect(w.containers[0]!.count).toBe(2);
    w.containers[1]!.count = 0;
    w.machines[1]!.energy = 0;
    run(w, PULL_TICKS * 2);
    expect(machineStatus(w, 0)).toBe("noEnergy");
    w.machines[1]!.energy = 1;
    run(w, PULL_TICKS);
    expect(w.machines[0]!.load).toBe(rock(0));
  });

  it("feed a machine ahead and wait at the end until it has room", () => {
    const w = World.fromSave(big, newState(1));
    w.currencies[0] = 1000;
    w.discover(rock(1));
    w.discover(big.itemId("tool:1")!);
    buildContainer(w, box, at(2, -3));
    w.containers[0]!.item = rock(1);
    w.containers[0]!.count = 2;
    build(w, cart, at(2, -2));
    build(w, camp, at(1, -2));
    w.machines[1]!.energy = 9;
    build(w, big.machineId("press")!, at(2, 0)); // takes 2 rock:1 + 1 wood:1 a run, holds 2 runs
    const press = w.machines[2]!;
    press.buffer[0] = 3;
    run(w, PULL_TICKS + 20);
    expect(press.buffer[0]).toBe(4);
    // Full: it stays home until there is room.
    run(w, PULL_TICKS + 40);
    expect(w.machines[0]!.progress).toBe(-1);
    press.buffer[0] = 3;
    run(w, PULL_TICKS);
    expect(w.machines[0]!.load).toBe(rock(1));
    // Full again while it is on its way: it waits at the end.
    press.buffer[0] = 4;
    run(w, 20);
    expect(machineStatus(w, 0)).toBe("blocked");
    expect(quietTicks(w)).toBe(Infinity);
    press.buffer[0] = 0;
    run(w, 1);
    expect(press.buffer[0]).toBe(1);
  });

  it("ignore items lying in the way, but not land the player doesn't own", () => {
    const w = setup();
    w.setItem(mid + 2, mid - 1, rock(3));
    run(w, PULL_TICKS);
    expect(w.machines[0]!.dist).toBe(3);
    const far = setup(4); // beyond its range
    run(far, PULL_TICKS * 3);
    expect(far.machines[0]!.progress).toBe(-1);
  });

  it("turn a quarter clockwise, only while home, and show their way as reach", () => {
    const w = setup();
    expect(reach(w, at(2, -2))).toEqual(expect.arrayContaining([at(2, 0), at(2, 1)]));
    expect(turnCart(w, at(2, -2))).toMatchObject({ kind: "turned", dir: 2 });
    expect(turnCart(w, at(2, -2))).toMatchObject({ dir: 3 });
    expect(turnCart(w, at(2, -2))).toMatchObject({ dir: 1 });
    expect(turnCart(w, at(2, -2))).toMatchObject({ dir: 0 });
    run(w, PULL_TICKS);
    expect(turnCart(w, at(2, -2))).toMatchObject({ kind: "refused", reason: { why: "busy" } });
  });

  it("skip quiet ticks to the same world as stepping, and survive a save mid-trip", () => {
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
    run(w, PULL_TICKS + 12);
    const again = World.fromSave(big, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.machines[0]).toMatchObject({ load: rock(0), dist: 3, progress: w.machines[0]!.progress, dir: 0 });
    expect(refund(again, at(2, -2))!.money[0]).toBeGreaterThanOrEqual(salePrice(again, rock(0)));
  });
});

describe("belts", () => {
  // Era one with belts: 2 tiles a second (10 ticks a tile), 2 coins each.
  const big = compile(
    TEST_ERAS.map((e, i) =>
      i > 0 ? e : { ...e, machines: [...(e.machines ?? []), { id: "belt", name: e.name, inputs: [], belt: true, time: 0.5, price: 2, items: [{ item: "rock:1", count: 1 }] }] },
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
    buildContainer(w, box, at(0, -3));
    w.containers[0]!.item = rock(0);
    w.containers[0]!.count = 2;
    lay(w, 0, at(0, -2), at(0, -1), at(0, 0));
    if (end) buildContainer(w, box, at(0, 1));
    return w;
  }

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
    expect(w.containers[1]).toMatchObject({ item: rock(0), count: 2 });
    expect(w.containers[0]!.count).toBe(0);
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
    expect(turnCart(w, at(0, -2))).toMatchObject({ kind: "turned", dir: 2 });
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
    turnCart(w, at(0, -1));
    const again = World.fromSave(big, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.machines[0]).toMatchObject({ load: rock(0), progress: w.machines[0]!.progress, dir: 0 });
    expect(again.machines[1]).toMatchObject({ load: -1, progress: -1, dir: 2 });
  });
});

describe("foundations", () => {
  const late = cat.machineId("late")!;
  const floor = id("clay:2");
  /** A world in era two with `n` floor items lying in the top-left corner of the land, and coins for machines. */
  function eraTwo(n: number): World {
    const w = world();
    w.era = 1;
    w.discover(id("rock:0"));
    w.discover(id("rock:1"));
    w.currencies[1] = 1000;
    for (let i = 0; i < n; i++) w.setItem(mid - 4 + i, mid - 4, floor);
    return w;
  }

  it("come with the era that brings one, and its machines and later ones stand on it", () => {
    expect(cat.foundation).toEqual([-1, floor]);
    expect(cat.machines[late]!.ground).toBe(1);
    expect(cat.machines[cat.machineId("digger")!]!.ground).toBe(-1);
    const w = world();
    expect(foundationEra(w)).toBe(-1);
    expect(layFoundation(w, at(0, 0))).toEqual({ kind: "none" });
    w.era = 1;
    expect(foundationEra(w)).toBe(1);
  });

  it("are laid tile by tile for one item each, under whatever is there", () => {
    const w = eraTwo(1);
    w.setItem(mid, mid, id("rock:0"));
    expect(layFoundation(w, at(1, 1))).toEqual({ kind: "ground", at: at(1, 1), era: 1, item: -1, to: null });
    expect(w.groundAt(mid + 1, mid + 1)).toBe(1);
    expect(itemsHeld(w, floor)).toBe(0);
    // Laid already, and nothing left to pay with.
    expect(layFoundation(w, at(1, 1))).toEqual({ kind: "none" });
    expect(layFoundation(w, at(0, 0))).toMatchObject({ kind: "refused", reason: { why: "short", short: { item: { item: floor } } } });
    // Not on wild land.
    w.setItem(mid - 4, mid - 4, floor);
    expect(layFoundation(w, at(10, 0))).toEqual({ kind: "none" });
    // Under an item, which stays.
    expect(layFoundation(w, at(0, 0)).kind).toBe("ground");
    expect(w.itemAt(mid, mid)).toBe(id("rock:0"));
  });

  it("must lie under the machines that need them, to build or move them there", () => {
    const w = eraTwo(1);
    expect(canBuild(w, late, at(1, 1))).toBe(false);
    expect(buyNear(w, { type: "machine", kind: late }, { x: mid, y: mid })).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
    layFoundation(w, at(1, 1));
    expect(canBuild(w, late, at(1, 1))).toBe(true);
    expect(buyNear(w, { type: "machine", kind: late }, { x: mid, y: mid })).toMatchObject({ kind: "built", at: at(1, 1) });
    // Older machines stand anywhere.
    expect(canBuild(w, cat.machineId("digger")!, at(2, 2))).toBe(true);
    // Off its floor it can't go, and says why; onto another floor tile it can.
    expect(dropKind(w, at(1, 1), at(2, 1))).toBe("none");
    expect(drag(w, at(1, 1), at(2, 1))).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
    w.setItem(mid - 4, mid - 4, floor);
    layFoundation(w, at(2, 1));
    expect(drag(w, at(1, 1), at(2, 1)).kind).toBe("move");
  });

  it("keep a machine from trading places with one that would leave its floor", () => {
    const w = eraTwo(1);
    layFoundation(w, at(1, 1));
    build(w, late, at(1, 1));
    w.currencies[0] = 1000;
    build(w, cat.machineId("digger")!, at(2, 2));
    // The digger may go anywhere, but the late machine can't go where it stood.
    expect(dropKind(w, at(2, 2), at(1, 1))).toBe("none");
    expect(drag(w, at(2, 2), at(1, 1))).toMatchObject({ kind: "refused", reason: { why: "foundation", era: 1 } });
  });

  it("come off for their item one level down, but not from under a machine that needs them", () => {
    const w = eraTwo(2);
    layFoundation(w, at(1, 1));
    layFoundation(w, at(2, 2));
    build(w, late, at(1, 1));
    expect(removeFoundation(w, at(1, 1))).toMatchObject({ kind: "refused", reason: { why: "standing" } });
    expect(removeFoundation(w, at(3, 3))).toEqual({ kind: "none" });
    // On the tile itself when it is free, else beside it.
    expect(removeFoundation(w, at(2, 2))).toEqual({ kind: "ground", at: at(2, 2), era: -1, item: id("clay:1"), to: at(2, 2) });
    expect(w.groundAt(mid + 2, mid + 2)).toBe(-1);
    expect(w.itemAt(mid + 2, mid + 2)).toBe(id("clay:1"));
    w.setItem(mid - 4, mid - 4, floor);
    layFoundation(w, at(2, 2));
    const e = removeFoundation(w, at(2, 2));
    expect(e).toMatchObject({ kind: "ground", era: -1, item: id("clay:1") });
    expect(e.kind === "ground" && e.to).not.toEqual(at(2, 2));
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

  it("open a machine with its plan, which pays for the first one; more cost money and items", () => {
    const w = eraTwo();
    const kiln = cat.machineId("kiln")!;
    expect(machineUnlocked(w, kiln)).toBe(false);
    w.setItem(mid + 2, mid + 2, id("plan:kiln"));
    w.discover(id("plan:kiln"));
    expect(machineUnlocked(w, kiln)).toBe(true);
    expect(machineCost(w, kiln)).toMatchObject({ items: [{ item: id("plan:kiln"), count: 1 }] });
    expect(machineCost(w, kiln).money.every((m) => m === 0)).toBe(true);
    expect(build(w, kiln, at(0, 1)).kind).toBe("built");
    expect(w.itemAt(mid + 2, mid + 2)).toBe(-1); // the plan is used up
    expect(machineCost(w, kiln)).toMatchObject({ items: [{ item: id("clay:3"), count: 1 }] });
    expect(machineCost(w, kiln).money[1]).toBe(Math.round(7 * MACHINE_PRICE_GROWTH));
  });

  it("never boost a spawner that drops fuel, so a camp can't run on its own boost", () => {
    const w = eraTwo();
    // The pile drops rock, the fuel of era one.
    const pile = w.addSpawner(cat.spawnerId("pile")!, mid, mid, 0, 0);
    w.machines[w.addMachine(cat.machineId("brazier")!, mid + 1, mid)]!.energy = 6;
    expect(boostStore(w, w.spawners[pile]!)).toBe(-1);
    const ticks = w.refillTicks[cat.spawnerId("pile")!]!;
    run(w, ticks);
    expect(w.spawners[pile]!.stock).toBe(1);
  });

  it("give the plan back when the last machine of its kind is sold", () => {
    const w = eraTwo();
    const kiln = cat.machineId("kiln")!;
    w.setItem(mid + 2, mid + 2, id("plan:kiln"));
    w.discover(id("plan:kiln"));
    expect(build(w, kiln, at(0, 1)).kind).toBe("built");
    w.currencies[1] = 100;
    w.setItem(mid + 2, mid + 2, id("clay:3"));
    expect(build(w, kiln, at(-2, 1)).kind).toBe("built");
    // The second sells like any machine; the last gives its plan back.
    expect(refund(w, at(-2, 1))!.items.some((c) => c.item === id("plan:kiln"))).toBe(false);
    sellAt(w, at(-2, 1));
    expect(refund(w, at(0, 1))).toMatchObject({ items: [{ item: id("plan:kiln"), count: 1 }] });
    const sold = sellAt(w, at(0, 1));
    expect(sold.kind).toBe("dismantled");
    expect(w.cells.includes(id("plan:kiln") + 1)).toBe(true);
  });

  it("make a spawner touching a store with energy refill twice as fast, using energy per item", () => {
    const slow = eraTwo();
    const fast = eraTwo();
    for (const w of [slow, fast]) {
      w.discover(id("rock:0"));
      w.addSpawner(cat.spawnerId("pit")!, mid, mid, 0, 0);
    }
    fast.machines[fast.addMachine(cat.machineId("brazier")!, mid + 1, mid)]!.energy = 2;
    const ticks = slow.refillTicks[cat.spawnerId("pit")!]!;
    run(slow, ticks * 2);
    run(fast, ticks * 2);
    const pit = (w: World) => w.spawners.find((s) => s.x === mid && s.y === mid)!;
    expect(pit(slow).stock).toBe(2);
    // Twice as fast while the energy lasts (one per item), then as usual.
    expect(fast.machines[0]!.energy).toBe(0);
    expect(pit(fast).stock).toBe(3);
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

  it("count a goal machine's runs in a row, make the goal after enough, and start over after a long wait", () => {
    const w = eraTwo();
    w.discover(id("rock:0"));
    const yard = w.addMachine(cat.machineId("yard")!, mid, mid);
    const m = w.machines[yard]!;
    const feed = () => (m.buffer = m.buffer.map((_, i) => m.counts[i]!));
    const second = TICKS_PER_SECOND;
    feed();
    let events = run(w, second + 1);
    expect(events).toContainEqual({ kind: "ran", machine: yard, streak: 1 });
    // Waiting longer than 2 s for inputs starts the count over.
    run(w, 3 * second);
    expect(m.streak).toBe(0);
    for (let i = 0; i < 3; i++) {
      feed();
      events = run(w, second + 1);
    }
    expect(events.some((e) => e.kind === "made" && e.item === id("goal:yard"))).toBe(true);
    expect(w.discovered[id("goal:yard")]).toBe(1);
    expect(m.streak).toBe(0);
  });

  it("keep a goal machine's count in a save", () => {
    const w = eraTwo();
    w.discover(id("rock:0"));
    const m = w.machines[w.addMachine(cat.machineId("yard")!, mid, mid)]!;
    m.streak = 2;
    m.idle = 5;
    const back = World.fromSave(cat, w.toSave());
    expect([back.machines[0]!.streak, back.machines[0]!.idle]).toEqual([2, 5]);
  });
});
