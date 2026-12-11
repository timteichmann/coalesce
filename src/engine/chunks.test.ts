// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { setCanvasFactory, type Baked } from "./bake.ts";
import { Camera } from "./camera.ts";
import { ChunkLayer, scaleFor } from "./chunks.ts";
import type { Draw2D } from "./gfx.ts";

/** A layer whose painting "takes" `cost` ms on a fake clock. */
function setup(opts: { cost?: number; budget?: number; maxBytes?: number } = {}) {
  let clock = 0;
  const painted: string[] = [];
  const layer = new ChunkLayer({
    size: 16,
    cols: 8,
    rows: 8,
    budgetMs: opts.budget ?? 4,
    maxBytes: opts.maxBytes,
    now: () => clock,
    paint: (_ctx, cx, cy, k) => {
      painted.push(`${cx},${cy}@${k}`);
      clock += opts.cost ?? 1;
    },
  });
  const drawn: { img: Baked; w: number }[] = [];
  const ctx = { drawImage: (img: Baked, _x: number, _y: number, w: number) => void drawn.push({ img, w }) } as unknown as Draw2D;
  const cam = new Camera();
  cam.setBounds({ x: 0, y: 0, w: 128, h: 128 });
  cam.setView(32, 32);
  cam.x = 8;
  cam.y = 8;
  cam.zoom = 2;
  const edges = (wx: number, wy: number, ww: number, wh: number): [number, number, number, number] => [wx, wy, ww, wh];
  const frame = () => {
    drawn.length = 0;
    painted.length = 0;
    layer.draw(ctx, cam, edges);
  };
  return { layer, cam, frame, drawn, painted };
}

describe("ChunkLayer", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  it("picks the next whole-number scale", () => {
    expect(scaleFor(0.3)).toBe(1);
    expect(scaleFor(2)).toBe(2);
    expect(scaleFor(2.01)).toBe(3);
    expect(scaleFor(50)).toBe(8);
  });

  it("paints visible chunks without a fallback at once, even over budget", () => {
    const { frame, drawn, painted } = setup({ cost: 10 });
    frame();
    // At zoom 2 a 32 px view covers 16 world px around (8, 8): chunk 0,0 only.
    expect(painted[0]).toBe("0,0@2");
    expect(drawn).toHaveLength(1);
  });

  it("pre-bakes neighbouring scales and nearby chunks in spare budget", () => {
    const { frame, painted, layer } = setup({ cost: 1, budget: 100 });
    frame();
    expect(painted).toContain("0,0@1");
    expect(painted).toContain("0,0@3");
    expect(painted).toContain("1,1@2");
    expect(layer.busy()).toBe(false);
  });

  it("draws from the nearest baked scale and sharpens in a later frame", () => {
    const { frame, cam, painted, layer } = setup({ cost: 5, budget: 4 });
    cam.x = 16; // two chunks visible: 0,0 and 1,0
    frame(); // both have nothing to fall back on, so both are painted
    cam.zoom = 3.5; // wants k = 4
    frame();
    // The first is sharpened within the budget, the second falls back to k = 2.
    expect(painted.filter((p) => p.endsWith("@4"))).toEqual(["0,0@4"]);
    expect(layer.stats.fallbacks).toBe(1);
    expect(layer.busy()).toBe(true);
    for (let i = 0; i < 50 && layer.busy(); i++) frame();
    expect(layer.busy()).toBe(false);
  });

  it("drops the least recently drawn chunks above the memory cap", () => {
    // Each k=2 chunk is 32 × 32 × 4 = 4 KiB.
    const { frame, cam, layer } = setup({ budget: 0, maxBytes: 4096 * 2 });
    frame();
    cam.x = 120;
    cam.y = 120;
    frame();
    cam.x = 8;
    cam.y = 120;
    frame();
    expect(layer.stats.evicted).toBeGreaterThan(0);
    expect(layer.heldBytes).toBeLessThanOrEqual(4096 * 2);
  });

  it("forgets invalidated chunks", () => {
    const { frame, layer, painted } = setup({ budget: 0 });
    frame();
    layer.invalidate(0, 0);
    frame();
    expect(painted).toEqual(["0,0@2"]);
  });
});
