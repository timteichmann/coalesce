// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { setCanvasFactory } from "../engine/bake.ts";
import { newState } from "../core/state.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { MAP, PLOT, World } from "../game/world.ts";
import { CHUNK, TILE, Terrain, paintGroundChunk } from "./ground.ts";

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
        const dec = terrain.decorAt(x, y);
        if (!dec?.tall) continue;
        const x0 = Math.floor((x * TILE + dec.dx) / TILE);
        const x1 = Math.floor((x * TILE + dec.dx + dec.sprite.width - 1) / TILE);
        const y0 = Math.floor((y * TILE + dec.dy) / TILE);
        for (let ty = y0; ty <= y; ty++) for (let tx = x0; tx <= x1; tx++) expect(world.owned(tx, ty)).toBe(false);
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

describe("painted ground", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  /** Whether two images are the same (far quicker than toEqual on so many values). */
  const same = (a: Uint8ClampedArray, b: Uint8ClampedArray) => a.length === b.length && a.every((v, i) => v === b[i]);

  const chunk = (t: Terrain, cx: number, cy: number) => {
    const px = CHUNK * TILE;
    const c = new FakeCanvas(px, px);
    paintGroundChunk(t, c.getContext("2d") as unknown as CanvasRenderingContext2D, cx, cy, 1);
    return c;
  };

  it("draws the same tiles whatever range they are painted in", () => {
    // Painting a chunk alone must match the same tiles painted within a larger range, or seams would show.
    const { terrain } = start();
    const px = CHUNK * TILE;
    const paint = (x0: number, y0: number, x1: number, y1: number) => {
      const c = new FakeCanvas(px, px);
      const ctx = c.getContext("2d") as unknown as CanvasRenderingContext2D;
      terrain.paint(
        {
          sprite: (s, x, y) => ctx.drawImage(s.image(), x - px, y - px),
          rect: () => {},
          shadow: () => {},
        },
        x0, y0, x1, y1,
      );
      return c.data;
    };
    expect(same(paint(CHUNK, CHUNK, 2 * CHUNK - 1, 2 * CHUNK - 1), paint(CHUNK - 3, CHUNK - 3, 2 * CHUNK + 2, 2 * CHUNK + 2))).toBe(true);
  });

  it("repaints the air after a purchase as a fresh terrain would", () => {
    const { world, terrain } = start();
    const side = MAP / CHUNK;
    for (let i = 0; i < side * side; i++) terrain.airImage(i % side, Math.floor(i / side));
    let x = 0;
    while (!world.owned(x, MAP / 2)) x++;
    world.plots[Math.floor(MAP / 2 / PLOT) * (MAP / PLOT) + Math.floor((x - 1) / PLOT)] = 1;
    terrain.update();
    const fresh = new Terrain(world, "5");
    for (let i = 0; i < side * side; i++) expect(same(chunk(terrain, i % side, Math.floor(i / side)).data, chunk(fresh, i % side, Math.floor(i / side)).data)).toBe(true);
  });
});
