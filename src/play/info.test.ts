// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState } from "../core/state.ts";
import { compile } from "../game/catalog.ts";
import { TEST_ERAS } from "../game/fixture.test-content.ts";
import { World } from "../game/world.ts";
import { infoText } from "./info.ts";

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
    expect(lines).toContain("Two merge into ?"); // rock 1 not seen yet
    expect(lines).toContain("Sells for 0");
    expect(lines).toContain("Dropped by Pile: 75%");
    w.discover(id("rock:1"));
    expect(infoText(w, { type: "item", kind: id("rock:0") }).lines).toContain("Two merge into rock 1");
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
    expect(plan.filter((l) => l.startsWith("Level") || l.startsWith("Two merge") || l === "Building material")).toEqual([]);
    const goal = infoText(w, { type: "item", kind: id("goal:yard") }).lines;
    expect(goal.filter((l) => l.startsWith("Level") || l.startsWith("Two merge"))).toEqual([]);
  });

  it("tells a spawner's drops, stock and refill", () => {
    const w = world();
    const pile = cat.spawnerId("pile")!;
    const before = infoText(w, { type: "spawner", kind: pile }).lines;
    expect(before).toEqual(expect.arrayContaining(["Drops ?: 75%", "Stock: up to 4", "+1 every 2 s"]));
    // Grown out of the Pile: taking it apart gives the Pile back.
    expect(infoText(w, { type: "spawner", kind: cat.spawnerId("mine")! }).lines).toContain("Take it apart for a Pile and ?");
    expect(before.some((l) => l.startsWith("Take it apart"))).toBe(false);
  });

  it("tells a machine what it makes and how fast, and a container what it holds", () => {
    const w = world();
    const press = infoText(w, { type: "machine", kind: cat.machineId("press")! }).lines;
    expect(press).toEqual(expect.arrayContaining(["Makes ? from 2x ? + 1x ?", "2 s a run", "Takes from and gives to the 4 tiles along its sides", "On your land: 0"]));
    expect(infoText(w, { type: "machine", kind: cat.machineId("eater")! }).lines).toContain("Uses 2 energy a run");
    expect(infoText(w, { type: "machine", kind: cat.machineId("eater")! }).lines).toContain("Works only with energy from a Camp next to it");
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toEqual(expect.arrayContaining(["Holds up to 2 of one item"]));
  });

  it("tells what energy does for a spawner, once a store that speeds spawners up is unlocked", () => {
    const w = world();
    const hearth = { type: "spawner" as const, kind: cat.spawnerId("hearth")! };
    const pile = { type: "spawner" as const, kind: cat.spawnerId("pile")! };
    expect(infoText(w, hearth).lines.some((l) => l.includes("energy"))).toBe(false);
    w.era = 1;
    w.discover(id("rock:0"));
    expect(infoText(w, hearth).lines).toContain("Refills 2× as fast with energy from a Brazier next to it (1 energy an item)");
    // The pile drops rock, which is fuel.
    expect(infoText(w, pile).lines).toContain("Energy doesn't speed it up: it drops fuel");
    expect(infoText(w, { type: "machine", kind: cat.machineId("brazier")! }).lines).toContain("Makes spawners next to it refill 2× as fast (1 energy an item)");
  });

  it("tells a structure's levels: its own, how far equal ones merge now, when the next opens and what it gives", () => {
    const w = world();
    const pile = cat.spawnerId("pile")!;
    expect(infoText(w, { type: "spawner", kind: pile }).lines).toEqual(expect.arrayContaining(["Level 1 opens in the Era two era", "Level 1: +1 every 1.4 s"]));
    w.era = 1;
    expect(infoText(w, { type: "spawner", kind: pile }).lines).toContain("Two equal ones merge a level up, now up to level 1");
    // One on the map, at level 1: its own numbers, and the next level waits for an era the content doesn't have.
    const one = infoText(w, { type: "spawner", kind: pile, level: 1 }).lines;
    expect(one).toEqual(expect.arrayContaining(["Level 1 of 6", "+1 every 1.4 s", "Level 2 opens in a later era", "Level 2: 15% of drops a level higher"]));
    expect(infoText(w, { type: "spawner", kind: pile, level: 2 }).lines).toContain("15% of drops a level higher");
    expect(infoText(w, { type: "container", kind: cat.containerId("box")!, level: 1 }).lines).toContain("Holds up to 4 of one item");
    expect(infoText(w, { type: "machine", kind: cat.machineId("press")! }).lines).toContain("Level 1: 1.4 s a run");
    expect(infoText(w, { type: "machine", kind: cat.machineId("press")!, level: 2 }).lines).toContain("10% of runs make a second item");
    expect(infoText(w, { type: "spawner", kind: pile, level: 6 }).lines.some((l) => l.startsWith("Level 6:") || l.includes("opens"))).toBe(false);
  });

  it("tells what a structure is made from, and what it grows into once the player has made that", () => {
    const w = world();
    const pile = { type: "spawner" as const, kind: cat.spawnerId("pile")! };
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toContain("Made from ? + ?");
    w.discover(id("rock:4"));
    w.discover(id("wood:4"));
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toContain("Made from rock 4 + wood 4");
    expect(infoText(w, pile).lines.some((l) => l.startsWith("At level 0"))).toBe(false);
    w.built.add("spawner:mine");
    expect(infoText(w, pile).lines).toContain("At level 0, + ? → Mine");
  });
});
