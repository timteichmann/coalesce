// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Boot: display, input, the back guard, scenes, the frame recorder and the loop, plus the
// URL experiments, the ?perf overlay (debug builds), the service worker, the save and
// then the game. Audio joins here once it is built.

import { SaveManager, exportSave, importSave } from "./core/saves.ts";
import type { GameState } from "./core/state.ts";
import { Stats, statsCsv, summarize } from "./core/stats.ts";
import { audio } from "./engine/audio.ts";
import { BackGuard, browserHistoryHost } from "./engine/back.ts";
import { bakedCount, setBitmaps } from "./engine/bake.ts";
import { DEBUG, mark, measure, setProbeSink } from "./engine/debug.ts";
import { Display } from "./engine/display.ts";
import { experiments } from "./engine/experiments.ts";
import { downloadText, pickText } from "./engine/files.ts";
import { Gfx, type Draw2D } from "./engine/gfx.ts";
import { initLanguage } from "./engine/i18n.ts";
import { Input } from "./engine/input.ts";
import { Loop } from "./engine/loop.ts";
import { PerfOverlay } from "./engine/perf.ts";
import { Recorder } from "./engine/recorder.ts";
import { SceneManager } from "./engine/scene.ts";
import { openStorage } from "./engine/storage.ts";
import { ScreenAwake, browserWakeLockHost } from "./engine/wakelock.ts";
import { gameCatalog } from "./game/eras/index.ts";
import { World } from "./game/world.ts";
import { SOURCE_URL } from "./menu/menu.ts";
import { TitleScene } from "./menu/title.ts";
import { GameScene } from "./play/scene.ts";
import { registerServiceWorker } from "./sw.ts";

const canvas = document.getElementById("game");
if (!(canvas instanceof HTMLCanvasElement)) throw new Error("missing #game canvas");

if (experiments.nobitmap) setBitmaps(false);
initLanguage();

const display = new Display(canvas);
const recorder = new Recorder(display.ctx as unknown as Draw2D);
recorder.skipUnchanged = !experiments.noskip;
recorder.repaintChanged = !experiments.nodamage;
recorder.setSize(display.current.deviceW, display.current.deviceH);
const gfx = new Gfx(recorder);
const scenes = new SceneManager(display.current);
let perf: PerfOverlay | null = null;
/** performance.now() when the current frame started, while ?perf runs. */
let frameAt = 0;
const screenAwake = new ScreenAwake(browserWakeLockHost());

const loop: Loop = new Loop(
  {
    update: (dt) => {
      const since = mark();
      scenes.update(dt);
      measure("update", since);
    },
    draw: () => {
      recorder.begin();
      scenes.draw({ ctx: recorder, gfx, fit: display.current });
      const replay = mark();
      recorder.end();
      measure("replay", replay);
      // Our work this frame, updates and draw: from the frame's start.
      perf?.frameWork(performance.now() - frameAt);
    },
    animating: () => scenes.animating(),
    wakeIn: () => scenes.wakeIn(),
    frameStart: (t) => {
      if (perf) frameAt = performance.now();
      perf?.frameStart(t);
    },
    slept: () => perf?.resetGap(),
    resumed: (seconds) => scenes.resumed(seconds),
  },
  { lastInput: () => input.lastInput, neverSleep: experiments.nosleep },
);
// Back (and Android's edge swipe) goes to the game; put up on input, when browsers allow it.
const backGuard = new BackGuard(browserHistoryHost(), () => {
  loop.wake();
  return scenes.back();
});
const input = new Input(canvas, () => scenes, () => display.current.scale, () => {
  perf?.input(performance.now());
  backGuard.arm();
  audio.unlock();
  screenAwake.request();
  loop.wake();
});
if (experiments.noaudio) audio.disabled = true;

display.onResize((fit) => {
  recorder.setSize(fit.deviceW, fit.deviceH);
  recorder.invalidate();
  scenes.resize(fit);
  loop.wake();
});
document.addEventListener("visibilitychange", () => {
  loop.setHidden(document.hidden);
  if (!document.hidden) {
    recorder.invalidate();
    loop.wake();
  }
});

if (DEBUG && experiments.perf) {
  /** Recorder figures at the last gauge reading, to report the share repainted since. */
  let paintedAt = { painted: 0, presented: 0 };
  perf = new PerfOverlay({
    counters: () => ({
      frames: loop.stats.frames,
      presented: recorder.stats.presented,
      sleeps: loop.stats.sleeps,
    }),
    gauges: () => {
      const g: Record<string, number> = { ...scenes.scene?.perfGauges?.() };
      g["ops"] = recorder.size;
      // Average share of the canvas repainted per presented frame (1 = all of it).
      const { painted, presented } = recorder.stats;
      g["painted"] = presented > paintedAt.presented ? (painted - paintedAt.painted) / (presented - paintedAt.presented) : 0;
      paintedAt = { painted, presented };
      g["baked"] = bakedCount();
      // Chromium only.
      const mem = (performance as { memory?: { usedJSHeapSize: number } }).memory;
      if (mem) g["heap_mb"] = mem.usedJSHeapSize / 1048576;
      return g;
    },
    about: () => [
      `Coalesce ${__APP_VERSION__} (${__APP_BUILD__})`,
      `started ${new Date(performance.timeOrigin).toISOString()}  url ${location.search}`,
      navigator.userAgent,
      `screen ${screen.width}x${screen.height} dpr ${devicePixelRatio} canvas ${canvas.width}x${canvas.height}`,
    ],
  });
  setProbeSink(perf);
}

// Dev-only handle for tools (browser driver, benchmarks); stripped from production builds.
const dev: Record<string, unknown> | null = import.meta.env.DEV ? { display, scenes, loop, input, recorder, audio } : null;
if (dev) (window as unknown as { __game: unknown }).__game = dev;

// ?stress=N opens the world-renderer benchmark instead (see bench/stress.ts).
const params = new URLSearchParams(location.search);
const stressParam = params.get("stress");
if (stressParam !== null) {
  const { StressScene } = await import("./bench/stress.ts");
  const stress = new StressScene(Number(stressParam) || 3000, params.get("mode") ?? "both");
  scenes.go(stress);
  if (dev) dev["stress"] = stress;
} else scenes.go(new TitleScene());
loop.start();
screenAwake.request();
registerServiceWorker();

// Load the save after the first frame is up, so start-up never waits on storage.
const storage = await openStorage("coalesce");
const saves = new SaveManager(storage);
saves.attach(document, window);
const state: GameState = await saves.load();
if (stressParam === null) {
  const stats = await Stats.open(storage);
  stats.attach(document, window);
  const world = World.fromSave(gameCatalog(), state);
  // Once an import or reset starts, the old game must not save over it before the reload.
  let importing = false;
  const game = new GameScene(
    world,
    () => {
      if (!importing) saves.changed(() => world.toSave());
    },
    {
      exportSave: () => {
        const now = new Date();
        downloadText(`coalesce-${now.toISOString().slice(0, 10)}.json`, exportSave(world.toSave(), now, __APP_VERSION__));
      },
      importSave: async () => {
        const text = await pickText();
        if (text === null) return null;
        try {
          const imported = importSave(text);
          importing = true;
          await saves.replace(imported);
          location.reload();
          return null;
        } catch (e) {
          return e instanceof Error ? e.message : String(e);
        }
      },
      openSource: () => void window.open(SOURCE_URL, "_blank", "noopener"),
      resetProgress: async () => {
        importing = true;
        stats.newRun();
        await stats.flush();
        await saves.reset();
        location.reload();
      },
      record: (input) => stats.note(input),
      stats: () => summarize(stats.rows, stats.run),
      exportStats: () => {
        const now = new Date();
        downloadText(`coalesce-stats-${now.toISOString().slice(0, 10)}.csv`, statsCsv(stats.rows), "text/csv");
      },
    },
  );
  scenes.go(game);
  loop.wake();
  if (dev) Object.assign(dev, { saves, stats, world, game });
}
console.info(`Coalesce ${__APP_VERSION__} (${__APP_BUILD__})`);
