// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, describe, expect, it } from "vitest";
import { bake, bakedCount, setCanvasFactory } from "./bake.ts";

function stubFactory(log: string[]) {
  return (width: number, height: number) => {
    const ctx = {
      imageSmoothingEnabled: true,
      fillRect: (x: number, y: number, w: number, h: number) => log.push(`fill ${x},${y},${w},${h}`),
    };
    return { width, height, getContext: () => ctx };
  };
}

describe("bake", () => {
  afterEach(() => setCanvasFactory(null));

  it("paints once on a surface of whole pixels with smoothing off", () => {
    const log: string[] = [];
    setCanvasFactory(stubFactory(log));
    const before = bakedCount();
    let smoothing: boolean | undefined;
    const img = bake(3.2, 2, (ctx) => {
      smoothing = ctx.imageSmoothingEnabled;
      ctx.fillRect(0, 0, 1, 1);
    });
    expect(img.width).toBe(4);
    expect(img.height).toBe(2);
    expect(smoothing).toBe(false);
    expect(log).toEqual(["fill 0,0,1,1"]);
    expect(bakedCount()).toBe(before + 1);
  });
});
