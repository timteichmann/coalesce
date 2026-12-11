// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Boot: display, input, scenes, the frame recorder and the loop, plus the
// URL experiments, the ?perf overlay and the service worker. Storage,
// saves and audio join here as they are built.

import { setBitmaps } from "./engine/bake.ts";
import { Display } from "./engine/display.ts";
import { experiments } from "./engine/experiments.ts";
import { Gfx, type Draw2D } from "./engine/gfx.ts";
import { Input } from "./engine/input.ts";
import { Loop } from "./engine/loop.ts";
import { PerfOverlay } from "./engine/perf.ts";
import { Recorder } from "./engine/recorder.ts";
import { SceneManager } from "./engine/scene.ts";
import { TitleScene } from "./menu/title.ts";
import { registerServiceWorker } from "./sw.ts";

const canvas = document.getElementById("game");
if (!(canvas instanceof HTMLCanvasElement)) throw new Error("missing #game canvas");

if (experiments.nobitmap) setBitmaps(false);

const display = new Display(canvas);
const recorder = new Recorder(display.ctx as unknown as Draw2D);
recorder.skipUnchanged = !experiments.noskip;
const gfx = new Gfx(recorder);
const scenes = new SceneManager(display.current);
let perf: PerfOverlay | null = null;

const loop: Loop = new Loop(
  {
    update: (dt) => scenes.update(dt),
    draw: () => {
      const start = performance.now();
      recorder.begin();
      scenes.draw({ ctx: recorder, gfx, fit: display.current });
      recorder.end();
      perf?.window.frameWork(performance.now() - start);
    },
    animating: () => scenes.animating(),
    frameStart: (t) => perf?.window.frameStart(t),
    slept: () => perf?.window.resetGap(),
  },
  { lastInput: () => input.lastInput, neverSleep: experiments.nosleep },
);
const input = new Input(canvas, () => scenes, () => display.current.scale, () => {
  perf?.window.input(performance.now());
  loop.wake();
});

display.onResize((fit) => {
  recorder.invalidate();
  scenes.resize(fit);
  loop.wake();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    recorder.invalidate();
    loop.wake();
  }
});

if (experiments.perf) {
  perf = new PerfOverlay(() => ({
    frames: loop.stats.frames,
    presented: recorder.stats.presented,
    sleeps: loop.stats.sleeps,
  }));
}

// Dev-only handle for tools (browser driver, benchmarks); stripped from production builds.
if (import.meta.env.DEV) {
  (window as unknown as { __game: unknown }).__game = { display, scenes, loop, input, recorder };
}

scenes.go(new TitleScene());
loop.start();
registerServiceWorker();
console.info(`Coalesce ${__APP_VERSION__} (${__APP_BUILD__})`);
