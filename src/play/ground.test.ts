// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState } from "../core/state.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { MAP, PLOT, World } from "../game/world.ts";
import { Terrain } from "./ground.ts";

function start(): { world: World; terrain: Terrain } {
  const world = World.fromSave(gameCatalog(), newState(7));
  return { world, terrain: new Terrain(world, "5") };
}

describe("Terrain", () => {
  it("keeps owned land bare and clear of mist", () => {
    const { world, terrain } = start();
    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        if (!world.owned(x, y)) continue;
        expect(terrain.decorAt(x, y)).toBeNull();
        expect(terrain.fogAt(x, y)).toBe(0);
      }
    }
  });

  it("never grows trees where they would lean over owned land", () => {
    const { world, terrain } = start();
    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        if (terrain.decorAt(x, y)?.tall) expect(world.owned(x, y - 1)).toBe(false);
      }
    }
  });

  it("thickens the mist with distance from the land", () => {
    const { world, terrain } = start();
    let x = 0;
    while (!world.owned(x, MAP / 2)) x++;
    const row = Array.from({ length: x }, (_, i) => terrain.fogAt(x - 1 - i, MAP / 2));
    expect(row[0]).toBe(0);
    for (let i = 1; i < row.length; i++) expect(row[i]).toBeGreaterThanOrEqual(row[i - 1]!);
    expect(row.at(-1)).toBeGreaterThan(0.5);
  });

  it("clears mist and growth from land once it is bought", () => {
    const { world, terrain } = start();
    let x = 0;
    while (!world.owned(x, MAP / 2)) x++;
    const px = Math.floor((x - 1) / PLOT);
    const py = Math.floor(MAP / 2 / PLOT);
    world.plots[py * (MAP / PLOT) + px] = 1;
    terrain.update();
    expect(terrain.decorAt(x - 1, MAP / 2)).toBeNull();
    expect(terrain.distance(x - 1, MAP / 2)).toBe(0);
  });

  it("is the same every time", () => {
    const a = start().terrain;
    const b = start().terrain;
    for (let i = 0; i < 500; i++) {
      const x = (i * 37) % MAP;
      const y = (i * 91) % MAP;
      expect(a.decorAt(x, y)?.sprite.name).toBe(b.decorAt(x, y)?.sprite.name);
    }
  });
});
