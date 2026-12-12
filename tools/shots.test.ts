// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Screenshots without a browser: every scene on a few screens, drawn on the
// software canvas and written to shots/*.png. Runs only with SHOTS=1
// (npm run shots), so plain test runs stay quick and write nothing.

import { mkdirSync, writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { installFakeCanvas } from "./fakeCanvas.ts";
import { encodePng } from "./png.ts";
import { SCENES, SCREENS, render } from "./scenes.ts";

describe.runIf(process.env["SHOTS"])("shots", () => {
  it("renders every scene on every screen", () => {
    installFakeCanvas();
    mkdirSync("shots", { recursive: true });
    for (const [name, make] of Object.entries(SCENES).filter(([n]) => !process.env["ONLY"] || n.startsWith(process.env["ONLY"]))) {
      for (const screen of SCREENS) {
        const r = render(make, screen);
        const file = `shots/${name}-${screen.name}.png`;
        writeFileSync(file, encodePng(r.canvas.width, r.canvas.height, r.canvas.data));
        console.log(`wrote ${file} (${r.width}×${r.height} @${r.scale})`);
      }
    }
  });
});
