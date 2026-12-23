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

  it("offers the current foundation, then machines not made by merging, once unlocked", () => {
    const w = World.fromSave(cat, newState(1));
    const keys = () => BuildDrawer.entries(w).map((e) => (e.type === "copy" ? "copy" : e.type === "foundation" ? `floor:${e.era}` : cat.machines[e.kind]!.key));
    expect(keys()).toEqual(["camp"]);
    w.discover(cat.itemId("rock:1")!);
    expect(keys()).toEqual(["digger", "bench", "camp"]);
    w.era = 1;
    w.discover(cat.itemId("clay:2")!);
    expect(keys()[0]).toBe("floor:1");
    // Made by merging: never offered.
    expect(keys()).not.toContain("oven");
  });

  it("shows by default only the current era's", () => {
    const w = World.fromSave(cat, newState(1));
    w.era = 1;
    for (const k of ["rock:0", "rock:1"]) w.discover(cat.itemId(k)!);
    const d = new BuildDrawer();
    const keys = () => {
      d.layout(w, 200, 300, 20);
      return d.cards.map((e) => (e.type === "copy" ? "copy" : e.type === "foundation" ? `floor:${e.era}` : cat.machines[e.kind]!.key));
    };
    expect(keys()).toEqual(["late", "brazier", "yard"]);
    w.discover(cat.itemId("clay:2")!);
    expect(keys()).toEqual(["floor:1", "late", "brazier", "yard"]);
    d.eraOnly = false;
    expect(keys()).toEqual(["floor:1", "digger", "bench", "camp", "late", "brazier", "yard"]);
  });
});
