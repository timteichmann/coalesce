// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Text always fits its box: every screenshot scene is drawn on the
// screenshot screens and on two small phones, and no text given a box
// width (TextOpts.width) may be wider than it. Such text is cut short with
// "..." on screen; this test makes sure that never has to happen.

import { describe, expect, it } from "vitest";
import { textOverflows } from "../src/engine/gfx.ts";
import { installFakeCanvas } from "./fakeCanvas.ts";
import { SCENES, SCREENS, render } from "./scenes.ts";

const SMALL_PHONES = [
  { name: "small-phone", w: 360, h: 740, dpr: 3 },
  { name: "tiny-phone", w: 320, h: 568, dpr: 2 },
  { name: "small-phone-landscape", w: 740, h: 360, dpr: 3 },
] as const;

describe("text fit", () => {
  // One test a scene, so a run can take some of them (vitest -t).
  for (const [name, make] of Object.entries(SCENES)) {
    it(`keeps every text of ${name} inside its box on every screen`, () => {
      installFakeCanvas();
      const found: string[] = [];
      for (const screen of [...SCREENS, ...SMALL_PHONES]) {
        textOverflows.length = 0;
        render(make, screen);
        for (const o of textOverflows) found.push(`${name} on ${screen.name}: "${o.text}" needs ${o.needed} px, box ${o.width}`);
      }
      textOverflows.length = 0;
      expect([...new Set(found)]).toEqual([]);
    });
  }
});
