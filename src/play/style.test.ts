// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { PLAIN_SKIN } from "../art/ui.ts";
import { setCanvasFactory } from "../engine/bake.ts";
import { Gfx, type Draw2D } from "../engine/gfx.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { buttonPanel, eraStyle, framePanel } from "./style.ts";

describe("era styles", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  it("dress every era's interface in its own skin", () => {
    const eras = gameCatalog().eras;
    for (const era of eras) expect(eraStyle(era.id).skin, era.id).not.toBe(PLAIN_SKIN);
    expect(new Set(eras.map((e) => eraStyle(e.id).skin)).size).toBe(eras.length);
  });

  it("keep decorations inside the panel and its cut corners", () => {
    for (const era of gameCatalog().eras) {
      const style = eraStyle(era.id);
      // A bar, a card and a small button.
      for (const [w, h] of [[120, 15], [90, 70], [15, 13]] as const) {
        const canvas = new FakeCanvas(w + 4, h + 4);
        const g = new Gfx(canvas.getContext("2d") as unknown as Draw2D);
        g.begin(1, w + 4, h + 4);
        if (w > 20) framePanel(g, style, 2, 2, w, h);
        else buttonPanel(g, style, 2, 2, w, h);
        for (const [x, y] of [[2, 2], [w + 1, 2], [2, h + 1], [w + 1, h + 1], [1, 5], [w + 2, 5], [5, 1], [5, h + 2]]) {
          expect(canvas.pixel(x!, y!)[3], `${era.id} ${w}x${h} at ${x},${y}`).toBe(0);
        }
      }
    }
  });
});
