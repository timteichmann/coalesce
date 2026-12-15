// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState } from "../core/state.ts";
import { compile } from "../game/catalog.ts";
import { TEST_ERAS } from "../game/fixture.test-content.ts";
import { World } from "../game/world.ts";
import { BuildDrawer } from "./build.ts";

describe("the build drawer's entries", () => {
  const cat = compile(TEST_ERAS);

  it("offers spawners once their plan is made, bought ones before start ones, then machines and containers", () => {
    const w = World.fromSave(cat, newState(1));
    const spawners = () => BuildDrawer.entries(w).flatMap((e) => (e.type === "spawner" ? [cat.spawners[e.kind]!.key] : []));
    expect(spawners()).toEqual(["pile"]);
    w.discover(cat.itemId("plan:quarry")!);
    expect(spawners()).toEqual(["quarry", "pile"]);
    const types = BuildDrawer.entries(w).map((e) => e.type);
    expect(types.indexOf("machine")).toBeGreaterThan(types.lastIndexOf("spawner"));
    expect(types.indexOf("container")).toBeGreaterThan(types.lastIndexOf("machine"));
  });

  it("shows one section at a time, by default only the current era's", () => {
    const w = World.fromSave(cat, newState(1));
    w.era = 1;
    const d = new BuildDrawer();
    const keys = () => {
      d.layout(w, 200, 300, 20);
      return d.cards.map((e) => (e.type === "foundation" ? `floor:${e.era}` : e.type === "spawner" ? cat.spawners[e.kind]!.key : e.type === "machine" ? cat.machines[e.kind]!.key : cat.containers[e.kind]!.key));
    };
    expect(keys()).toEqual(["hearth", "pit"]);
    // The era's foundation goes with its machines (none of era two is unlocked), once it is unlocked.
    d.section = "machine";
    expect(keys()).toEqual([]);
    w.discover(cat.itemId("clay:2")!);
    expect(keys()).toEqual(["floor:1"]);
    d.section = "spawner";
    d.eraOnly = false;
    expect(keys()).toEqual(["pile", "hearth", "pit"]);
    d.section = "container";
    expect(keys()).toEqual(["box"]);
    d.eraOnly = true;
    expect(keys()).toEqual([]);
  });
});
