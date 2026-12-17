// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// What wakes a sleeping game, from a save: runs the game scene headless on
// a fake clock the way the frame loop does (frames while something moves,
// otherwise a sleep until wakeIn()), and prints wakes per second by what
// they were for, frames run and presented, and the canvas share repainted.
// Two minutes are measured: one with the player's finger away for good
// (the animals settle), one with a touch every 5 s (they keep stirring).
// Usage: WAKES=path/to/save.json npx vitest run tools/wakes.test.ts
// (WAKES=new runs a new game instead, to try the tool.)
// Optional: WAKES_ZOOM (default 6), WAKES_SECONDS (default 60).

import { readFileSync } from "node:fs";
import { describe, it } from "vitest";
import { fit } from "../src/engine/display.ts";
import { Gfx, type Draw2D } from "../src/engine/gfx.ts";
import { Recorder } from "../src/engine/recorder.ts";
import { importSave } from "../src/core/saves.ts";
import { newState } from "../src/core/state.ts";
import { GameScene } from "../src/play/scene.ts";
import { World } from "../src/game/world.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { FakeCanvas, installFakeCanvas } from "./fakeCanvas.ts";

const FRAME = 1 / 60;

interface Inner {
  cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number };
  ambient: { touch(now: number): void };
}

function measure(path: string, zoom: number, seconds: number, touchEvery: number): Record<string, number | string> {
  let now = 1;
  const world = World.fromSave(gameCatalog(), path === "new" ? newState(1) : importSave(readFileSync(path, "utf8")));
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
        if (count) awake.set(busy, (awake.get(busy) ?? 0) + FRAME);
        now += FRAME;
        scene.update(FRAME);
      } else {
        const sleep = Math.max(FRAME, Math.min(scene.wakeIn(), nextTouch - now, until - now));
        const why = now + sleep >= nextTouch ? "input" : now + sleep >= until ? "" : scene.wakeSource();
        if (count && why) wakes.set(why, (wakes.get(why) ?? 0) + 1);
        now += sleep;
        scene.resumed(sleep - FRAME);
        scene.update(FRAME);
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
