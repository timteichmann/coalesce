// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { bake, setCanvasFactory } from "./bake.ts";
import { Gfx, type Draw2D } from "./gfx.ts";
import { Recorder } from "./recorder.ts";

function frame(rec: Recorder, draw: (g: Gfx) => void): boolean {
  rec.begin();
  const g = new Gfx(rec);
  g.begin(2, 10, 10);
  draw(g);
  return rec.end();
}

describe("Recorder", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  it("replays a frame exactly as direct drawing would", () => {
    const direct = new FakeCanvas(20, 20);
    const viaRec = new FakeCanvas(20, 20);
    const img = bake(2, 2, (ctx) => {
      ctx.fillStyle = "#00ff00";
      ctx.fillRect(0, 0, 1, 2);
    });
    const draw = (g: Gfx) => {
      g.rect(1, 1, 3, 3, "r");
      g.image(img, 5, 5, 0.5);
      g.clip(0, 0, 4, 10, () => g.rect(0, 6, 10, 2, "C"));
    };
    const g = new Gfx(direct.getContext("2d") as unknown as Draw2D);
    g.begin(2, 10, 10);
    draw(g);
    const rec = new Recorder(viaRec.getContext("2d") as unknown as Draw2D);
    expect(frame(rec, draw)).toBe(true);
    expect(viaRec.data).toEqual(direct.data);
  });

  it("skips frames identical to the last one", () => {
    const canvas = new FakeCanvas(20, 20);
    const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
    expect(frame(rec, (g) => g.rect(0, 0, 2, 2, "r"))).toBe(true);
    expect(frame(rec, (g) => g.rect(0, 0, 2, 2, "r"))).toBe(false);
    expect(frame(rec, (g) => g.rect(0, 0, 3, 2, "r"))).toBe(true);
    expect(rec.stats).toEqual({ presented: 2, unchanged: 1 });
  });

  it("compares images by identity", () => {
    const canvas = new FakeCanvas(20, 20);
    const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
    const a = bake(1, 1, () => {});
    const b = bake(1, 1, () => {});
    expect(frame(rec, (g) => g.image(a, 0, 0))).toBe(true);
    expect(frame(rec, (g) => g.image(a, 0, 0))).toBe(false);
    expect(frame(rec, (g) => g.image(b, 0, 0))).toBe(true);
  });

  it("replays after invalidate() and always with skipping off", () => {
    const canvas = new FakeCanvas(20, 20);
    const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
    frame(rec, (g) => g.rect(0, 0, 2, 2, "r"));
    rec.invalidate();
    expect(frame(rec, (g) => g.rect(0, 0, 2, 2, "r"))).toBe(true);
    rec.skipUnchanged = false;
    expect(frame(rec, (g) => g.rect(0, 0, 2, 2, "r"))).toBe(true);
  });
});
