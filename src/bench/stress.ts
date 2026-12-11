// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A stress benchmark for the world renderer: a 128 × 128-tile map with
// belt loops and thousands of moving items, each with a cast shadow, drawn
// every frame at any zoom. It only loads with ?stress=N (N items, default
// 3000), as its own small chunk, so players never download it.
// &mode= picks what is drawn per item, to tell costs apart on a phone:
// both (shadow + item, the default), shadows, items2 (two items),
// shadowsprite (the shadow at full opacity, then the item).
// Drag pans; pinch or wheel zooms. Use with ?perf.

import { bake, type Baked } from "../engine/bake.ts";
import { Camera } from "../engine/camera.ts";
import type { Fit } from "../engine/display.ts";
import type { PointerAt } from "../engine/input.ts";
import { colour } from "../engine/palette.ts";
import { hash2 } from "../engine/rng.ts";
import type { Frame, Scene } from "../engine/scene.ts";
import { Sprite } from "../engine/sprites.ts";
import { WorldPainter } from "../engine/world.ts";

const TILE = 16;
const MAP = 128; // tiles per side
const CHUNK = 16; // tiles per chunk side

function orb(name: string, ramp: string): Sprite {
  const rows: string[] = [];
  const c = 5.5;
  for (let y = 0; y < 12; y++) {
    let r = "";
    for (let x = 0; x < 12; x++) {
      const d = Math.hypot(x - c, y - c);
      const l = Math.hypot(x - (c - 1.5), y - (c - 1.5));
      r += d >= 5.6 ? "." : d >= 4.7 ? "0" : l < 1.4 ? ramp[3]! : l < 3 ? ramp[2]! : d < 3.6 ? ramp[1]! : ramp[0]!;
    }
    rows.push(r);
  }
  return new Sprite(name, rows);
}

/** A few grass tile variants, so chunks are painted from baked tiles. */
const GRASS = Array.from({ length: 8 }, (_, v) => {
  const rows: string[] = [];
  for (let y = 0; y < TILE; y++) {
    let r = "";
    for (let x = 0; x < TILE; x++) {
      const n = hash2(v * 977 + (x >> 1), y >> 1);
      r += n < 0.08 ? "G" : n < 0.5 ? "F" : "E";
    }
    rows.push(r);
  }
  return new Sprite(`grass${v}`, rows);
});

const ITEMS = [
  orb("s0", "cdef"), orb("s1", "jklm"), orb("s2", "qrst"), orb("s3", "xyzA"), orb("s4", "DEFG"),
  orb("s5", "KLMN"), orb("s6", "RSTU"), orb("s7", "Y789"), orb("s8", "2345"), orb("s9", "bcde"),
];
const SHADOW = new Sprite("shadow", (() => {
  const rows: string[] = [];
  for (let y = 0; y < 6; y++) {
    let r = "";
    for (let x = 0; x < 12; x++) r += ((x - 5.5) / 6) ** 2 + ((y - 2.5) / 3) ** 2 < 1 ? "0" : ".";
    rows.push(r);
  }
  return rows;
})());

interface Loop {
  x: number; // top-left tile
  y: number;
  w: number; // tiles
  h: number;
}

export class StressScene implements Scene {
  private readonly cam = new Camera();
  private readonly loops: Loop[] = [];
  private readonly items: { loop: number; pos: number; kind: number }[] = [];
  private readonly chunks = new Map<string, Baked>();
  private painter: WorldPainter | null = null;
  private drag: PointerAt | null = null;
  private readonly mode: string;
  /** Draw calls in the last frame, for the perf overlay. */
  draws = 0;

  constructor(count: number, mode = "both") {
    this.mode = mode;
    // A grid of rectangular belt loops.
    for (let ly = 2; ly + 10 < MAP; ly += 12) for (let lx = 2; lx + 10 < MAP; lx += 12) this.loops.push({ x: lx, y: ly, w: 9, h: 9 });
    for (let i = 0; i < count; i++) {
      const loop = i % this.loops.length;
      const per = Math.ceil(count / this.loops.length);
      const len = this.perimeter(this.loops[loop]!);
      this.items.push({ loop, pos: (Math.floor(i / this.loops.length) / per) * len, kind: i % ITEMS.length });
    }
    this.cam.setBounds({ x: 0, y: 0, w: MAP * TILE, h: MAP * TILE });
    this.cam.x = 40 * TILE;
    this.cam.y = 40 * TILE;
    this.cam.zoom = 3;
    this.cam.minZoom = 0.2;
  }

  get zoom(): number {
    return this.cam.zoom;
  }

  enter(fit: Fit): void {
    this.cam.setView(fit.deviceW, fit.deviceH);
  }
  resize(fit: Fit): void {
    this.cam.setView(fit.deviceW, fit.deviceH);
  }

  private perimeter(l: Loop): number {
    return 2 * (l.w + l.h) * TILE;
  }

  /** World position (centre of an item) at distance `d` along a loop. */
  private at(l: Loop, d: number): [number, number] {
    const w = l.w * TILE, h = l.h * TILE;
    const p = ((d % (2 * (w + h))) + 2 * (w + h)) % (2 * (w + h));
    const x0 = l.x * TILE + 8, y0 = l.y * TILE + 8;
    if (p < w) return [x0 + p, y0];
    if (p < w + h) return [x0 + w, y0 + p - w];
    if (p < 2 * w + h) return [x0 + w - (p - w - h), y0 + h];
    return [x0, y0 + h - (p - 2 * w - h)];
  }

  update(dt: number): void {
    const speed = 24; // world px per second
    for (const it of this.items) it.pos += speed * dt;
  }

  animating(): boolean {
    return true;
  }

  /** Ground and belts for one chunk, baked once per whole-number scale. */
  private chunk(cx: number, cy: number, k: number): Baked {
    const id = `${cx},${cy},${k}`;
    let img = this.chunks.get(id);
    if (img) return img;
    const size = CHUNK * TILE * k;
    img = bake(size, size, (ctx) => {
      for (let ty = 0; ty < CHUNK; ty++) for (let tx = 0; tx < CHUNK; tx++) {
        const v = Math.floor(hash2(cx * CHUNK + tx, cy * CHUNK + ty) * GRASS.length);
        ctx.drawImage(GRASS[v]!.image("normal", k), tx * TILE * k, ty * TILE * k);
      }
      // Belts.
      for (const l of this.loops) {
        for (let i = 0; i <= l.w; i++) for (const ty of [l.y, l.y + l.h]) this.belt(ctx, cx, cy, l.x + i, ty, k);
        for (let i = 0; i <= l.h; i++) for (const tx of [l.x, l.x + l.w]) this.belt(ctx, cx, cy, tx, l.y + i, k);
      }
    });
    this.chunks.set(id, img);
    return img;
  }

  private belt(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, cx: number, cy: number, gx: number, gy: number, k: number): void {
    const tx = gx - cx * CHUNK, ty = gy - cy * CHUNK;
    if (tx < 0 || ty < 0 || tx >= CHUNK || ty >= CHUNK) return;
    const x = tx * TILE * k, y = ty * TILE * k;
    ctx.fillStyle = colour("0");
    ctx.fillRect(x + k, y + k, (TILE - 2) * k, (TILE - 2) * k);
    ctx.fillStyle = colour("2");
    ctx.fillRect(x + 2 * k, y + 2 * k, (TILE - 4) * k, (TILE - 4) * k);
    ctx.fillStyle = colour("3");
    ctx.fillRect(x + 2 * k, y + 2 * k, (TILE - 4) * k, k);
  }

  draw({ ctx }: Frame): void {
    const p = (this.painter ??= new WorldPainter(ctx));
    p.begin(this.cam);
    p.clear("0");
    const k = Math.max(1, Math.min(8, Math.ceil(this.cam.zoom - 1e-6)));
    const v = this.cam.visible();
    const span = CHUNK * TILE;
    const c0x = Math.max(0, Math.floor(v.x / span)), c1x = Math.min(MAP / CHUNK - 1, Math.floor((v.x + v.w) / span));
    const c0y = Math.max(0, Math.floor(v.y / span)), c1y = Math.min(MAP / CHUNK - 1, Math.floor((v.y + v.h) / span));
    for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) {
      const [x, y, w, h] = p.edges(cx * span, cy * span, span, span);
      ctx.drawImage(this.chunk(cx, cy, k), x, y, w, h);
    }
    const x0 = v.x - 16, y0 = v.y - 16, x1 = v.x + v.w + 16, y1 = v.y + v.h + 16;
    const vis: number[] = [];
    for (let i = 0; i < this.items.length; i++) {
      const it = this.items[i]!;
      const [wx, wy] = this.at(this.loops[it.loop]!, it.pos);
      if (wx < x0 || wy < y0 || wx > x1 || wy > y1) continue;
      vis.push(i, wx, wy);
    }
    const mode = this.mode;
    if (mode === "both" || mode === "shadows") for (let j = 0; j < vis.length; j += 3) p.shadow(SHADOW, vis[j + 1]! - 6, vis[j + 2]! + 2, 12, 6, 0.25);
    if (mode === "items2") for (let j = 0; j < vis.length; j += 3) p.sprite(ITEMS[this.items[vis[j]!]!.kind]!, vis[j + 1]! - 6, vis[j + 2]! - 7);
    if (mode === "shadowsprite") for (let j = 0; j < vis.length; j += 3) p.sprite(SHADOW, vis[j + 1]! - 6, vis[j + 2]! + 2);
    if (mode !== "shadows") for (let j = 0; j < vis.length; j += 3) p.sprite(ITEMS[this.items[vis[j]!]!.kind]!, vis[j + 1]! - 6, vis[j + 2]! - 7);
    this.draws = p.draws;
  }

  pointerDown(pt: PointerAt): boolean {
    this.drag = pt;
    return true;
  }
  pointerMove(pt: PointerAt): void {
    if (!this.drag) return;
    this.cam.pan(pt.dx - this.drag.dx, pt.dy - this.drag.dy);
    this.drag = pt;
  }
  pointerUp(): void {
    this.drag = null;
  }
  pointerCancel(): void {
    this.drag = null;
  }
  pinch(cx: number, cy: number, ratio: number, panX: number, panY: number): void {
    this.cam.pinch(cx, cy, ratio, panX, panY);
  }
  wheel(cx: number, cy: number, steps: number): void {
    this.cam.wheel(cx, cy, steps);
  }

  /** For benchmark tools. */
  setZoom(z: number): void {
    this.cam.zoom = z;
    this.cam.setView(this.cam.viewW, this.cam.viewH);
  }
}
