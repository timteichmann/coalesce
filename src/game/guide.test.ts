// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState, parseState } from "../core/state.ts";
import { compile } from "./catalog.ts";
import { gameCatalog } from "./eras/index.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";
import { lessonKey, lessonOpen, lessonPointer, lessons, lessonUsed, nextLesson, skipOpenLessons, type Lesson } from "./guide.ts";
import { loadWorld } from "./legacy.ts";
import { build, buyPlot, drag, layFoundation, plotCost } from "./rules.ts";
import { MAP, PLOT, World } from "./world.ts";

const cat = compile(TEST_ERAS);
const id = (k: string) => cat.itemId(k)!;
const mid = MAP / 2;
const at = (dx: number, dy: number) => ({ x: mid + dx, y: mid + dy });

function world(): World {
  return World.fromSave(cat, newState(1));
}

function find(w: World, key: string): Lesson {
  const l = lessons(w).find((x) => lessonKey(w, x) === key);
  if (!l) throw new Error(`no lesson ${key}`);
  return l;
}

/** Marks every lesson but those named seen, so nextLesson can only give one of those. */
function onlyOpen(w: World, ...keys: string[]): void {
  for (const l of lessons(w)) if (!keys.includes(lessonKey(w, l))) w.guide.add(lessonKey(w, l));
}

describe("the guide's lessons", () => {
  it("has one per era start, foundation, bought machine, made machine or container, era fuel and plan, each with its own key", () => {
    const w = world();
    const keys = lessons(w).map((l) => lessonKey(w, l));
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toEqual(expect.arrayContaining(["era:one", "era:two", "foundation:two", "buy:digger", "buy:bench", "buy:late", "machine:kiln", "machine:forge", "container:box", "container:chest", "fuel:one", "plan:plan:mine", "land", "levels", "hints"]));
    expect(keys).not.toContain("machine:digger");
    expect(keys).not.toContain("foundation:one");
  });

  it("starts a new game with the first era's lesson, then those of what may be bought from the start, then nothing until something unlocks", () => {
    const w = world();
    const shown: string[] = [];
    for (let l = nextLesson(w); l; l = nextLesson(w)) {
      shown.push(lessonKey(w, l));
      w.guide.add(lessonKey(w, l));
    }
    expect(shown).toEqual(["era:one", "buy:camp"]);
  });

  it("opens a foundation in its era once its unlock item is made, and points at its build menu entry until one is laid", () => {
    const w = world();
    onlyOpen(w, "foundation:two");
    w.discovered[id("clay:2")] = 1;
    expect(nextLesson(w)).toBeNull();
    w.era = 1;
    const l = nextLesson(w)!;
    expect(lessonKey(w, l)).toBe("foundation:two");
    expect(lessonPointer(w, l)).toEqual({ menu: "build", entry: { type: "foundation", era: 1 }, tiles: [] });
    w.currencies[1] = 100;
    expect(lessonUsed(w, l, layFoundation(w, at(0, 0)))).toBe(true);
  });

  it("opens a bought machine once unlocked, used when one is bought", () => {
    const w = world();
    onlyOpen(w, "buy:bench");
    expect(nextLesson(w)).toBeNull();
    w.discovered[id("rock:1")] = 1;
    const l = nextLesson(w)!;
    expect(lessonPointer(w, l)).toMatchObject({ menu: "build", entry: { type: "machine", kind: cat.machineId("bench") } });
    w.currencies[0] = 100;
    const digger = build(w, cat.machineId("digger")!, at(2, 2));
    expect(lessonUsed(w, l, digger)).toBe(false);
    expect(lessonUsed(w, l, build(w, cat.machineId("bench")!, at(3, 3)))).toBe(true);
  });

  it("opens a plan once found, pointing at what it drops on and the plan itself, used when the spawner grows", () => {
    const w = world();
    onlyOpen(w, "plan:plan:mine");
    w.setItem(mid + 2, mid + 2, id("plan:mine"));
    const l = nextLesson(w)!;
    expect(lessonKey(w, l)).toBe("plan:plan:mine");
    const pile = w.spawners[0]!;
    expect(lessonPointer(w, l)!.tiles).toEqual([{ x: pile.x, y: pile.y }, at(2, 2)]);
    expect(lessonUsed(w, l, drag(w, at(2, 2), { x: pile.x, y: pile.y }))).toBe(true);
  });

  it("opens land once a plot can be paid for, pointing at its tiles, used when one is bought", () => {
    const w = world();
    onlyOpen(w, "land");
    expect(nextLesson(w)).toBeNull();
    w.currencies[0] = 1_000_000;
    const l = nextLesson(w)!;
    const tiles = lessonPointer(w, l)!.tiles;
    expect(tiles.length % (PLOT * PLOT)).toBe(0);
    const px = Math.floor(tiles[0]!.x / PLOT);
    const py = Math.floor(tiles[0]!.y / PLOT);
    expect(plotCost(w, px, py).money[0]).toBeGreaterThan(0);
    expect(lessonUsed(w, l, buyPlot(w, px, py))).toBe(true);
  });

  it("opens a container once one is made and its era's fuel once an energy store stands", () => {
    const w = world();
    onlyOpen(w, "container:box", "fuel:one");
    expect(nextLesson(w)).toBeNull();
    w.built.add("container:box");
    expect(lessonKey(w, nextLesson(w)!)).toBe("container:box");
    w.guide.add("container:box");
    w.addMachine(cat.machineId("camp")!, mid + 3, mid + 3);
    const fuel = nextLesson(w)!;
    expect(lessonKey(w, fuel)).toBe("fuel:one");
    expect(lessonPointer(w, fuel)!.tiles).toEqual([at(3, 3)]);
  });

  it("shows a battery's card but points nowhere, and never points at one for fuel", () => {
    const real = gameCatalog();
    const w = World.fromSave(real, newState(1));
    w.era = real.eras.findIndex((e) => e.id === "electric");
    w.addMachine(real.machineId("battery")!, mid, mid);
    const l = find(w, "machine:battery");
    expect(lessonOpen(w, l)).toBe(true);
    expect(lessonPointer(w, l)).toBeNull();
    const coal = find(w, "fuel:steam");
    expect(lessonOpen(w, coal)).toBe(false);
    w.addMachine(real.machineId("generator")!, mid + 1, mid);
    expect(lessonOpen(w, coal)).toBe(true);
    expect(lessonPointer(w, coal)!.tiles).toEqual([at(1, 0)]);
  });

  it("points nowhere for an era's start: its spawners glow already", () => {
    const w = world();
    expect(lessonPointer(w, find(w, "era:one"))).toBeNull();
  });
});

describe("the guide in saves", () => {
  it("keeps the lessons shown", () => {
    const w = world();
    w.guide.add("era:one");
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(w.toSave())))!);
    expect([...back.guide]).toEqual(["era:one"]);
  });

  it("counts every lesson open in a save from before the guide as shown, and only those", () => {
    const w = world();
    w.discovered[id("rock:1")] = 1;
    const old = w.toSave();
    delete old.guide;
    const back = loadWorld(cat, parseState(JSON.parse(JSON.stringify(old)))!);
    expect(back.guide.has("era:one")).toBe(true);
    expect(back.guide.has("buy:bench")).toBe(true);
    expect(back.guide.has("era:two")).toBe(false);
    expect(nextLesson(back)).toBeNull();
  });

  it("shows a new game's lessons from the start", () => {
    const back = loadWorld(cat, parseState(JSON.parse(JSON.stringify(newState(1))))!);
    expect(back.guide.size).toBe(0);
  });

  it("marks only open lessons when skipping", () => {
    const w = world();
    skipOpenLessons(w);
    for (const l of lessons(w)) expect(w.guide.has(lessonKey(w, l))).toBe(lessonOpen(w, l));
  });
});
