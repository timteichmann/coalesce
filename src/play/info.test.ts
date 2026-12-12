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
    expect(lines).toContain("Two make: ?"); // rock 1 not seen yet
    expect(lines).toContain("Sells for 0");
    expect(lines).toContain("Dropped by Pile (75%)");
    w.discover(id("rock:1"));
    expect(infoText(w, { type: "item", kind: id("rock:0") }).lines).toContain("Two make: rock 1");
  });

  it("shows recipes only once made or hinted, a hinted one's result as ?", () => {
    const w = world();
    const rock = { type: "item" as const, kind: id("rock:1") };
    expect(infoText(w, rock).lines.filter((l) => l.startsWith("With"))).toEqual([]);
    w.hints.add("rock:1+wood:1");
    expect(infoText(w, rock).lines).toContain("With ?: ?");
    w.recipes.add("rock:1+wood:1");
    w.discover(id("wood:1"));
    expect(infoText(w, rock).lines).toContain("With wood 1: tool 0");
  });

  it("tells a plan what it builds, and a top item its research", () => {
    const w = world();
    expect(infoText(w, { type: "item", kind: id("plan:quarry") }).lines).toContain("A plan: buy the Quarry with it from the build menu");
    const top = infoText(w, { type: "item", kind: id("rock:6") }).lines;
    expect(top).toContain("Research: Pile refills faster");
    expect(top).toContain(`Researched 0: ${percent(0)} so far`);
  });

  it("tells a spawner's drops, stock and refill with research, and whether it is given or bought", () => {
    const w = world();
    const pile = cat.spawnerId("pile")!;
    const before = infoText(w, { type: "spawner", kind: pile }).lines;
    expect(before).toEqual(expect.arrayContaining(["Drops ?: 75%", "Holds 4", "+1 every 2 s"]));
    expect(before.some((l) => l.startsWith("Given with its era"))).toBe(true);
    w.researchChain(cat.chain[id("rock:0")]!);
    expect(infoText(w, { type: "spawner", kind: pile }).lines.find((l) => l.startsWith("+1 every"))).toMatch(/\(research \+\d+ %\)/);
    expect(infoText(w, { type: "spawner", kind: cat.spawnerId("quarry")! }).lines).toContain("Bought with its plan; on the map: 0");
  });

  it("tells a machine what it makes, how fast and how big it is, and a container what it holds", () => {
    const w = world();
    const press = infoText(w, { type: "machine", kind: cat.machineId("press")! }).lines;
    expect(press).toEqual(expect.arrayContaining(["Makes ? from 2x ? + 1x ?", "2 s a run", "Size: 2 × 2 tiles", "On the map: 0"]));
    expect(infoText(w, { type: "machine", kind: cat.machineId("eater")! }).lines).toContain("Uses 2 energy a run");
    expect(infoText(w, { type: "container", kind: cat.containerId("box")! }).lines).toEqual(expect.arrayContaining(["Holds up to 2 of one item", "2 upgrades, each doubling it"]));
  });
});
