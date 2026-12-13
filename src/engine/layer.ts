// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A cached layer of world drawing: what a paint function draws over a range
// of tiles, baked once at the current zoom into one image a little larger
// than the screen, then drawn each frame with a single drawImage. Panning
// only moves it (world positions round to whole pixels, see world.ts, so it
// lines up with live drawing pixel for pixel); it is painted again when
// its content changes (a key computed over the tiles it covers), when the view leaves it, or when
// the zoom settles at a new value. While the zoom is still changing from
// frame to frame (a pinch), draw() declines and the caller draws live, so
// a pinch doesn't bake a layer every frame.
// Hundreds of draws per frame (the ground close in) become one, which is
// what the phone's graphics side spends its time on.

import { bake, type Baked } from "./bake.ts";
import { mark, measure } from "./debug.ts";
import type { Draw2D } from "./gfx.ts";
import { WorldPainter } from "./world.ts";

export interface LayerOptions {
  /** Tile size in world pixels. */
  tile: number;
  /** Map size in tiles. */
  cols: number;
  rows: number;
  /** Extra tiles on each side, as a share of the visible tiles, so short pans don't repaint. */
  margin?: number;
  /** Palette colour the layer is filled with first (opaque layers), or none for a transparent one. */
  background?: string;
  /** Probe section that times each repaint (see debug.ts), if any. */
  probe?: string;
}

/** A number summing up what a layer shows over tiles x0..x1, y0..y1 (a version, or a hash of the tiles). */
export type LayerKey = (x0: number, y0: number, x1: number, y1: number) => number;

/** Paints tiles x0..x1, y0..y1 (inclusive) with a painter. */
export type LayerPaint = (p: WorldPainter, x0: number, y0: number, x1: number, y1: number) => void;

export class WorldLayer {
  private readonly opts: Required<Omit<LayerOptions, "background" | "probe">> & Pick<LayerOptions, "background" | "probe">;
  private img: Baked | null = null;
  private zoom = NaN;
  private lastZoom = NaN;
  private key = NaN;
  /** Tiles the image covers (inclusive). */
  private x0 = 0;
  private y0 = 0;
  private x1 = -1;
  private y1 = -1;
  /** The image's corner in world-rounded device pixels, and its size. */
  private px = 0;
  private py = 0;
  private w = 0;
  private h = 0;
  readonly stats = { builds: 0 };

  constructor(opts: LayerOptions) {
    this.opts = { margin: 0.2, ...opts };
  }

  /** Pixels held by the image, for the perf figures. */
  get pixels(): number {
    return this.img ? this.w * this.h : 0;
  }

  /** Drops the image (to free memory while it isn't used). */
  clear(): void {
    this.release();
    this.lastZoom = NaN;
  }

  /**
   * Draws the layer for visible tiles x0..x1, y0..y1, painting it first if
   * needed. `key` sums up the content of a range of tiles: when it differs
   * from the one the image was painted with, it is painted again. False
   * (nothing drawn) while the zoom is still changing: the caller then draws
   * live.
   */
  draw(p: WorldPainter, key: LayerKey, x0: number, y0: number, x1: number, y1: number, paint: LayerPaint): boolean {
    const zoom = p.scale;
    const steady = zoom === this.lastZoom;
    this.lastZoom = zoom;
    if (!steady) return false;
    if (!this.img || zoom !== this.zoom || x0 < this.x0 || y0 < this.y0 || x1 > this.x1 || y1 > this.y1 || key(this.x0, this.y0, this.x1, this.y1) !== this.key) {
      this.build(zoom, key, x0, y0, x1, y1, paint);
    }
    p.image(this.img!, this.px, this.py, this.w, this.h);
    return true;
  }

  /** Has the next draw paint the image again, even if its content seems unchanged. */
  invalidate(): void {
    this.key = NaN;
  }

  /** Whether a tile is in the image now (so whoever draws live can leave it out). */
  holds(x: number, y: number): boolean {
    return this.img !== null && x >= this.x0 && y >= this.y0 && x <= this.x1 && y <= this.y1;
  }

  private build(zoom: number, key: LayerKey, x0: number, y0: number, x1: number, y1: number, paint: LayerPaint): void {
    const { tile, cols, rows, margin, background, probe } = this.opts;
    const since = probe === undefined ? 0 : mark();
    const mx = Math.max(2, Math.ceil((x1 - x0 + 1) * margin));
    const my = Math.max(2, Math.ceil((y1 - y0 + 1) * margin));
    this.x0 = Math.max(0, x0 - mx);
    this.y0 = Math.max(0, y0 - my);
    this.x1 = Math.min(cols - 1, x1 + mx);
    this.y1 = Math.min(rows - 1, y1 + my);
    this.px = Math.round(this.x0 * tile * zoom);
    this.py = Math.round(this.y0 * tile * zoom);
    const w = Math.round((this.x1 + 1) * tile * zoom) - this.px;
    const h = Math.round((this.y1 + 1) * tile * zoom) - this.py;
    const { x0: bx0, y0: by0, x1: bx1, y1: by1, px, py } = this;
    const img = bake(w, h, (ctx) => {
      const lp = new WorldPainter(ctx as unknown as Draw2D);
      lp.beginAt(zoom, -px, -py, w, h);
      if (background !== undefined) lp.clear(background);
      paint(lp, bx0, by0, bx1, by1);
    });
    this.release();
    this.img = img;
    this.w = w;
    this.h = h;
    this.zoom = zoom;
    this.key = key(bx0, by0, bx1, by1);
    this.stats.builds++;
    if (probe !== undefined) measure(probe, since);
  }

  private release(): void {
    const old = this.img;
    this.img = null;
    if (old && "close" in old && typeof old.close === "function") old.close();
  }
}
