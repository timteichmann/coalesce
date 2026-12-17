// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The cached world layers (engine/layer.ts) must draw what live drawing
// does: each scene is drawn live (the first frame at a zoom), then from its
// layers (the next frame), at several zooms and after pans by fractions of
// a pixel, and the pixels compared. The ground layer is opaque and matches
// exactly; the items layer is transparent, and a soft shadow blended into
// it first and then over the ground may round one step (1/255) apart from
// one blended straight over the ground, so one step is allowed. Anything
// misplaced or missing differs by far more.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { changeOf, setCanvasFactory } from "../src/engine/bake.ts";
import type { Camera } from "../src/engine/camera.ts";
import { fit } from "../src/engine/display.ts";
import { Gfx, type Draw2D } from "../src/engine/gfx.ts";
import { SceneManager } from "../src/engine/scene.ts";
import type { World } from "../src/game/world.ts";
import { GameScene } from "../src/play/scene.ts";
import { FakeCanvas, installFakeCanvas } from "./fakeCanvas.ts";
import { SCENES } from "./scenes.ts";

/** Draws a scene's frames on one canvas; `frame()` returns a copy of the pixels. */
function stage(name: string, change?: (w: World) => void) {
  const f = fit(412, 915, 2.625);
  const canvas = new FakeCanvas(f.deviceW, f.deviceH);
  const ctx = canvas.getContext("2d") as unknown as Draw2D;
  const scenes = new SceneManager(f);
  const scene = SCENES[name]!() as GameScene;
  if (change) change((scene as unknown as { world: World }).world);
  scenes.go(scene);
  for (let i = 0; i < 3; i++) scenes.update(1 / 60);
  scene.settle();
  const inner = scene as unknown as { cam: Camera; groundLayer: { stats: { builds: number } }; itemsLayer: { stats: { builds: number }; img: FakeCanvas | null } };
  const cam = inner.cam;
  const gfx = new Gfx(ctx);
  const frame = () => {
    scenes.draw({ ctx, gfx, fit: f });
    return canvas.data.slice();
  };
  const world = (scene as unknown as { world: World }).world;
  return { cam, world, frame, builds: () => inner.groundLayer.stats.builds, itemBuilds: () => inner.itemsLayer.stats.builds, itemsImage: () => inner.itemsLayer.img };
}

/** Pixels that differ between two frames by more than one step in a channel. */
function differing(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.abs(a[i]! - b[i]!) > 1 || Math.abs(a[i + 1]! - b[i + 1]!) > 1 || Math.abs(a[i + 2]! - b[i + 2]!) > 1) n++;
  }
  return n;
}

describe("world layers", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  for (const name of ["bronze-furnace", "fire-clay", "iron-belt"]) {
    it(`draw ${name} as live drawing does`, () => {
      for (const zoom of [4.3, 5.6, 7.3, 10]) {
        const { cam, frame, builds, itemBuilds } = stage(name);
        cam.zoom = zoom;
        const live = frame();
        expect(builds()).toBe(0);
        expect(differing(live, frame()), `zoom ${zoom}`).toBe(0);
        expect(builds()).toBe(1);
        expect(itemBuilds()).toBe(1);
        // Pans by fractions of a pixel: the layer moves, a fresh stage draws live.
        for (const [dx, dy] of [[0.37, 0], [-3.71, 1.13], [40.2, -25.6]] as const) {
          cam.x += dx;
          cam.y += dy;
          const moved = frame();
          const fresh = stage(name);
          fresh.cam.zoom = zoom;
          fresh.cam.x = cam.x;
          fresh.cam.y = cam.y;
          expect(differing(moved, fresh.frame()), `zoom ${zoom} pan ${dx},${dy}`).toBe(0);
        }
        // The small pans stayed inside the layer; the long one may have needed a new one.
        expect(builds()).toBeLessThanOrEqual(2);
      }
    });
  }

  it("repaint the items when one changes", () => {
    // A tile by the start land, in view at this zoom, that has an item in the scene.
    const at = { x: 26, y: 26 };
    const swap = (w: World) => w.setItem(at.x, at.y, w.cat.itemId("stone:3")!);
    const { cam, world, frame, itemBuilds } = stage("fire-clay");
    cam.zoom = 5.6;
    frame();
    frame();
    swap(world);
    const changed = frame();
    expect(itemBuilds()).toBe(2);
    const fresh = stage("fire-clay", swap);
    fresh.cam.zoom = 5.6;
    expect(differing(changed, fresh.frame())).toBe(0);
  });

  it("declare which part of the items changed, and nothing else differs", () => {
    const at = { x: 26, y: 26 };
    const { cam, world, frame, itemsImage } = stage("fire-clay");
    cam.zoom = 5.6;
    frame();
    frame();
    const before = itemsImage()!;
    const old = before.data.slice();
    world.setItem(at.x, at.y, world.cat.itemId("stone:3")!);
    frame();
    const after = itemsImage()!;
    const change = changeOf(after)!;
    expect(change.from).toBe(before);
    const r = change.rects;
    // Runs of changed tiles, a tile around and a pixel to spare: the item's, and any whose bobbing the repaint changed.
    const tilePx = 16 * 5.6;
    let area = 0;
    for (let k = 0; k < r.length; k += 4) area += r[k + 2]! * r[k + 3]!;
    expect(area).toBeLessThan(4 * (3 * tilePx + 4) ** 2);
    expect(area).toBeLessThan((after.width * after.height) / 20);
    const inside = (x: number, y: number) => {
      for (let k = 0; k < r.length; k += 4) if (x >= r[k]! && x < r[k]! + r[k + 2]! && y >= r[k + 1]! && y < r[k + 1]! + r[k + 3]!) return true;
      return false;
    };
    let outside = 0;
    for (let y = 0; y < after.height; y++) {
      for (let x = 0; x < after.width; x++) {
        if (inside(x, y)) continue;
        const i = (y * after.width + x) * 4;
        if (after.data[i] !== old[i] || after.data[i + 1] !== old[i + 1] || after.data[i + 2] !== old[i + 2] || after.data[i + 3] !== old[i + 3]) outside++;
      }
    }
    expect(outside).toBe(0);
  });
});
