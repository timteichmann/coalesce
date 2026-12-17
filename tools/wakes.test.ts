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
// wakes without the inputs and energy a real one needs.)
// Optional: WAKES_ZOOM (default 6), WAKES_SECONDS (default 60).

import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import { fit } from "../src/engine/display.ts";
import { Gfx, type Draw2D } from "../src/engine/gfx.ts";
import { Recorder } from "../src/engine/recorder.ts";
import { importSave } from "../src/core/saves.ts";
import { newState } from "../src/core/state.ts";
import { AMBIENT_FPS, AMBIENT_ONLY, GameScene } from "../src/play/scene.ts";
import { MAP, PLOT, PLOTS, World } from "../src/game/world.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { FakeCanvas, installFakeCanvas } from "./fakeCanvas.ts";

const FRAME = 1 / 60;

interface Inner {
  cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number };
  ambient: { touch(now: number): void };
}

function measure(path: string, zoom: number, seconds: number, touchEvery: number): Record<string, number | string> {
  let now = 1;
  const factory = /^factory:(\d+)$/.exec(path);
  const world = World.fromSave(gameCatalog(), path === "new" || factory ? newState(1) : importSave(readFileSync(path, "utf8")));
  let keep = () => {};
  if (factory) keep = madeUpFactory(world, Number(factory[1]));
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => null, exportStats: () => {} }, () => now);
  // The phone the power logs came from.
  const f = fit(448, 998, 2.25);
  scene.enter(f);
  const inner = scene as unknown as Inner;
  inner.cam.zoomTo(zoom, inner.cam.viewW / 2, inner.cam.viewH / 2);
  const canvas = new FakeCanvas(f.deviceW, f.deviceH);
  const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
  rec.setSize(f.deviceW, f.deviceH);
  const gfx = new Gfx(rec as unknown as Draw2D);
  const draw = () => {
    rec.begin();
    scene.draw({ ctx: rec as unknown as Draw2D, gfx, fit: f });
    rec.end();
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
  const frames = rec.stats.presented + rec.stats.unchanged - frames0;
  const presented = rec.stats.presented - presented0;
  const painted = rec.stats.painted - painted0;
  const per = (n: number) => +(n / seconds).toFixed(2);
  const out: Record<string, number | string> = {
    era: world.era,
    machines: world.machines.length,
    belts: world.machines.filter((m) => world.cat.machines[m.kind]!.belt).length,
    spawners: world.spawners.length,
    frames_per_s: per(frames),
    presented_per_s: per(presented),
    canvases_repainted_per_s: per(painted),
    wakes_per_s: per([...wakes.values()].reduce((a, b) => a + b, 0)),
  };
  for (const [k, v] of [...wakes].sort((a, b) => b[1] - a[1])) out[`wakes_${k}_per_s`] = per(v);
  for (const [k, v] of [...awake].sort((a, b) => b[1] - a[1])) out[`awake_${k}_share`] = +(v / seconds).toFixed(3);
  return out;
}

/** Places the made-up factory (see the head of this file); returns what keeps it going, to run after each update. */
function madeUpFactory(world: World, n: number): () => void {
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
    for (const m of world.machines) if (m.progress < 0 || m.progress >= world.work(m) - 1) m.progress = 0;
    // Emptied when full, as machines pulling from them would.
    for (const sp of world.spawners) if (sp.stock >= cat.spawners[sp.kind]!.stock) sp.stock = 0;
  };
}

describe.runIf(process.env["WAKES"])("wakes", () => {
  installFakeCanvas();
  const path = process.env["WAKES"]!;
  const zoom = Number(process.env["WAKES_ZOOM"] ?? 6);
  const seconds = Number(process.env["WAKES_SECONDS"] ?? 60);
  it("measures a minute without touches", () => {
    console.log("IDLE    ", JSON.stringify(measure(path, zoom, seconds, 0)));
  });
  it("measures a minute with a touch every 5 s", () => {
    console.log("TOUCHED ", JSON.stringify(measure(path, zoom, seconds, 5)));
  });
});
