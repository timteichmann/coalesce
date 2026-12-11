// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { setCanvasFactory } from "./bake.ts";
import { Camera } from "./camera.ts";
import type { Draw2D } from "./gfx.ts";
import { Sprite } from "./sprites.ts";
import { WorldPainter } from "./world.ts";

function setup(zoom: number) {
  const canvas = new FakeCanvas(200, 200);
  const ctx = canvas.getContext("2d") as unknown as Draw2D;
  const cam = new Camera();
  cam.setView(200, 200);
  cam.setBounds({ x: 0, y: 0, w: 1000, h: 1000 });
  cam.x = 100;
  cam.y = 100;
  cam.zoom = zoom;
  const p = new WorldPainter(ctx);
  p.begin(cam);
  return { canvas, ctx, cam, p };
}

describe("WorldPainter", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  it("lets neighbouring tiles share edges at fractional zoom", () => {
    const { p } = setup(2.37);
    for (let t = 0; t < 20; t++) {
      const a = p.edges(t * 16, 0, 16, 16);
      const b = p.edges((t + 1) * 16, 0, 16, 16);
      expect(a[0] + a[2]).toBe(b[0]);
    }
  });

  it("smooths only between whole-number zooms", () => {
    expect(setup(3).ctx.imageSmoothingEnabled).toBe(false);
    expect(setup(2.5).ctx.imageSmoothingEnabled).toBe(true);
  });

  it("draws from a copy pre-scaled to the next whole zoom", () => {
    const { p } = setup(2.5);
    const s = new Sprite("dot", ["r"]);
    p.sprite(s, 100, 100);
    expect(p.draws).toBe(1);
    expect(s.image("normal", 3).width).toBe(3);
  });

  it("skips sprites off screen", () => {
    const { p } = setup(1);
    p.sprite(new Sprite("far", ["r"]), 900, 900);
    expect(p.draws).toBe(0);
  });
});
