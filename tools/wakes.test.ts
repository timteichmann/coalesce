// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// What wakes a sleeping game, from a save: runs the game scene headless on
// a fake clock the way the frame loop does (frames while something moves,
// at AMBIENT_FPS while only ambient motion does, otherwise a sleep until
// wakeIn()), and prints wakes per second by what
// they were for, frames run and presented, and the canvas share repainted.
// Two minutes are measured: one with the player's finger away for good
// (the animals settle), one with a touch every 5 s (they keep stirring).
// Usage: WAKES=path/to/save.json npx vitest run tools/wakes.test.ts
// (WAKES=new runs a new game instead, to try the tool; WAKES=factory:N a
// made-up factory: N furnaces kept running on staggered phases, never
// finishing, and N/2 spawners emptied whenever full, for their bars' and refills'
// wakes without the inputs and energy a real one needs; WAKES=full a board
// full of loose items, every free tile around the middle holding one of
// mixed levels, with all land open.)
// Optional: WAKES_ZOOM (default 6), WAKES_SECONDS (default 60), and
// WAKES_MERGE=1, which changes an item near the middle once a second
// (as merging does), WAKES_MADE=1, which ends each made-up furnace's run
// with its output flying a tile on, as a machine's made items do (some of
// those furnaces lie out of sight), and WAKES_CHECK=1, which also repaints every frame whole on a second canvas
// and fails on the first frame whose partial repaint differs (slow).

import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import { fit } from "../src/engine/display.ts";
import { Gfx, type Draw2D } from "../src/engine/gfx.ts";
import { Recorder } from "../src/engine/recorder.ts";
import { importSave } from "../src/core/saves.ts";
import { newState } from "../src/core/state.ts";
import { AMBIENT_FPS, AMBIENT_ONLY, GameScene } from "../src/play/scene.ts";
import { LEVELS } from "../src/game/content.ts";
import { MAP, PLOT, PLOTS, World } from "../src/game/world.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { FakeCanvas, installFakeCanvas } from "./fakeCanvas.ts";
import { skipAllLessons } from "../src/game/guide.ts";

const FRAME = 1 / 60;

interface Inner {
  cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number };
  ambient: { touch(now: number): void };
  fx: { byWorld: boolean; fly(item: number, from: { x: number; y: number }, to: { x: number; y: number }): void };
}

/** Sends every call to two recorders. */
function tee(a: Recorder, b: Recorder): Draw2D {
  return {
    set fillStyle(v: Draw2D["fillStyle"]) {
      a.fillStyle = b.fillStyle = v;
    },
    get fillStyle() {
      return a.fillStyle;
    },
    set globalAlpha(v: number) {
      a.globalAlpha = b.globalAlpha = v;
    },
    get globalAlpha() {
      return a.globalAlpha;
    },
    set imageSmoothingEnabled(v: boolean) {
      a.imageSmoothingEnabled = b.imageSmoothingEnabled = v;
    },
    get imageSmoothingEnabled() {
      return a.imageSmoothingEnabled;
    },
    fillRect: (...v: Parameters<Recorder["fillRect"]>) => (a.fillRect(...v), b.fillRect(...v)),
    drawImage: ((...v: [never, number, number, number, number]) => (a.drawImage(...v), b.drawImage(...v))) as Draw2D["drawImage"],
    setTransform: (...v: Parameters<Recorder["setTransform"]>) => (a.setTransform(...v), b.setTransform(...v)),
    save: () => (a.save(), b.save()),
    restore: () => (a.restore(), b.restore()),
    beginPath: () => (a.beginPath(), b.beginPath()),
    rect: (...v: Parameters<Recorder["rect"]>) => (a.rect(...v), b.rect(...v)),
    clip: () => (a.clip(), b.clip()),
  } as Draw2D;
}

function measure(path: string, zoom: number, seconds: number, touchEvery: number, check: boolean): Record<string, number | string> {
  let now = 1;
  const factory = /^factory:(\d+)$/.exec(path);
  const world = World.fromSave(gameCatalog(), path === "new" || path === "full" || factory ? newState(1) : importSave(readFileSync(path, "utf8")));
  skipAllLessons(world);
  let keep = () => {};
  if (path === "full") fullBoard(world);
  // Set once the scene is up: a furnace's run ended at `at`.
  let made = (_at: { x: number; y: number }) => {};
  if (factory) keep = madeUpFactory(world, Number(factory[1]), process.env["WAKES_MADE"] === "1" ? (at) => made(at) : null);
  if (process.env["WAKES_MERGE"] === "1") keep = merging(world, keep, () => now);
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => null, exportStats: () => {} }, () => now);
  // The phone the power logs came from.
  const f = fit(448, 998, 2.25);
  scene.enter(f);
  const inner = scene as unknown as Inner;
  inner.cam.zoomTo(zoom, inner.cam.viewW / 2, inner.cam.viewH / 2);
  const output = world.cat.itemId("clay:1")!;
  made = (at) => {
    // As the scene shows a machine's made item: the world's effect (where the game tells them apart).
    inner.fx.byWorld = true;
    inner.fx.fly(output, at, { x: at.x + 1, y: at.y });
    inner.fx.byWorld = false;
  };
  const canvas = new FakeCanvas(f.deviceW, f.deviceH);
  const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
  rec.setSize(f.deviceW, f.deviceH);
  // With WAKES_CHECK, a second recorder repainting every frame whole gets the same calls.
  const whole = check ? new FakeCanvas(f.deviceW, f.deviceH) : null;
  const ref = whole ? new Recorder(whole.getContext("2d") as unknown as Draw2D) : null;
  if (ref) ref.skipUnchanged = false;
  const target = ref ? tee(rec, ref) : (rec as unknown as Draw2D);
  const gfx = new Gfx(target);
  let replayMs = 0;
  let frames = 0;
  const draw = () => {
    rec.begin();
    ref?.begin();
    scene.draw({ ctx: target, gfx, fit: f });
    const t = performance.now();
    rec.end();
    replayMs += performance.now() - t;
    frames++;
    if (ref) {
      ref.end();
      if (!canvas.data.every((v, i) => v === whole!.data[i])) throw new Error(`frame ${frames} at ${now.toFixed(3)} s differs from a whole repaint`);
    }
  };
  const run = (until: number, count: boolean, wakes: Map<string, number>, awake: Map<string, number>) => {
    let nextTouch = touchEvery > 0 ? now : Infinity;
    while (now < until) {
      if (now >= nextTouch) {
        inner.ambient.touch(now);
        nextTouch += touchEvery;
      }
      const busy = scene.busyReason();
      if (busy) {
        // As the host does: fewer frames while only ambient motion moves.
        const frame = AMBIENT_ONLY.has(busy) ? 1 / AMBIENT_FPS : FRAME;
        if (count) awake.set(busy, (awake.get(busy) ?? 0) + frame);
        now += frame;
        scene.update(frame);
        keep();
      } else {
        const sleep = Math.max(FRAME, Math.min(scene.wakeIn(), nextTouch - now, until - now));
        const why = now + sleep >= nextTouch ? "input" : now + sleep >= until ? "" : scene.wakeSource();
        if (count && why) wakes.set(why, (wakes.get(why) ?? 0) + 1);
        now += sleep;
        scene.resumed(sleep - FRAME);
        scene.update(FRAME);
        keep();
      }
      draw();
    }
  };
  // Settle caches (baking, layers) and, for the idle minute, the animals.
  const warm = new Map<string, number>();
  run(now + (touchEvery > 0 ? 5 : 30), false, warm, warm);
  const frames0 = rec.stats.presented + rec.stats.unchanged;
  const presented0 = rec.stats.presented;
  const painted0 = rec.stats.painted;
  const wakes = new Map<string, number>();
  const awake = new Map<string, number>();
  run(now + seconds, true, wakes, awake);
  const counted = rec.stats.presented + rec.stats.unchanged - frames0;
  const presented = rec.stats.presented - presented0;
  const painted = rec.stats.painted - painted0;
  const per = (n: number) => +(n / seconds).toFixed(2);
  const out: Record<string, number | string> = {
    era: world.era,
    machines: world.machines.length,
    belts: world.machines.filter((m) => world.cat.machines[m.kind]!.belt).length,
    spawners: world.spawners.length,
    frames_per_s: per(counted),
    presented_per_s: per(presented),
    canvases_repainted_per_s: per(painted),
    wakes_per_s: per([...wakes.values()].reduce((a, b) => a + b, 0)),
    // Our side of the recorder per frame (comparing and replaying to the software canvas; mostly the latter).
    recorder_end_ms: +(replayMs / Math.max(1, frames)).toFixed(3),
  };
  for (const [k, v] of [...wakes].sort((a, b) => b[1] - a[1])) out[`wakes_${k}_per_s`] = per(v);
  for (const [k, v] of [...awake].sort((a, b) => b[1] - a[1])) out[`awake_${k}_share`] = +(v / seconds).toFixed(3);
  return out;
}

/** Fills a few tiles in the middle with items and returns what, run after each update, changes one of them a second (and runs `then`). */
function merging(world: World, then: () => void, clock: () => number): () => void {
  const cat = world.cat;
  const ids = ["clay:0", "clay:1", "clay:2"].map((k) => cat.itemId(k)!);
  const mid = MAP / 2;
  for (let y = mid - 2; y <= mid + 2; y++) for (let x = mid - 2; x <= mid + 2; x++) if (world.cell(x, y) === 0) world.setItem(x, y, ids[(x + y) % 3]!);
  let last = clock();
  let k = 0;
  return () => {
    then();
    if (clock() - last < 1) return;
    last = clock();
    const x = mid - 2 + (k % 5);
    const y = mid - 2 + (Math.floor(k / 5) % 5);
    k++;
    if (world.cell(x, y) > 0) world.setItem(x, y, ids[k % 3]!);
  };
}

/** Fills every free tile around the middle, past the edges of the screen, with clay of mixed levels (see the head of this file). */
function fullBoard(world: World): void {
  const cat = world.cat;
  const mid = MAP / 2;
  for (let py = 0; py < PLOTS; py++) for (let px = 0; px < PLOTS; px++) world.plots[py * PLOTS + px] = 1;
  const ids: number[] = [];
  for (let l = 0; l < LEVELS; l++) ids.push(cat.itemId(`clay:${l}`)!);
  for (let y = mid - 30; y < mid + 30; y++) for (let x = mid - 16; x < mid + 16; x++) if (world.fits(x, y) && world.cell(x, y) === 0) world.setItem(x, y, ids[(x * 7 + y * 13) % LEVELS]!);
}

/** Places the made-up factory (see the head of this file); returns what keeps it going, to run after each update, which calls `made` where a run ends. */
function madeUpFactory(world: World, n: number, made: ((at: { x: number; y: number }) => void) | null): () => void {
  const cat = world.cat;
  world.era = 2;
  const furnace = cat.machineId("furnace")!;
  const spawner = world.spawners[0]!.kind;
  const mid = MAP / 2;
  // Land enough around the middle.
  for (let py = mid / PLOT - 7; py < mid / PLOT + 7; py++) for (let px = mid / PLOT - 7; px < mid / PLOT + 7; px++) world.plots[py * PLOTS + px] = 1;
  const free: { x: number; y: number }[] = [];
  for (let r = 1; free.length < n + n / 2 && r < 12; r++) {
    for (let y = mid - r; y <= mid + r; y++) for (let x = mid - r; x <= mid + r; x++) if ((Math.abs(x - mid) === r || Math.abs(y - mid) === r) && (x + y) % 2 === 0 && world.fits(x, y) && world.cell(x, y) === 0) free.push({ x, y });
  }
  for (let i = 0; i < n; i++) {
    const at = free.shift()!;
    const m = world.machines[world.addMachine(furnace, at.x, at.y)]!;
    m.progress = Math.floor(((i * 7) % n) / n * world.work(m));
  }
  for (let i = 0; i < n / 2; i++) {
    const at = free.shift()!;
    world.addSpawner(spawner, at.x, at.y, 0, Math.floor(((i * 5) % n) / n * 100));
  }
  return () => {
    for (const m of world.machines) {
      if (m.progress >= 0 && m.progress < world.work(m) - 1) continue;
      if (m.progress >= 0) made?.({ x: m.x, y: m.y });
      m.progress = 0;
    }
    // Emptied when full, as machines pulling from them would.
    for (const sp of world.spawners) if (sp.stock >= cat.spawners[sp.kind]!.stock) sp.stock = 0;
  };
}

describe.runIf(process.env["WAKES"])("wakes", () => {
  installFakeCanvas();
  const path = process.env["WAKES"]!;
  const zoom = Number(process.env["WAKES_ZOOM"] ?? 6);
  const seconds = Number(process.env["WAKES_SECONDS"] ?? 60);
  const check = process.env["WAKES_CHECK"] === "1";
  it("measures a minute without touches", () => {
    console.log("IDLE    ", JSON.stringify(measure(path, zoom, seconds, 0, check)));
  });
  it("measures a minute with a touch every 5 s", () => {
    console.log("TOUCHED ", JSON.stringify(measure(path, zoom, seconds, 5, check)));
  });
});
