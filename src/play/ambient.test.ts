// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState } from "../core/state.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { World } from "../game/world.ts";
import { Ambient, RESTLESS } from "./ambient.ts";
import { Terrain } from "./ground.ts";

function start(): { terrain: Terrain; ambient: Ambient } {
  const world = World.fromSave(gameCatalog(), newState(7));
  const terrain = new Terrain(world, "5");
  const ambient = new Ambient(terrain, 1, 0);
  ambient.view = { x: 900, y: 900, w: 300, h: 500 };
  return { terrain, ambient };
}

describe("Ambient", () => {
  it("keeps rabbits on walkable tiles", () => {
    const { terrain, ambient } = start();
    expect(ambient.rabbits.length).toBeGreaterThan(0);
    for (let t = 0; t < RESTLESS; t += 1 / 30) {
      ambient.update(t);
      for (const r of ambient.rabbits) expect(terrain.walkable(r.x, r.y)).toBe(true);
    }
  });

  it("moves in bursts, with rests the loop can sleep through", () => {
    const { ambient } = start();
    let busy = 0;
    let frames = 0;
    for (let t = 0; t < RESTLESS; t += 1 / 60, frames++) {
      ambient.update(t);
      if (ambient.busy(t)) busy++;
      else expect(ambient.nextIn(t)).toBeLessThan(Infinity);
    }
    expect(busy).toBeGreaterThan(0);
    expect(busy).toBeLessThan(frames);
  });

  it("settles without touches and stirs again on one", () => {
    const { ambient } = start();
    let t = 0;
    for (; t < RESTLESS + 12; t += 1 / 30) ambient.update(t);
    expect(ambient.busy(t)).toBe(false);
    expect(ambient.nextIn(t)).toBe(Infinity);
    ambient.touch(t);
    expect(ambient.nextIn(t)).toBeLessThan(Infinity);
  });

  it("sends rabbits running from a nearby touch", () => {
    const { ambient } = start();
    const r = ambient.rabbits[0]!;
    ambient.startle((r.x + 0.5) * 16, (r.y + 0.5) * 16, 0.5);
    const at = [r.x, r.y];
    ambient.update(0.5);
    expect([r.x, r.y]).not.toEqual(at);
  });
});
