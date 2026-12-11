// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { FakeCanvas } from "./fakeCanvas.ts";
import { encodePng } from "./png.ts";

describe("FakeCanvas", () => {
  it("fills pixels whose centres are covered, scaled and clipped", () => {
    const c = new FakeCanvas(8, 8);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(1, 1, 1, 1);
    expect(c.pixel(1, 1)[3]).toBe(0);
    expect(c.pixel(2, 2)).toEqual([255, 0, 0, 255]);
    expect(c.pixel(3, 3)).toEqual([255, 0, 0, 255]);
    expect(c.pixel(4, 4)[3]).toBe(0);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 2, 4);
    ctx.clip();
    ctx.fillStyle = "#0000ff";
    ctx.fillRect(0, 0, 4, 4);
    ctx.restore();
    expect(c.pixel(3, 0)).toEqual([0, 0, 255, 255]);
    expect(c.pixel(4, 0)[3]).toBe(0);
  });

  it("blends with globalAlpha and rgba colours", () => {
    const c = new FakeCanvas(1, 1);
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 1, 1);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillRect(0, 0, 1, 1);
    expect(c.pixel(0, 0)[0]).toBeCloseTo(128, -1);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1, 1);
    expect(c.pixel(0, 0)[0]).toBeCloseTo(191, -1);
  });

  it("draws images nearest-neighbour, scaled and mirrored", () => {
    const src = new FakeCanvas(2, 1);
    const sctx = src.getContext("2d")!;
    sctx.fillStyle = "#ff0000";
    sctx.fillRect(0, 0, 1, 1);
    sctx.fillStyle = "#00ff00";
    sctx.fillRect(1, 0, 1, 1);
    const dst = new FakeCanvas(4, 2);
    const ctx = dst.getContext("2d")!;
    ctx.drawImage(src, 0, 0, 4, 2);
    expect(dst.pixel(1, 1)).toEqual([255, 0, 0, 255]);
    expect(dst.pixel(2, 0)).toEqual([0, 255, 0, 255]);
    ctx.setTransform(-1, 0, 0, 1, 4, 0);
    ctx.drawImage(src, 0, 0, 4, 2);
    expect(dst.pixel(0, 0)).toEqual([0, 255, 0, 255]);
    expect(dst.pixel(3, 0)).toEqual([255, 0, 0, 255]);
  });
});

describe("encodePng", () => {
  it("writes a valid header and the pixels", () => {
    const rgba = new Uint8Array([255, 0, 0, 255, 0, 255, 0, 128]);
    const png = encodePng(2, 1, rgba);
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(String.fromCharCode(...png.subarray(12, 16))).toBe("IHDR");
    const idatLen = new DataView(png.buffer).getUint32(33);
    const raw = inflateSync(png.subarray(41, 41 + idatLen));
    expect([...raw]).toEqual([0, ...rgba]);
  });
});
