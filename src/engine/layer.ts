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
// Given a key per tile too, a layer painted again over the same tiles tells
// the frame recorder which tiles changed (see derive in bake.ts), so a
// changed item repaints its own few tiles on screen, not the whole layer.

import { bake, derive, type Baked } from "./bake.ts";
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
  /** Tiles a tile's drawing may reach past its own on each side (shadows, tall art); see TileKey. */
  overhang?: number;
}

/** A number summing up what a layer shows over tiles x0..x1, y0..y1 (a version, or a hash of the tiles). */
export type LayerKey = (x0: number, y0: number, x1: number, y1: number) => number;

/**
 * A number summing up what one tile's drawing shows: equal keys must mean
 * equal drawing, which reaches at most `overhang` tiles past the tile.
 */
export type TileKey = (x: number, y: number) => number;

/** Paints tiles x0..x1, y0..y1 (inclusive) with a painter. */
export type LayerPaint = (p: WorldPainter, x0: number, y0: number, x1: number, y1: number) => void;

export class WorldLayer {
  private readonly opts: Required<Omit<LayerOptions, "background" | "probe">> & Pick<LayerOptions, "background" | "probe">;
  /** Each covered tile's key when the image was painted (row by row), or empty when not known. */
  private tileKeys = new Float64Array(0);
  private keysKnown = false;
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
    this.opts = { margin: 0.2, overhang: 1, ...opts };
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
   * live. With `tileKey`, painting again over the same tiles declares
   * which changed (see the head of this file).
   */
  draw(p: WorldPainter, key: LayerKey, x0: number, y0: number, x1: number, y1: number, paint: LayerPaint, tileKey?: TileKey): boolean {
    const zoom = p.scale;
    const steady = zoom === this.lastZoom;
    this.lastZoom = zoom;
    if (!steady) return false;
    if (!this.img || zoom !== this.zoom || x0 < this.x0 || y0 < this.y0 || x1 > this.x1 || y1 > this.y1) {
      this.build(zoom, key, x0, y0, x1, y1, paint, tileKey);
    } else if (key(this.x0, this.y0, this.x1, this.y1) !== this.key) {
      // The view is still inside: the same tiles again, so the change can be told.
      this.repaint(key, paint, tileKey);
    }
    p.image(this.img!, this.px, this.py, this.w, this.h);
    return true;
  }

  /** Has the next draw paint the image again, though its key is the same, for what the paint decides itself; tile keys still tell what changed. */
  refresh(): void {
    this.key = NaN;
  }

  /** Has the next draw paint the image again, even if its content seems unchanged (and whole: no tile key can tell what changed). */
  invalidate(): void {
    this.key = NaN;
    this.keysKnown = false;
  }

  /** Whether a tile is in the image now (so whoever draws live can leave it out). */
  holds(x: number, y: number): boolean {
    return this.img !== null && x >= this.x0 && y >= this.y0 && x <= this.x1 && y <= this.y1;
  }

  private build(zoom: number, key: LayerKey, x0: number, y0: number, x1: number, y1: number, paint: LayerPaint, tileKey?: TileKey): void {
    const { tile, cols, rows, margin } = this.opts;
    const mx = Math.max(2, Math.ceil((x1 - x0 + 1) * margin));
    const my = Math.max(2, Math.ceil((y1 - y0 + 1) * margin));
    this.x0 = Math.max(0, x0 - mx);
    this.y0 = Math.max(0, y0 - my);
    this.x1 = Math.min(cols - 1, x1 + mx);
    this.y1 = Math.min(rows - 1, y1 + my);
    this.px = Math.round(this.x0 * tile * zoom);
    this.py = Math.round(this.y0 * tile * zoom);
    this.w = Math.round((this.x1 + 1) * tile * zoom) - this.px;
    this.h = Math.round((this.y1 + 1) * tile * zoom) - this.py;
    this.zoom = zoom;
    this.keysKnown = false;
    this.repaint(key, paint, tileKey);
  }

  /** Paints the image over the tiles it covers now; with tile keys known from the last time, declares the tiles that changed. */
  private repaint(key: LayerKey, paint: LayerPaint, tileKey?: TileKey): void {
    const { background, probe } = this.opts;
    const since = probe === undefined ? 0 : mark();
    const { x0: bx0, y0: by0, x1: bx1, y1: by1, px, py, w, h, zoom } = this;
    const img = bake(w, h, (ctx) => {
      const lp = new WorldPainter(ctx as unknown as Draw2D);
      lp.beginAt(zoom, -px, -py, w, h);
      if (background !== undefined) lp.clear(background);
      paint(lp, bx0, by0, bx1, by1);
    });
    const old = this.img;
    // Painting may change what the keys say (the items layer picks new bobbers): read them after.
    if (tileKey) this.compareTiles(tileKey, img, old);
    else this.keysKnown = false;
    this.release();
    this.img = img;
    this.key = key(bx0, by0, bx1, by1);
    this.stats.builds++;
    if (probe !== undefined) measure(probe, since);
  }

  /**
   * Reads every covered tile's key; if the last ones are known and `old`
   * covers the same tiles, declares `img` changed from it only where tiles
   * changed, each widened by the overhang, as runs along each row.
   */
  private compareTiles(tileKey: TileKey, img: Baked, old: Baked | null): void {
    const { tile, overhang } = this.opts;
    const cols = this.x1 - this.x0 + 1;
    const n = cols * (this.y1 - this.y0 + 1);
    const compare = this.keysKnown && old !== null && this.tileKeys.length === n;
    if (this.tileKeys.length !== n) this.tileKeys = new Float64Array(n);
    const keys = this.tileKeys;
    const rects: number[] = [];
    const s = tile * this.zoom;
    // Image pixels of tile edge x (or y), a pixel to spare, kept on the image.
    const ix = (x: number) => Math.min(this.w, Math.max(0, Math.round(x * s) - this.px));
    const iy = (y: number) => Math.min(this.h, Math.max(0, Math.round(y * s) - this.py));
    for (let y = this.y0; y <= this.y1; y++) {
      let run = -1;
      for (let x = this.x0; x <= this.x1 + 1; x++) {
        let changed = false;
        if (x <= this.x1) {
          const i = (y - this.y0) * cols + (x - this.x0);
          const k = tileKey(x, y);
          changed = compare && keys[i] !== k;
          keys[i] = k;
        }
        if (changed && run < 0) run = x;
        else if (!changed && run >= 0) {
          const rx0 = ix(run - overhang) - 1;
          const ry0 = iy(y - overhang) - 1;
          rects.push(rx0, ry0, ix(x + overhang) + 1 - rx0, iy(y + 1 + overhang) + 1 - ry0);
          run = -1;
        }
      }
    }
    this.keysKnown = true;
    if (compare) derive(img, old, rects);
  }

  private release(): void {
    const old = this.img;
    this.img = null;
    if (old && "close" in old && typeof old.close === "function") old.close();
  }
}
