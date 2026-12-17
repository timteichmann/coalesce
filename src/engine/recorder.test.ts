// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { bake, setCanvasFactory } from "./bake.ts";
import { setProbeSink } from "./debug.ts";
import { Gfx, type Draw2D } from "./gfx.ts";
import { Recorder } from "./recorder.ts";
import { Sprite } from "./sprites.ts";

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

  it("times comparing frames, unchanged or not, for the probe", () => {
    const names: string[] = [];
    setProbeSink({ section: (name) => names.push(name) });
    try {
      const rec = new Recorder(new FakeCanvas(20, 20).getContext("2d") as unknown as Draw2D);
      frame(rec, (g) => g.rect(1, 1, 3, 3, "r"));
      frame(rec, (g) => g.rect(1, 1, 3, 3, "r"));
      frame(rec, (g) => g.rect(2, 1, 3, 3, "r"));
    } finally {
      setProbeSink(null);
    }
    expect(names).toEqual(["diff", "diff", "diff"]);
  });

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

  it("draws parts of an image (a sprite sheet) as direct drawing would, and repaints a changed part", () => {
    const sheet = bake(4, 2, (ctx) => {
      ctx.fillStyle = "#ff0000";
      ctx.fillRect(0, 0, 2, 2);
      ctx.fillStyle = "#0000ff";
      ctx.fillRect(2, 0, 2, 2);
    });
    const direct = new FakeCanvas(20, 20);
    const viaRec = new FakeCanvas(20, 20);
    const part = (ctx: Draw2D, sx: number) => ctx.drawImage(sheet, sx, 0, 2, 2, 4, 4, 6, 6);
    part(direct.getContext("2d") as unknown as Draw2D, 2);
    const rec = new Recorder(viaRec.getContext("2d") as unknown as Draw2D);
    rec.setSize(20, 20);
    const draw = (sx: number) => {
      rec.begin();
      part(rec, sx);
      return rec.end();
    };
    expect(draw(2)).toBe(true);
    expect(viaRec.data).toEqual(direct.data);
    expect(draw(2)).toBe(false);
    // The other part of the same sheet: a change, repainted where it is drawn.
    expect(draw(0)).toBe(true);
    expect(viaRec.pixel(6, 6)).toEqual([255, 0, 0, 255]);
    expect(rec.stats.painted).toBeLessThan(2);
  });

  it("skips frames identical to the last one", () => {
    const canvas = new FakeCanvas(20, 20);
    const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
    expect(frame(rec, (g) => g.rect(0, 0, 2, 2, "r"))).toBe(true);
    expect(frame(rec, (g) => g.rect(0, 0, 2, 2, "r"))).toBe(false);
    expect(frame(rec, (g) => g.rect(0, 0, 3, 2, "r"))).toBe(true);
    expect(rec.stats).toEqual({ presented: 2, unchanged: 1, painted: 2 });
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

  describe("repainting only what changed", () => {
    const SIZE = 40;
    /** A scene on a 40×40 canvas (scale 2): ground, a patch, and a few things that may move. */
    const scene = (o: { x?: number; flip?: boolean; inClip?: number; extra?: boolean; big?: number }) => (g: Gfx) => {
      g.rect(0, 0, 20, 20, "G");
      g.rect(12, 12, 6, 6, "r", 0.5);
      g.sprite(dot, o.x ?? 2, 3, { flipX: o.flip ?? false });
      g.clip(0, 14, 10, 6, () => g.rect(o.inClip ?? 1, 15, 3, 3, "B"));
      if (o.extra) g.rect(15, 1, 2, 2, "6");
      if (o.big) g.rect(0, 0, o.big, o.big, "z", 0.5);
    };
    let dot: Sprite;
    beforeAll(() => {
      dot = new Sprite("dot", ["rC.", ".r."]);
    });

    /** Records frames into a damage-repainting recorder and checks each against direct drawing. */
    function check(frames: ((g: Gfx) => void)[]): { canvas: FakeCanvas; rec: Recorder } {
      const canvas = new FakeCanvas(SIZE, SIZE);
      const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
      rec.setSize(SIZE, SIZE);
      for (const draw of frames) {
        frame(rec, draw);
        const direct = new FakeCanvas(SIZE, SIZE);
        const g = new Gfx(direct.getContext("2d") as unknown as Draw2D);
        g.begin(2, 20, 20);
        draw(g);
        expect(canvas.data).toEqual(direct.data);
      }
      return { canvas, rec };
    }

    /** Marks a far corner pixel behind the recorder's back; it survives only if the next frame doesn't repaint it. */
    function mark(canvas: FakeCanvas): () => boolean {
      const i = ((SIZE - 1) * SIZE + SIZE - 1) * 4;
      canvas.data[i] = 1;
      return () => canvas.data[i] === 1;
    }

    it("gives the same pixels as a full repaint as things move, flip and change inside clips", () => {
      check([scene({}), scene({ x: 3 }), scene({ x: 3, flip: true }), scene({ x: 5, inClip: 4 }), scene({ x: 5 }), scene({ x: 2 })]);
    });

    it("leaves pixels away from the changed draws alone", () => {
      const { canvas, rec } = check([scene({})]);
      const kept = mark(canvas);
      frame(rec, scene({ x: 3 }));
      expect(kept()).toBe(true);
      expect(rec.stats.painted).toBeLessThan(1.5);
    });

    it("repaints only draws added or removed, and whole when most of the canvas changes", () => {
      const { canvas, rec } = check([scene({})]);
      let kept = mark(canvas);
      frame(rec, scene({ extra: true }));
      expect(kept()).toBe(true);
      frame(rec, scene({ extra: true, big: 2 }));
      expect(kept()).toBe(true);
      frame(rec, scene({ big: 2 }));
      expect(kept()).toBe(true);
      expect(rec.stats.painted).toBeLessThan(1.2);
      frame(rec, scene({ extra: true, big: 18 }));
      expect(kept()).toBe(false);
      expect(rec.stats.painted).toBeGreaterThan(2);
    });

    it("repaints whole with ?nodamage and after invalidate()", () => {
      const { canvas, rec } = check([scene({})]);
      rec.repaintChanged = false;
      let kept = mark(canvas);
      frame(rec, scene({ x: 3 }));
      expect(kept()).toBe(false);
      rec.repaintChanged = true;
      rec.invalidate();
      kept = mark(canvas);
      frame(rec, scene({ x: 2 }));
      expect(kept()).toBe(false);
    });

    it("counts a frame whose changes fall off the canvas as unchanged", () => {
      const { rec } = check([scene({ x: 30 })]);
      expect(frame(rec, scene({ x: 31 }))).toBe(false);
      expect(rec.stats).toEqual({ presented: 1, unchanged: 1, painted: 1 });
    });
  });
});
