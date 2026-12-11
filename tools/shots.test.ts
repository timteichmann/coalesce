// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Screenshots without a browser: every scene on a few screens, drawn on the
// software canvas and written to shots/*.png. Runs only with SHOTS=1
// (npm run shots), so plain test runs stay quick and write nothing.

import { mkdirSync, writeFileSync } from "node:fs";
import { describe, it } from "vitest";
import { fit } from "../src/engine/display.ts";
import { Gfx, type Draw2D } from "../src/engine/gfx.ts";
import { SceneManager, type Scene } from "../src/engine/scene.ts";
import { newState } from "../src/core/state.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { tap } from "../src/game/rules.ts";
import { World } from "../src/game/world.ts";
import type { Summary } from "../src/core/stats.ts";
import type { Menu, MenuPage } from "../src/menu/menu.ts";
import { TitleScene } from "../src/menu/title.ts";
import { GameScene } from "../src/play/scene.ts";
import { FakeCanvas, installFakeCanvas } from "./fakeCanvas.ts";
import { encodePng } from "./png.ts";

const SCREENS = [
  { name: "phone", w: 412, h: 915, dpr: 2.625 },
  { name: "phone-landscape", w: 915, h: 412, dpr: 2.625 },
  { name: "tablet", w: 768, h: 1024, dpr: 2 },
] as const;

/** Stats as after about half an hour of play, for the stats page. */
const SAMPLE_STATS: Summary = {
  activeMs: 1_874_000,
  sessions: 3,
  count: { plot: 4 },
  merges: 312,
  taps: 655,
  mergeGap: 2350,
  tapGap: 820,
  mergeHold: 610,
  mergeDist: 2.2,
  eras: [1_712_000],
};

/** A fresh game with a few items tapped out of the start spawners, optionally with a menu page open. */
function startedGame(page?: MenuPage): () => Scene {
  return () => {
    const world = World.fromSave(gameCatalog(), newState(7));
    for (const s of world.spawners) for (let i = 0; i < 4; i++) tap(world, { x: s.x, y: s.y });
    const actions = { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} };
    // A fixed clock keeps the animals in the same places on every run.
    const scene = new GameScene(world, () => {}, actions, () => 0);
    if (page) (scene as unknown as { menu: Menu }).menu.show(page);
    return scene;
  };
}

const SCENES: Record<string, () => Scene> = {
  title: () => new TitleScene(),
  game: startedGame(),
  "menu-stats": startedGame("stats"),
  "menu-reset": startedGame("reset"),
};

describe.runIf(process.env["SHOTS"])("shots", () => {
  it("renders every scene on every screen", () => {
    installFakeCanvas();
    mkdirSync("shots", { recursive: true });
    for (const [name, make] of Object.entries(SCENES)) {
      for (const screen of SCREENS) {
        const f = fit(screen.w, screen.h, screen.dpr);
        const canvas = new FakeCanvas(f.deviceW, f.deviceH);
        const ctx = canvas.getContext("2d") as unknown as Draw2D;
        const scenes = new SceneManager(f);
        scenes.go(make());
        // Enough frames for the chunk layer to bake what it shows.
        for (let i = 0; i < 3; i++) scenes.update(1 / 60);
        scenes.draw({ ctx, gfx: new Gfx(ctx), fit: f });
        const file = `shots/${name}-${screen.name}.png`;
        writeFileSync(file, encodePng(canvas.width, canvas.height, canvas.data));
        console.log(`wrote ${file} (${f.width}×${f.height} @${f.scale})`);
      }
    }
  });
});
