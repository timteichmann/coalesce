// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState } from "../core/state.ts";
import { compile } from "../game/catalog.ts";
import { TEST_ERAS } from "../game/fixture.test-content.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { World } from "../game/world.ts";
import { infoText, withArticle } from "./info.ts";

describe("infoText", () => {
  const cat = compile(TEST_ERAS);
  const id = (k: string) => cat.itemId(k)!;
  const world = () => World.fromSave(cat, newState(1));

  it("tells an item's era, level, what two make, price and where it comes from", () => {
    const w = world();
    const { title, lines } = infoText(w, { type: "item", kind: id("rock:0") });
    expect(title).toBe("rock 0");
    expect(lines).toContain("Era: Era one");
    expect(lines).toContain("Level 0 of 6");
    expect(lines).toContain("2 → ?"); // rock 1 not seen yet
    expect(lines).toContain("Sells for 0");
    expect(lines).toContain("Dropped by Pile: 75%");
    w.discover(id("rock:1"));
    expect(infoText(w, { type: "item", kind: id("rock:0") }).lines).toContain("2 → rock 1");
  });

  it("shows recipes only once made or hinted, a hinted one's result as ?", () => {
    const w = world();
    const rock = { type: "item" as const, kind: id("rock:1") };
    expect(infoText(w, rock).lines.filter((l) => l.startsWith("+ "))).toEqual([]);
    w.hints.add("rock:1+wood:1");
    expect(infoText(w, rock).lines).toContain("+ ? → ?");
    w.recipes.add("rock:1+wood:1");
    w.discover(id("wood:1"));
    expect(infoText(w, rock).lines).toContain("+ wood 1 → tool 0");
  });

  it("tells a plan what it builds", () => {
    const w = world();
    const plan = infoText(w, { type: "item", kind: id("plan:mine") }).lines;
    expect(plan).toContain("Drop it on a Pile to make a Mine");
    // No chain level or merge of its own.
    expect(plan.filter((l) => l.startsWith("Level") || l.startsWith("2 →") || l === "Building material")).toEqual([]);
  });

  it("puts \"an\" before a name that starts with a vowel", () => {
    expect(withArticle("Oak wood")).toBe("an Oak wood");
    expect(withArticle("Ore pit")).toBe("an Ore pit");
    expect(withArticle("Iron mine")).toBe("an Iron mine");
    expect(withArticle("Thicket")).toBe("a Thicket");
  });

  it("tells a spawner's drops, stock and refill", () => {
    const w = world();
    const pile = cat.spawnerId("pile")!;
    const before = infoText(w, { type: "spawner", kind: pile }).lines;
    expect(before).toEqual(expect.arrayContaining(["Drops: ? 75%", "Stock: 4, +1 every 2 s", "Drops on: 8 tiles around it"]));
    // Only items tell their era.
    expect(before.some((l) => l.startsWith("Era"))).toBe(false);
    // Grown out of the Pile.
    expect(infoText(w, { type: "spawner", kind: cat.spawnerId("mine")! }).lines).toContain("Made from: Pile + ?");
  });

  it("tells a machine what it makes and how fast, and a container what it holds", () => {
    const w = world();
    const press = infoText(w, { type: "machine", kind: cat.machineId("press")! }).lines;
    expect(press).toEqual(expect.arrayContaining(["2 × ? + ? → ?", "Needs: nothing", "Run: 2 s", "In and out: 4 sides", "On your land: 0"]));
    // What it needs is energy, wherever it comes from.
    expect(infoText(w, { type: "machine", kind: cat.machineId("eater")! }).lines).toContain("Needs: 2 energy a run");
    expect(infoText(w, { type: "machine", kind: cat.machineId("camp")! }).lines).toEqual(expect.arrayContaining(["Stores: 4 energy", "Needs: fuel"]));
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toEqual(expect.arrayContaining(["Holds: 2 of one item"]));
  });

  it("tells a machine made for one item how to set it and what it needs, and one set what it makes", () => {
    const w = world();
    const forge = cat.machineId("forge")!;
    expect(infoText(w, { type: "machine", kind: forge }).lines).toEqual(
      expect.arrayContaining(["Set: drop an item on it (used up)", "Makes: any chain item above level 0", "Needs: 2 of the level below, Floor"]),
    );
    expect(infoText(w, { type: "machine", kind: cat.machineId("mixer")! }).lines).toEqual(
      expect.arrayContaining(["Makes: an item from a recipe you merged by hand", "Needs: that recipe's 2 items, Floor"]),
    );
    // One on the map, set to make clay 2: what goes in and comes out instead.
    w.discover(id("clay:1"));
    w.discover(id("clay:2"));
    const set = infoText(w, { type: "machine", kind: forge, level: 0, set: { inputs: [id("clay:1")], counts: [2], output: id("clay:2") } }).lines;
    expect(set).toEqual(expect.arrayContaining(["2 × clay 1 → clay 2", "Needs: Floor"]));
    expect(set.some((l) => l.startsWith("Set:"))).toBe(false);
  });

  it("tells what energy does for a spawner, once a store that speeds spawners up is unlocked", () => {
    const w = world();
    const hearth = { type: "spawner" as const, kind: cat.spawnerId("hearth")! };
    const pile = { type: "spawner" as const, kind: cat.spawnerId("pile")! };
    expect(infoText(w, hearth).lines.some((l) => l.includes("energy"))).toBe(false);
    w.era = 1;
    w.discover(id("rock:0"));
    expect(infoText(w, hearth).lines).toContain("With energy: 2× refill, 1 energy an item");
    // The pile drops rock, which is fuel.
    expect(infoText(w, pile).lines).toContain("Energy: no effect");
    expect(infoText(w, { type: "machine", kind: cat.machineId("brazier")! }).lines).toContain("Spawners next to it: 2× refill, 1 energy an item");
  });

  it("tells a structure's levels: its own, how far equal ones merge now, when the next opens and what it gives", () => {
    const w = world();
    const pile = cat.spawnerId("pile")!;
    expect(infoText(w, { type: "spawner", kind: pile }).lines).toEqual(expect.arrayContaining(["Level 1 (Era two): +1 every 1.4 s"]));
    w.era = 1;
    expect(infoText(w, { type: "spawner", kind: pile }).lines).toEqual(expect.arrayContaining(["Merge 2 equal ones: up to level 1", "Level 1: +1 every 1.4 s"]));
    // One on the map, at level 1: its own numbers, and the next level waits for an era the content doesn't have.
    const one = infoText(w, { type: "spawner", kind: pile, level: 1 }).lines;
    expect(one).toEqual(expect.arrayContaining(["Level 1 of 6", "Stock: 4, +1 every 1.4 s", "Level 2 (later era): 15% of drops a level higher"]));
    expect(infoText(w, { type: "spawner", kind: pile, level: 2 }).lines).toContain("15% of drops a level higher");
    expect(infoText(w, { type: "container", kind: cat.containerId("box")!, level: 1 }).lines).toContain("Holds: 4 of one item");
    expect(infoText(w, { type: "machine", kind: cat.machineId("press")! }).lines).toContain("Level 1: 1.4 s a run");
    expect(infoText(w, { type: "machine", kind: cat.machineId("press")!, level: 2 }).lines).toContain("10% of runs make a second item");
    expect(infoText(w, { type: "spawner", kind: pile, level: 6 }).lines.filter((l) => l.startsWith("Level") || l.startsWith("2 →"))).toEqual(["Level 6 of 6"]);
  });

  it("tells what a structure is made from, and what it grows into once the player has made that", () => {
    const w = world();
    const pile = { type: "spawner" as const, kind: cat.spawnerId("pile")! };
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toContain("Made from: ? + ?");
    w.discover(id("rock:4"));
    w.discover(id("wood:4"));
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toContain("Made from: rock 4 + wood 4");
    expect(infoText(w, pile).lines.some((l) => l.startsWith("Level 0 +"))).toBe(false);
    w.built.add("spawner:mine");
    expect(infoText(w, pile).lines).toContain("Level 0 + ? → Mine");
  });

  it("tells what is on the power grid how far it links, and a sorter and an assembler what they take", () => {
    const real = gameCatalog();
    const w = World.fromSave(real, newState(1));
    const lines = (k: string) => infoText(w, { type: "machine", kind: real.machineId(k)! }).lines;
    const links = "Links to: poles, generators, batteries up to 5 tiles off";
    for (const k of ["powerpole", "battery", "generator"]) expect(lines(k), k).toContain(links);
    expect(lines("boiler")).not.toContain(links);
    expect(lines("powerpole")).toContain("Needs: nothing");
    // A pole has no levels; a battery's first gives nothing by itself, as it takes no fuel.
    expect(lines("powerpole").some((l) => l.includes("evel"))).toBe(false);
    expect(lines("battery")).toContain("Needs: spare energy on the grid");
    expect(lines("battery").some((l) => l.includes("fuel"))).toBe(false);
    expect(lines("sorter")).toContain("Sorts: that item ahead, the rest left and right, 0.5 s an item");
    expect(lines("assembler")).toContain("Needs: level 0 items, merged up inside, 6 energy a run, Stone paving");
  });
});
