// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A cache of baked map chunks for the world at free zoom. Each chunk is
// painted once per whole-number scale k (see world.ts) and drawn with one
// drawImage. Painting is the slow part, so it is spread out:
// - Each frame bakes for at most a time budget. A chunk that isn't ready
//   at the wanted scale is drawn from the nearest scale already baked
//   (briefly softer or blockier) and sharpened in a later frame. A chunk
//   with no baked scale at all is baked at scale 1 first (cheapest), and
//   past the budget filled with a flat placeholder colour until its turn:
//   zooming out far no longer freezes a frame painting every chunk at once.
// - While the world is drawn close in (no chunks), prebake() fills in
//   scale 1 of every chunk in frames that run anyway, so the first zoom out
//   finds something to show everywhere.
// - Leftover budget pre-bakes what zooming or panning will need next: the
//   neighbouring scales of visible chunks, then a ring of chunks around the
//   view.
// - Above a memory cap, the least recently drawn chunks are dropped.

import { bake, type Baked, type Paint2D } from "./bake.ts";
import type { Camera } from "./camera.ts";
import type { Draw2D } from "./gfx.ts";

/** Largest scale chunks are baked at; matches world.ts. */
const MAX_K = 8;

export interface ChunkOptions {
  /** Chunk size in world pixels. */
  size: number;
  /** Map size in chunks. */
  cols: number;
  rows: number;
  /** Paints chunk (cx, cy) at scale k onto a (size·k)² surface. */
  paint: (ctx: Paint2D, cx: number, cy: number, k: number) => void;
  /** Milliseconds of baking per frame. */
  budgetMs?: number;
  /** Most bytes of baked chunks to keep. */
  maxBytes?: number;
  /** CSS colour shown where a chunk has nothing baked yet. */
  placeholder?: string;
  now?: () => number;
}

interface Entry {
  img: Baked;
  bytes: number;
  used: number;
}

export function scaleFor(zoom: number): number {
  return Math.max(1, Math.min(MAX_K, Math.ceil(zoom - 1e-6)));
}

export class ChunkLayer {
  private readonly opts: Required<ChunkOptions>;
  private readonly cache = new Map<string, Entry>();
  private bytes = 0;
  private frame = 0;
  /** Chunks drawn from a fallback scale or not pre-baked yet. */
  private pending = 0;
  readonly stats = { baked: 0, fallbacks: 0, placeholders: 0, evicted: 0 };

  constructor(opts: ChunkOptions) {
    // Defaults per option: spreading would let an explicit undefined erase them.
    this.opts = {
      ...opts,
      budgetMs: opts.budgetMs ?? 4,
      maxBytes: opts.maxBytes ?? 160 * 1024 * 1024,
      placeholder: opts.placeholder ?? "#000000",
      now: opts.now ?? (() => performance.now()),
    };
  }

  /** True while there is baking left to do, so the loop must not sleep. */
  busy(): boolean {
    return this.pending > 0;
  }

  /** Forgets a chunk at every scale (its contents changed). */
  invalidate(cx: number, cy: number): void {
    for (let k = 1; k <= MAX_K; k++) this.drop(key(cx, cy, k));
  }

  invalidateAll(): void {
    for (const id of [...this.cache.keys()]) this.drop(id);
  }

  /** Draws the visible chunks, baking within the budget; then pre-bakes with what's left. */
  draw(ctx: Draw2D, cam: Camera, edges: (wx: number, wy: number, ww: number, wh: number) => [number, number, number, number]): void {
    this.frame++;
    const { size, cols, rows, budgetMs, now } = this.opts;
    const k = scaleFor(cam.zoom);
    const v = cam.visible();
    const c0x = clamp(Math.floor(v.x / size), 0, cols - 1);
    // The far edges are exclusive: a chunk starting exactly there isn't visible.
    const c1x = clamp(Math.ceil((v.x + v.w) / size) - 1, 0, cols - 1);
    const c0y = clamp(Math.floor(v.y / size), 0, rows - 1);
    const c1y = clamp(Math.ceil((v.y + v.h) / size) - 1, 0, rows - 1);
    const start = now();
    const left = () => budgetMs - (now() - start);
    let pending = 0;

    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        let img = this.get(cx, cy, k);
        if (!img) {
          const fallback = this.nearest(cx, cy, k);
          if (left() > 0) {
            // Nothing at all yet: the cheap scale first, sharpened in a later frame.
            img = this.bakeAt(cx, cy, fallback ? k : 1);
            if (!fallback && k !== 1) pending++;
          } else if (fallback) {
            img = fallback;
            pending++;
            this.stats.fallbacks++;
          } else pending++;
        }
        const [x, y, w, h] = edges(cx * size, cy * size, size, size);
        if (img) ctx.drawImage(img, x, y, w, h);
        else {
          ctx.fillStyle = this.opts.placeholder;
          ctx.fillRect(x, y, w, h);
          this.stats.placeholders++;
        }
      }
    }

    // Pre-bake: neighbouring scales of what is visible, then a ring around it.
    const wanted: [number, number, number][] = [];
    for (const kk of [k - 1, k + 1]) {
      if (kk < 1 || kk > MAX_K) continue;
      for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) wanted.push([cx, cy, kk]);
    }
    for (let cy = c0y - 1; cy <= c1y + 1; cy++) {
      for (let cx = c0x - 1; cx <= c1x + 1; cx++) {
        if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
        if (cx >= c0x && cx <= c1x && cy >= c0y && cy <= c1y) continue;
        wanted.push([cx, cy, k]);
      }
    }
    for (const [cx, cy, kk] of wanted) {
      if (this.cache.has(key(cx, cy, kk))) continue;
      if (left() <= 0) {
        pending++;
        continue;
      }
      this.bakeAt(cx, cy, kk);
    }
    this.pending = pending;
    this.evict();
  }

  /**
   * Bakes scale 1 of chunks that have no scale at all, nearest to the
   * camera first, for at most `budgetMs`; for frames drawn without chunks.
   * Returns whether any are left.
   */
  prebake(cam: Camera, budgetMs = this.opts.budgetMs): boolean {
    const { size, cols, rows, now } = this.opts;
    const start = now();
    const ccx = clamp(Math.floor(cam.x / size), 0, cols - 1);
    const ccy = clamp(Math.floor(cam.y / size), 0, rows - 1);
    // Ring by ring outwards from the chunk under the camera.
    for (let r = 0; r < Math.max(cols, rows); r++) {
      for (let cy = ccy - r; cy <= ccy + r; cy++) {
        for (let cx = ccx - r; cx <= ccx + r; cx++) {
          if (Math.max(Math.abs(cx - ccx), Math.abs(cy - ccy)) !== r) continue;
          if (cx < 0 || cy < 0 || cx >= cols || cy >= rows || this.nearest(cx, cy, 0)) continue;
          if (now() - start >= budgetMs) return true;
          this.bakeAt(cx, cy, 1);
        }
      }
    }
    return false;
  }

  private get(cx: number, cy: number, k: number): Baked | null {
    const e = this.cache.get(key(cx, cy, k));
    if (!e) return null;
    e.used = this.frame;
    return e.img;
  }

  /** The baked scale closest to k, preferring sharper ones. */
  private nearest(cx: number, cy: number, k: number): Baked | null {
    for (let d = 1; d <= MAX_K; d++) {
      const up = this.get(cx, cy, k + d);
      if (up) return up;
      const down = this.get(cx, cy, k - d);
      if (down) return down;
    }
    return null;
  }

  private bakeAt(cx: number, cy: number, k: number): Baked {
    const px = this.opts.size * k;
    const img = bake(px, px, (ctx) => this.opts.paint(ctx, cx, cy, k));
    const bytes = px * px * 4;
    this.cache.set(key(cx, cy, k), { img, bytes, used: this.frame });
    this.bytes += bytes;
    this.stats.baked++;
    return img;
  }

  private drop(id: string): void {
    const e = this.cache.get(id);
    if (!e) return;
    this.cache.delete(id);
    this.bytes -= e.bytes;
    if ("close" in e.img && typeof e.img.close === "function") e.img.close();
  }

  private evict(): void {
    if (this.bytes <= this.opts.maxBytes) return;
    const byAge = [...this.cache.entries()].sort((a, b) => a[1].used - b[1].used);
    for (const [id, e] of byAge) {
      if (this.bytes <= this.opts.maxBytes) break;
      // Never drop what this frame drew.
      if (e.used === this.frame) break;
      this.drop(id);
      this.stats.evicted++;
    }
  }

  /** Chunk images currently held, for the perf overlay. */
  get count(): number {
    return this.cache.size;
  }

  /** Bytes currently held, for tests and the perf overlay. */
  get heldBytes(): number {
    return this.bytes;
  }
}

function key(cx: number, cy: number, k: number): string {
  return `${cx},${cy},${k}`;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
