// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { setCanvasFactory } from "./bake.ts";
import { Gfx, type Draw2D, type PanelDeco } from "./gfx.ts";
import { PALETTE } from "./palette.ts";
import { Sprite } from "./sprites.ts";

function rgb(key: string): [number, number, number, number] {
  const h = PALETTE[key]!;
  return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
}

function setup(w: number, h: number, scale: number) {
  const canvas = new FakeCanvas(w * scale, h * scale);
  const g = new Gfx(canvas.getContext("2d") as unknown as Draw2D);
  g.begin(scale, w, h);
  return { canvas, g };
}

describe("Gfx", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  it("scales and snaps rects to whole logical pixels", () => {
    const { canvas, g } = setup(4, 4, 3);
    g.rect(0.6, 0.4, 1, 1, "r");
    expect(canvas.pixel(3, 0)).toEqual(rgb("r"));
    expect(canvas.pixel(5, 2)).toEqual(rgb("r"));
    expect(canvas.pixel(2, 0)[3]).toBe(0);
    expect(canvas.pixel(6, 0)[3]).toBe(0);
  });

  it("covers the whole canvas, past the rounded-down logical size and inside layers", () => {
    // 14 × 11 device pixels at scale 3: 4 × 3 logical, with 2 device pixels left over each way.
    const canvas = new FakeCanvas(14, 11);
    const g = new Gfx(canvas.getContext("2d") as unknown as Draw2D);
    g.begin(3, 4, 3);
    g.layer(2, 1, 1, () => g.cover("r"));
    for (const [x, y] of [[0, 0], [13, 0], [0, 10], [13, 10]] as const) expect(canvas.pixel(x, y)).toEqual(rgb("r"));
  });

  it("draws panels outlined in their deepest tone, with cut corners and light from the top left", () => {
    const { canvas, g } = setup(10, 10, 1);
    g.panel(0, 0, 10, 10, "c", "raised");
    expect(canvas.pixel(0, 0)[3]).toBe(0);
    expect(canvas.pixel(1, 0)).toEqual(rgb("a"));
    // Lit from the top left: a bright rim, a shaded foot, the middle as it is.
    const bright = (p: readonly number[]) => p[0]! + p[1]! + p[2]!;
    const face = bright(rgb("c"));
    expect(canvas.pixel(4, 4)).toEqual(rgb("c"));
    expect(bright(canvas.pixel(5, 1))).toBeGreaterThan(face);
    expect(bright(canvas.pixel(5, 8))).toBeLessThan(face);
    expect(bright(canvas.pixel(8, 5))).toBeLessThan(face);
    // Sunk in: shadow under the top edge, light along the foot.
    g.panel(0, 0, 10, 10, "c", "inset");
    expect(bright(canvas.pixel(5, 1))).toBeLessThan(face);
    expect(bright(canvas.pixel(5, 8))).toBeGreaterThan(face);
    expect(canvas.pixel(4, 4)).toEqual(rgb("c"));
  });

  it("gives a button a front edge under its face, which keeps its colour", () => {
    const { canvas, g } = setup(20, 16, 1);
    g.panel(0, 0, 20, 16, "l", "button");
    expect(canvas.pixel(10, 7)).toEqual(rgb("l"));
    expect(canvas.pixel(10, 13)).toEqual(rgb("k"));
  });

  it("only ever darkens the middle of a card, so text keeps its contrast", () => {
    const { canvas, g } = setup(80, 60, 1);
    g.panel(0, 0, 80, 60, "c", "raised");
    const face = rgb("c");
    for (let y = 4; y < 56; y++) for (let x = 3; x < 77; x++) canvas.pixel(x, y).forEach((v, i) => expect(v).toBeLessThanOrEqual(face[i]!));
    expect(canvas.pixel(35, 20)).toEqual(face);
  });

  it("paints a panel's decoration once into the baked panel", () => {
    const { canvas, g } = setup(10, 10, 1);
    let paints = 0;
    const deco: PanelDeco = {
      id: "dot",
      paint(ctx, w, h) {
        paints++;
        ctx.fillStyle = PALETTE["r"]!;
        ctx.fillRect(Math.floor(w / 2), Math.floor(h / 2), 1, 1);
      },
    };
    g.panel(0, 0, 10, 10, "c", "raised", 1, deco);
    g.panel(0, 0, 10, 10, "c", "raised", 1, deco);
    expect(paints).toBe(1);
    expect(canvas.pixel(5, 5)).toEqual(rgb("r"));
    // The plain panel of the same size is a different image.
    g.panel(0, 0, 10, 10, "c", "raised");
    expect(canvas.pixel(5, 5)).toEqual(rgb("c"));
  });

  it("draws text aligned and with a drop shadow", () => {
    const { canvas, g } = setup(20, 12, 1);
    const w = g.text("I", 10, 0, { key: "6", shadow: "0", align: "center" });
    expect(w).toBe(3);
    // "I" is ### on its top row, starting at x = 10 - 1.
    expect(canvas.pixel(9, 0)).toEqual(rgb("6"));
    expect(canvas.pixel(11, 0)).toEqual(rgb("6"));
    expect(canvas.pixel(8, 0)[3]).toBe(0);
    // Shadow shows below the bottom row.
    expect(canvas.pixel(10, 7)).toEqual(rgb("0"));
  });

  it("mirrors sprites in place", () => {
    const { canvas, g } = setup(6, 1, 1);
    const s = new Sprite("pair", ["rC"]);
    g.sprite(s, 2, 0);
    expect(canvas.pixel(2, 0)).toEqual(rgb("r"));
    expect(canvas.pixel(3, 0)).toEqual(rgb("C"));
    g.sprite(s, 2, 0, { flipX: true });
    expect(canvas.pixel(2, 0)).toEqual(rgb("C"));
    expect(canvas.pixel(3, 0)).toEqual(rgb("r"));
  });

  it("casts soft shadows in ink at partial opacity", () => {
    const { canvas, g } = setup(8, 4, 1);
    g.rect(0, 0, 8, 4, "6");
    g.shadow(4, 2, 6, 2, 0.5);
    const [r] = canvas.pixel(4, 2);
    expect(r).toBeLessThan(rgb("6")[0]);
    expect(r).toBeGreaterThan(rgb("0")[0]);
    expect(canvas.pixel(0, 0)).toEqual(rgb("6"));
  });
});
