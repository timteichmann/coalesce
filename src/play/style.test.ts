// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { PLAIN_SKIN } from "../art/ui.ts";
import { setCanvasFactory } from "../engine/bake.ts";
import { Gfx, type Draw2D } from "../engine/gfx.ts";
import { colour } from "../engine/palette.ts";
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

  // WCAG contrast of two palette colours, 1 (none) to 21 (black on white).
  const contrast = (a: string, b: string) => {
    const lum = (k: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(colour(k).slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi! + 0.05) / (lo! + 0.05);
  };

  it("keep all text readable, at least 4.5 : 1 against what it sits on", () => {
    const low: string[] = [];
    for (const era of gameCatalog().eras) {
      const s = eraStyle(era.id);
      for (const [what, fg, bg] of [["text on panel", s.text, s.panel], ["note on panel", s.note, s.panel], ["label on button", s.label, s.face]] as const) {
        const c = contrast(fg, bg);
        if (c < 4.5) low.push(`${era.id}: ${what} ${c.toFixed(2)}`);
      }
    }
    expect(low).toEqual([]);
  });
});
