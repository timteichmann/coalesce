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
  let placeholders = 0;
  const ctx = {
    drawImage: (img: Baked, _x: number, _y: number, w: number) => void drawn.push({ img, w }),
    fillStyle: "",
    fillRect: () => void placeholders++,
  } as unknown as Draw2D;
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
    placeholders = 0;
    layer.draw(ctx, cam, edges);
  };
  /** Runs frames until nothing is left to bake. */
  const settle = () => {
    for (let i = 0; i < 100 && (i === 0 || layer.busy()); i++) frame();
  };
  return { layer, cam, frame, settle, drawn, painted, placeholders: () => placeholders };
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

  it("bakes a chunk with nothing yet at scale 1 first, and shows the rest as placeholders past the budget", () => {
    const { frame, settle, cam, drawn, painted, placeholders, layer } = setup({ cost: 10 });
    cam.x = 16; // two chunks visible: 0,0 and 1,0
    frame();
    expect(painted).toEqual(["0,0@1"]);
    expect(drawn).toHaveLength(1);
    expect(placeholders()).toBe(1);
    expect(layer.busy()).toBe(true);
    settle();
    expect(layer.busy()).toBe(false);
    frame();
    expect(placeholders()).toBe(0);
    expect(drawn.map((d) => d.w)).toEqual([16, 16]);
    expect(layer.stats.placeholders).toBeGreaterThan(0);
  });

  it("pre-bakes neighbouring scales and nearby chunks in spare budget", () => {
    const { frame, painted, layer } = setup({ cost: 1, budget: 100 });
    frame();
    expect(painted).toContain("0,0@1");
    expect(painted).toContain("0,0@3");
    expect(painted).toContain("1,1@2");
    frame();
    expect(painted).toContain("0,0@2");
    expect(layer.busy()).toBe(false);
  });

  it("prebakes scale 1 of every chunk nearest first, a budget at a time", () => {
    const { layer, cam, painted } = setup({ cost: 1 });
    cam.x = 40; // chunk 2,0
    expect(layer.prebake(cam, 3)).toBe(true);
    expect(painted[0]).toBe("2,0@1");
    expect(painted.length).toBe(3);
    while (layer.prebake(cam, 10));
    expect(new Set(painted).size).toBe(64);
    expect(painted.every((p) => p.endsWith("@1"))).toBe(true);
    expect(layer.prebake(cam, 10)).toBe(false);
  });

  it("draws from the nearest baked scale and sharpens in a later frame", () => {
    const { frame, settle, cam, painted, layer } = setup({ cost: 5, budget: 4 });
    cam.x = 16; // two chunks visible: 0,0 and 1,0
    settle();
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
    // Each k=1 chunk is 16 × 16 × 4 = 1 KiB; a budget of 1 bakes one chunk a frame.
    const { frame, cam, layer } = setup({ budget: 1, maxBytes: 1024 });
    frame();
    cam.x = 120;
    cam.y = 120;
    frame();
    cam.x = 8;
    cam.y = 120;
    frame();
    expect(layer.stats.evicted).toBeGreaterThan(0);
    expect(layer.heldBytes).toBeLessThanOrEqual(1024);
  });

  it("forgets invalidated chunks", () => {
    const { frame, layer, painted } = setup({ budget: 1 });
    frame();
    layer.invalidate(0, 0);
    frame();
    expect(painted).toEqual(["0,0@1"]);
  });
});
