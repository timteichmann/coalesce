// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The cached world layers (engine/layer.ts) must draw exactly what live
// drawing does: each scene is drawn live (the first frame at a zoom), then
// from its layers (the next frame), at several zooms and after pans by
// fractions of a pixel, and the pixels compared.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setCanvasFactory } from "../src/engine/bake.ts";
import type { Camera } from "../src/engine/camera.ts";
import { fit } from "../src/engine/display.ts";
import { Gfx, type Draw2D } from "../src/engine/gfx.ts";
import { SceneManager } from "../src/engine/scene.ts";
import { GameScene } from "../src/play/scene.ts";
import { FakeCanvas, installFakeCanvas } from "./fakeCanvas.ts";
import { SCENES } from "./scenes.ts";

/** Draws a scene's frames on one canvas; `frame()` returns a copy of the pixels. */
function stage(name: string) {
  const f = fit(412, 915, 2.625);
  const canvas = new FakeCanvas(f.deviceW, f.deviceH);
  const ctx = canvas.getContext("2d") as unknown as Draw2D;
  const scenes = new SceneManager(f);
  const scene = SCENES[name]!() as GameScene;
  scenes.go(scene);
  for (let i = 0; i < 3; i++) scenes.update(1 / 60);
  scene.settle();
  const inner = scene as unknown as { cam: Camera; groundLayer: { stats: { builds: number } } };
  const cam = inner.cam;
  const gfx = new Gfx(ctx);
  const frame = () => {
    scenes.draw({ ctx, gfx, fit: f });
    return canvas.data.slice();
  };
  return { cam, frame, builds: () => inner.groundLayer.stats.builds };
}

/** Pixels that differ between two frames. */
function differing(a: Uint8ClampedArray, b: Uint8ClampedArray): number {
  let n = 0;
  for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++;
  return n;
}

describe("world layers", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  for (const name of ["bronze-cart", "fire-clay", "iron-belt"]) {
    it(`draw ${name} as live drawing does`, () => {
      for (const zoom of [4.3, 5.6, 7.3, 10]) {
        const { cam, frame, builds } = stage(name);
        cam.zoom = zoom;
        const live = frame();
        expect(builds()).toBe(0);
        expect(differing(live, frame()), `zoom ${zoom}`).toBe(0);
        expect(builds()).toBe(1);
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
});
