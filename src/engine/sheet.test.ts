// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { bake, setCanvasFactory } from "./bake.ts";
import type { Draw2D } from "./gfx.ts";
import { commitSheets, place } from "./sheet.ts";
import { Sprite } from "./sprites.ts";

describe("sprite sheets", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  it("draw a sprite from its own image until the next commit, then from a page", () => {
    const s = new Sprite("sheet-test", ["r.", "rC"]);
    const own = s.part("normal", 3);
    expect(own.img).toBe(s.image("normal", 3));
    commitSheets();
    const shared = s.part("normal", 3);
    expect(shared.img).not.toBe(own.img);
    expect([shared.sw, shared.sh]).toEqual([6, 6]);
    expect(s.part("normal", 3)).toBe(shared);
  });

  it("draw the same pixels from a page as from the sprite's own image", () => {
    const s = new Sprite("sheet-same", ["rCr", ".C.", "CCC"]);
    const own = s.image("normal", 2);
    s.part("normal", 2);
    commitSheets();
    const pt = s.part("normal", 2);
    const draw = (from: (ctx: Draw2D) => void) => {
      const c = new FakeCanvas(30, 30);
      from(c.getContext("2d") as unknown as Draw2D);
      return c.data;
    };
    expect(draw((ctx) => ctx.drawImage(pt.img, pt.sx, pt.sy, pt.sw, pt.sh, 3, 4, 15, 15))).toEqual(draw((ctx) => ctx.drawImage(own, 3, 4, 15, 15)));
  });

  it("repeat each copy's edge pixels around it, so smoothing at an edge only meets the copy itself", () => {
    const img = bake(2, 1, (ctx) => {
      ctx.fillStyle = "#ff0000";
      ctx.fillRect(0, 0, 1, 1);
      ctx.fillStyle = "#0000ff";
      ctx.fillRect(1, 0, 1, 1);
    });
    const slot = place(img)!;
    commitSheets();
    const pt = slot.ready!;
    const page = pt.img as unknown as FakeCanvas;
    expect(page.pixel(pt.sx - 1, pt.sy)).toEqual([255, 0, 0, 255]);
    expect(page.pixel(pt.sx + 2, pt.sy)).toEqual([0, 0, 255, 255]);
    expect(page.pixel(pt.sx, pt.sy - 1)).toEqual([255, 0, 0, 255]);
    expect(page.pixel(pt.sx + 1, pt.sy + 1)).toEqual([0, 0, 255, 255]);
  });

  it("leave large images on their own", () => {
    expect(place(bake(300, 10, () => {}))).toBeNull();
  });
});
