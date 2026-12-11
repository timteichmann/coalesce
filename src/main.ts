// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Boot: display, input, scenes and the frame loop. Storage, saves, audio
// and the service worker join here as they are built.

import { Display } from "./engine/display.ts";
import { Gfx, type Draw2D } from "./engine/gfx.ts";
import { Input } from "./engine/input.ts";
import { Loop } from "./engine/loop.ts";
import { SceneManager } from "./engine/scene.ts";
import { TitleScene } from "./menu/title.ts";

const canvas = document.getElementById("game");
if (!(canvas instanceof HTMLCanvasElement)) throw new Error("missing #game canvas");

const display = new Display(canvas);
const ctx = display.ctx as unknown as Draw2D;
const gfx = new Gfx(ctx);
const scenes = new SceneManager(display.current);

const loop: Loop = new Loop(
  {
    update: (dt) => scenes.update(dt),
    draw: () => scenes.draw({ ctx, gfx, fit: display.current }),
    animating: () => scenes.animating(),
  },
  { lastInput: () => input.lastInput },
);
const input = new Input(canvas, () => scenes, () => display.current.scale, () => loop.wake());

display.onResize((fit) => {
  scenes.resize(fit);
  loop.wake();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) loop.wake();
});

// Dev-only handle for tools (browser driver, benchmarks); stripped from production builds.
if (import.meta.env.DEV) {
  (window as unknown as { __game: unknown }).__game = { display, scenes, loop, input };
}

scenes.go(new TitleScene());
loop.start();
console.info(`Coalesce ${__APP_VERSION__} (${__APP_BUILD__})`);
