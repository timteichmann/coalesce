// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Boot: display, input, the back guard, scenes, the frame recorder and the loop, plus the
// URL experiments, the power log, the ?perf overlay (debug builds), the service worker,
// the save and then the game.

import { PowerLog, summarizePower } from "./core/power.ts";
import { SaveManager, exportSave, importSave } from "./core/saves.ts";
import type { GameState } from "./core/state.ts";
import { Stats, statsCsv, summarize } from "./core/stats.ts";
import { audio } from "./engine/audio.ts";
import { BackGuard, browserHistoryHost } from "./engine/back.ts";
import { bakedCount, setBitmaps } from "./engine/bake.ts";
import { DEBUG, mark, measure, setProbeSink } from "./engine/debug.ts";
import { Display, UI_SIZE_CSS } from "./engine/display.ts";
import { experiments } from "./engine/experiments.ts";
import { downloadText, pickText } from "./engine/files.ts";
import { Gfx, type Draw2D } from "./engine/gfx.ts";
import { initLanguage } from "./engine/i18n.ts";
import { Input } from "./engine/input.ts";
import { Loop } from "./engine/loop.ts";
import { PerfOverlay } from "./engine/perf.ts";
import { PowerMeter, fanOut, type PowerRow } from "./engine/power.ts";
import { Recorder } from "./engine/recorder.ts";
import { setSheets } from "./engine/sheet.ts";
import { SceneManager } from "./engine/scene.ts";
import { animationSetting, musicSetting, pinchZoomSetting, powerLogSetting, soundSetting, uiSizeSetting } from "./engine/setting.ts";
import { openStorage } from "./engine/storage.ts";
import { ScreenAwake, browserWakeLockHost } from "./engine/wakelock.ts";
import { gameCatalog } from "./game/eras/index.ts";
import { loadWorld } from "./game/legacy.ts";
import { SOURCE_URL } from "./menu/menu.ts";
import { BootScene } from "./menu/boot.ts";
import { AMBIENT_FPS, AMBIENT_ONLY, GameScene } from "./play/scene.ts";
import { registerServiceWorker } from "./sw.ts";

const canvas = document.getElementById("game");
if (!(canvas instanceof HTMLCanvasElement)) throw new Error("missing #game canvas");

if (experiments.nobitmap) setBitmaps(false);
if (experiments.nosheet) setSheets(false);
initLanguage();

const display = new Display(canvas, () => UI_SIZE_CSS[uiSizeSetting.get()]);
uiSizeSetting.onChange(() => display.refresh());
const recorder = new Recorder(display.ctx as unknown as Draw2D);
recorder.skipUnchanged = !experiments.noskip;
recorder.repaintChanged = !experiments.nodamage;
recorder.setSize(display.current.deviceW, display.current.deviceH);
const gfx = new Gfx(recorder);
const scenes = new SceneManager(display.current);
let perf: PerfOverlay | null = null;
/** The power meter while the power log is on (see the power log section below). */
let meter: PowerMeter | null = null;
/** performance.now() when the current frame started, while ?perf or the power meter runs. */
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
      const paintedBefore = recorder.stats.painted;
      const presented = recorder.end();
      measure("replay", replay);
      if (meter && presented) meter.painted(scenes.paintKind(), recorder.stats.painted - paintedBefore);
      // Our work this frame, updates and draw: from the frame's start.
      if (perf || meter) {
        const work = performance.now() - frameAt;
        perf?.frameWork(work);
        meter?.frameEnd(work);
      }
    },
    animating: () => {
      const reason = scenes.busyReason();
      meter?.because(reason);
      // Only ambient motion moving: half the frames will do (input lifts the cap at once).
      loop.setMaxFps(reason !== null && AMBIENT_ONLY.has(reason) ? AMBIENT_FPS : 0);
      return reason !== null;
    },
    wakeIn: () => scenes.wakeIn(),
    frameStart: (t) => {
      if (perf || meter) frameAt = performance.now();
      perf?.frameStart(t);
      if (meter) {
        if (meter.due(frameAt)) powerRow();
        meter.frameStart(t, loop.capMs);
      }
    },
    slept: () => {
      perf?.resetGap();
      meter?.slept();
    },
    resumed: (seconds) => scenes.resumed(seconds),
    woke: (cause) => meter?.woke(cause === "timer" ? scenes.wakeSource() : cause),
  },
  // Half a second after the last touch the loop may sleep: whatever still moves (a held
  // finger, effects, menus, toasts…) keeps it awake by itself, and a touch wakes it at
  // once. The power log showed the former 2 s keeping it awake through all of normal play.
  { lastInput: () => input.lastInput, neverSleep: experiments.nosleep, idleMs: 500 },
);
// Back (and Android's edge swipe) goes to the game; put up on input, when browsers allow it.
const backGuard = new BackGuard(browserHistoryHost(), () => {
  loop.wake("input");
  return scenes.back();
});
const input = new Input(canvas, () => scenes, () => display.current.scale, () => {
  perf?.input(performance.now());
  backGuard.arm();
  audio.unlock();
  screenAwake.request();
  loop.setMaxFps(0);
  loop.wake("input");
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
  if (document.hidden) powerHidden();
  else meter?.show(performance.now());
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
    about: aboutDevice,
  });
}

// ---- power log ----
// Always on unless turned off in the menu: the meter sums what keeps the
// phone busy, and every minute of visible play becomes a row of the power
// log, together with the figures below. Rows taken before the log is
// loaded wait in `powerPending`.

let powerLog: PowerLog | null = null;
let powerPending: { row: PowerRow; at: number }[] = [];
/** Rows of this session, for the menu's summary. */
const powerSession: PowerRow[] = [];
/** Running totals at the last row, to log what changed since. */
let powerLast: Record<string, number> = {};
let battery: { level: number; charging: boolean } | null = null;
void (navigator as { getBattery?: () => Promise<{ level: number; charging: boolean }> })
  .getBattery?.()
  .then((b) => (battery = b))
  .catch(() => {});
// CPU pressure (Chromium): 0 nominal … 3 critical, the worst in each row; the closest a page gets to "the phone is hot".
const PRESSURE: Record<string, number> = { nominal: 0, fair: 1, serious: 2, critical: 3 };
let pressureNow = -1;
let pressureWorst = -1;
{
  type Observer = new (cb: (records: { state: string }[]) => void) => { observe(source: string, opts?: object): Promise<void> };
  const PressureObserver = (globalThis as { PressureObserver?: Observer }).PressureObserver;
  if (PressureObserver) {
    try {
      new PressureObserver((records) => {
        for (const r of records) {
          pressureNow = PRESSURE[r.state] ?? -1;
          pressureWorst = Math.max(pressureWorst, pressureNow);
        }
      })
        .observe("cpu", { sampleInterval: 5000 })
        .catch(() => {});
    } catch {
      // Not allowed here (e.g. in a frame): no pressure column.
    }
  }
}

/** Running totals whose change per row is logged. */
function powerTotals(): Record<string, number> {
  return {
    drawn: recorder.stats.presented,
    painted: recorder.stats.painted,
    steps: loop.stats.steps,
    sfx: audio.stats.sfx,
    music_chunks: audio.stats.musicChunks,
    music_render_ms: audio.stats.musicMs,
  };
}

/** Closes the meter's current row and logs it with the figures of the moment. */
function powerRow(): void {
  if (!meter) return;
  const row = meter.take(performance.now());
  const totals = powerTotals();
  for (const [k, v] of Object.entries(totals)) row[k] = v - (powerLast[k] ?? v);
  powerLast = totals;
  // Average share of the canvas repainted per presented frame (1 = all of it).
  row["painted"] = row["drawn"]! > 0 ? row["painted"]! / row["drawn"]! : 0;
  Object.assign(row, scenes.scene?.perfGauges?.());
  row["ops"] = recorder.size;
  row["baked"] = bakedCount();
  row["canvas_w"] = display.current.deviceW;
  row["canvas_h"] = display.current.deviceH;
  row["sound"] = soundSetting.get() ? 1 : 0;
  row["music"] = musicSetting.get() ? 1 : 0;
  row["animations"] = animationSetting.get() ? 1 : 0;
  row["pinch_zoom"] = pinchZoomSetting.get() ? 1 : 0;
  row["audio_running"] = audio.running ? 1 : 0;
  if (battery) {
    row["battery_pct"] = Math.round(battery.level * 100);
    row["charging"] = battery.charging ? 1 : 0;
  }
  if (pressureWorst >= 0) row["cpu_pressure"] = pressureWorst;
  pressureWorst = pressureNow;
  const mem = (performance as { memory?: { usedJSHeapSize: number } }).memory;
  if (mem) row["heap_mb"] = mem.usedJSHeapSize / 1048576;
  powerSession.push(row);
  if (powerLog) powerLog.add(row, Date.now());
  else powerPending.push({ row, at: Date.now() });
}

/** The page is going away or hidden: log the part row (if long enough to tell anything) and write. */
function powerHidden(): void {
  if (!meter) return;
  if (meter.visible(performance.now()) >= 5000) powerRow();
  meter.hide(performance.now());
  void powerLog?.flush();
}

function powerSwitch(on: boolean): void {
  if (on && !meter) {
    meter = new PowerMeter(performance.now());
    if (document.hidden) meter.hide(performance.now());
    powerLast = powerTotals();
  } else if (!on && meter) {
    powerHidden();
    meter = null;
  }
  setProbeSink(fanOut([meter, perf].filter((s) => s !== null)));
}
powerSwitch(powerLogSetting.get());
powerLogSetting.onChange(powerSwitch);
window.addEventListener("pagehide", powerHidden);

/** Lines describing this device and build, for the head of exported logs. */
function aboutDevice(): string[] {
  return [
    `Coalesce ${__APP_VERSION__} (${__APP_BUILD__})`,
    `started ${new Date(performance.timeOrigin).toISOString()}  url ${location.search}`,
    navigator.userAgent,
    `screen ${screen.width}x${screen.height} dpr ${devicePixelRatio} canvas ${display.current.deviceW}x${display.current.deviceH} cores ${navigator.hardwareConcurrency ?? "?"}`,
  ];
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
} else scenes.go(new BootScene());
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
  powerLog = await PowerLog.open(storage);
  for (const p of powerPending) powerLog.add(p.row, p.at);
  powerPending = [];
  const world = loadWorld(gameCatalog(), state);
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
      // The current row so far counts too, so the page shows figures from the first minute on.
      power: () => (meter ? summarizePower([...powerSession, meter.peek(performance.now())]) : summarizePower(powerSession)),
      exportPower: () => {
        const now = new Date();
        void powerLog?.flush();
        downloadText(`coalesce-power-${now.toISOString().slice(0, 10)}.csv`, powerLog?.csv(aboutDevice()) ?? "", "text/csv");
      },
    },
  );
  scenes.go(game);
  loop.wake();
  if (dev) Object.assign(dev, { saves, stats, world, game });
}
console.info(`Coalesce ${__APP_VERSION__} (${__APP_BUILD__})`);
