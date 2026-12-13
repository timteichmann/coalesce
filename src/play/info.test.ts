// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState } from "../core/state.ts";
import { compile } from "../game/catalog.ts";
import { TEST_ERAS } from "../game/fixture.test-content.ts";
import { World } from "../game/world.ts";
import { infoText } from "./info.ts";
import { percent } from "./widgets.ts";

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

  it("tells a plan what it builds, and a top item its research", () => {
    const w = world();
    expect(infoText(w, { type: "item", kind: id("plan:quarry") }).lines).toContain("Buy the Quarry with it in the build menu");
    // A machine's plan too, with no chain level or merge of its own.
    const kiln = infoText(w, { type: "item", kind: id("plan:kiln") }).lines;
    expect(kiln).toContain("Buy the Kiln with it in the build menu");
    expect(kiln.filter((l) => l.startsWith("Level") || l.startsWith("Two merge") || l === "Building material")).toEqual([]);
    const goal = infoText(w, { type: "item", kind: id("goal:yard") }).lines;
    expect(goal.filter((l) => l.startsWith("Level") || l.startsWith("Two merge"))).toEqual([]);
    const top = infoText(w, { type: "item", kind: id("rock:6") }).lines;
    expect(top).toContain("Research: Pile refills faster");
    expect(top).toContain(`0 researched: ${percent(0)}`);
  });

  it("tells a spawner's drops, stock and refill with research, and whether it is given or bought", () => {
    const w = world();
    const pile = cat.spawnerId("pile")!;
    const before = infoText(w, { type: "spawner", kind: pile }).lines;
    expect(before).toEqual(expect.arrayContaining(["Drops ?: 75%", "Stock: up to 4", "+1 every 2 s"]));
    expect(before.some((l) => l === "Only one at a time")).toBe(true);
    w.researchChain(cat.chain[id("rock:0")]!);
    expect(infoText(w, { type: "spawner", kind: pile }).lines.find((l) => l.startsWith("+1 every"))).toMatch(/\(research \+\d+ %\)/);
    expect(infoText(w, { type: "spawner", kind: cat.spawnerId("quarry")! }).lines).toContain("Bought with its plan");
  });

  it("tells a machine what it makes, how fast and how big it is, and a container what it holds", () => {
    const w = world();
    const press = infoText(w, { type: "machine", kind: cat.machineId("press")! }).lines;
    expect(press).toEqual(expect.arrayContaining(["Makes ? from 2x ? + 1x ?", "2 s a run", "Size: 2 × 2 tiles", "Takes from and gives to the 8 tiles along its sides", "On your land: 0"]));
    expect(infoText(w, { type: "machine", kind: cat.machineId("eater")! }).lines).toContain("Uses 2 energy a run");
    expect(infoText(w, { type: "machine", kind: cat.machineId("eater")! }).lines).toContain("Works only with energy from a Camp next to it");
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toEqual(expect.arrayContaining(["Holds up to 2 of one item", "2 upgrades, each doubling it"]));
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
});
