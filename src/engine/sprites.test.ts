// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, describe, expect, it } from "vitest";
import { setCanvasFactory } from "./bake.ts";
import { PALETTE, fill, glowKey } from "./palette.ts";
import { Sprite, paintParsed, parseRows } from "./sprites.ts";

function recorder(log: string[]) {
  return (width: number, height: number) => {
    const ctx = {
      imageSmoothingEnabled: true,
      fillStyle: "",
      fillRect(x: number, y: number, w: number, h: number) {
        log.push(`${this.fillStyle} ${x},${y},${w},${h}`);
      },
    };
    return { width, height, getContext: () => ctx };
  };
}

describe("parseRows", () => {
  it("reads size and keys", () => {
    const p = parseRows("t", ["0a.", ".a0"]);
    expect(p.width).toBe(3);
    expect(p.height).toBe(2);
    expect(p.keys.join("")).toBe("0a..a0");
  });

  it("names the sprite, row and column of an unknown key", () => {
    expect(() => parseRows("rock", ["0a", "0!"])).toThrow('sprite "rock" row 1 column 1: unknown palette key "!"');
  });

  it("rejects ragged rows", () => {
    expect(() => parseRows("rock", ["000", "00"])).toThrow(/row 1 is 2 wide, expected 3/);
  });
});

describe("Sprite", () => {
  afterEach(() => setCanvasFactory(null));

  it("bakes each variant and scale once, merging colour runs", () => {
    const log: string[] = [];
    setCanvasFactory(recorder(log));
    const s = new Sprite("t", ["aab", ".b."]);
    const img = s.image("normal", 2);
    expect(img.width).toBe(6);
    expect(img.height).toBe(4);
    expect(log).toEqual([`${PALETTE["a"]} 0,0,4,2`, `${PALETTE["b"]} 4,0,2,2`, `${PALETTE["b"]} 2,2,2,2`]);
    expect(s.image("normal", 2)).toBe(img);
    log.length = 0;
    s.image("ink", 1);
    expect(log).toEqual([`${PALETTE["0"]} 0,0,3,1`, `${PALETTE["0"]} 1,1,1,1`]);
  });

  it("keeps the soft ink rim of a shadow, but not in a flash", () => {
    const rim = glowKey("0", 0);
    const s = new Sprite("soft", [`${rim}0`]);
    const fills = (variant: "ink" | "white") => {
      const seen: string[] = [];
      const ctx = { set fillStyle(v: string) { seen.push(v); }, fillRect() {} };
      paintParsed(ctx as unknown as CanvasRenderingContext2D, s.parse(), variant, 1);
      return seen;
    };
    expect(fills("ink")).toEqual([fill(rim), PALETTE["0"]]);
    expect(fills("white")).toEqual([PALETTE["*"]]);
  });

  it("paints glow see-through, and leaves it out of flashes and shadows", () => {
    const log: string[] = [];
    setCanvasFactory(recorder(log));
    const g = glowKey("a", 0);
    const s = new Sprite("glow", [`${g}a${g}`]);
    s.image("normal", 1);
    expect(log).toEqual([`${fill(g)} 0,0,1,1`, `${PALETTE["a"]} 1,0,1,1`, `${fill(g)} 2,0,1,1`]);
    log.length = 0;
    s.image("white", 1);
    expect(log).toEqual([`${PALETTE["*"]} 1,0,1,1`]);
  });
});
