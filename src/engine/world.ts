// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Drawing the world at any zoom without uneven pixels ("sharp bilinear").
// Each sprite is drawn from a copy pre-scaled by the whole number
// k = ceil(zoom) and shrunk the rest of the way with smoothing on. At a
// whole-number zoom that is exact; in between, only the edge of each pixel
// blends over one device pixel, so all pixels look the same size instead of
// some being a pixel wider than others as with nearest-neighbour.
// Edges are rounded from world positions, so neighbouring tiles share their
// edges exactly: no seams, no overlaps. Positions are rounded in world
// space (world pixels × zoom) and then moved by one whole-pixel offset for
// the view, so panning shifts everything by whole pixels: a cached layer
// painted at the same zoom (see layer.ts) lines up with live drawing pixel
// for pixel.

import type { Camera } from "./camera.ts";
import type { Baked } from "./bake.ts";
import type { Draw2D } from "./gfx.ts";
import { INK, colour } from "./palette.ts";
import type { Sprite, Variant } from "./sprites.ts";

/** Largest pre-scale: the closest zoom level (see play/zoom.ts), so every level draws at its own scale. */
const MAX_K = 11;

export class WorldPainter {
  readonly ctx: Draw2D;
  private started = false;
  private zoom = 1;
  /** Device pixels added to the rounded world position. */
  private ox = 0;
  private oy = 0;
  private viewW = 1;
  private viewH = 1;
  private k = 1;
  /** drawImage calls this frame, for the perf overlay. */
  draws = 0;

  constructor(ctx: Draw2D) {
    this.ctx = ctx;
  }

  /** Starts a world frame for a camera. */
  begin(cam: Camera): void {
    this.beginAt(cam.zoom, viewOffset(cam.viewW, cam.x, cam.zoom), viewOffset(cam.viewH, cam.y, cam.zoom), cam.viewW, cam.viewH);
  }

  /** Starts a frame at `zoom` with the world origin `ox, oy` device pixels from the surface's corner, on a `w × h` surface. */
  beginAt(zoom: number, ox: number, oy: number, w: number, h: number): void {
    this.started = true;
    this.zoom = zoom;
    this.ox = ox;
    this.oy = oy;
    this.viewW = w;
    this.viewH = h;
    this.k = Math.max(1, Math.min(MAX_K, Math.ceil(zoom - 1e-6)));
    this.draws = 0;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.imageSmoothingEnabled = Math.abs(zoom - Math.round(zoom)) > 1e-6 || zoom < 1;
  }

  /** Device pixels per world pixel this frame. */
  get scale(): number {
    return this.zoom;
  }

  /**
   * Draws a cached layer image whose corner is at world-rounded device
   * pixel (px, py) (see layer.ts), one to one, so it matches live drawing.
   */
  image(img: Baked, px: number, py: number, w: number, h: number): void {
    const smooth = this.ctx.imageSmoothingEnabled;
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.drawImage(img, px + this.ox, py + this.oy, w, h);
    this.ctx.imageSmoothingEnabled = smooth;
    this.draws++;
  }

  /** Device x of a world x: rounded in world space, then moved by the view's whole-pixel offset. */
  screenX(wx: number): number {
    if (!this.started) throw new Error("WorldPainter.begin() not called");
    return Math.round(wx * this.zoom) + this.ox;
  }

  screenY(wy: number): number {
    if (!this.started) throw new Error("WorldPainter.begin() not called");
    return Math.round(wy * this.zoom) + this.oy;
  }

  /** Screen edges of a world rectangle, rounded so neighbours share them. */
  edges(wx: number, wy: number, ww: number, wh: number): [number, number, number, number] {
    const x0 = this.screenX(wx);
    const y0 = this.screenY(wy);
    return [x0, y0, this.screenX(wx + ww) - x0, this.screenY(wy + wh) - y0];
  }

  /**
   * A sprite with its top-left at world (wx, wy). `scale` grows or shrinks
   * it about its bottom centre, where it stands (`scaleY`, if given, its
   * height apart from its width, for squash and stretch); `flip` mirrors it.
   */
  sprite(s: Sprite, wx: number, wy: number, variant: Variant = "normal", alpha = 1, scale = 1, flip = false, scaleY = scale): void {
    const sw = s.width * scale;
    const sh = s.height * scaleY;
    const [x, y, w, h] = this.edges(wx + (s.width - sw) / 2, wy + (s.height - sh), sw, sh);
    if (w <= 0 || h <= 0 || x >= this.viewW || y >= this.viewH || x + w <= 0 || y + h <= 0) return;
    this.ctx.globalAlpha = alpha;
    if (flip) this.ctx.setTransform(-1, 0, 0, 1, 2 * x + w, 0);
    const pt = s.part(variant, this.k);
    this.ctx.drawImage(pt.img, pt.sx, pt.sy, pt.sw, pt.sh, x, y, w, h);
    if (flip) this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.globalAlpha = 1;
    this.draws++;
  }

  /** A filled world rectangle in a palette colour. */
  rect(wx: number, wy: number, ww: number, wh: number, key: string, alpha = 1): void {
    const [x, y, w, h] = this.edges(wx, wy, ww, wh);
    if (w <= 0 || h <= 0) return;
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = colour(key);
    this.ctx.fillRect(x, y, w, h);
    this.ctx.globalAlpha = 1;
  }

  /**
   * A thin axis-aligned line along a world edge, from (wx, wy) right by `ww`
   * or down by `wh` (the other is 0). It is `px` device pixels thick at any
   * zoom, centred on the edge, so grids stay fine when zoomed in.
   */
  line(wx: number, wy: number, ww: number, wh: number, key: string, alpha: number, px: number): void {
    const [x, y, w, h] = this.edges(wx, wy, ww, wh);
    const half = Math.floor(px / 2);
    this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = colour(key);
    if (ww === 0) this.ctx.fillRect(x - half, y, px, h);
    else this.ctx.fillRect(x, y - half, w, px);
    this.ctx.globalAlpha = 1;
  }

  /** A soft cast shadow: an ink ellipse sprite stretched over a world rectangle. */
  shadow(shape: Sprite, wx: number, wy: number, ww: number, wh: number, alpha = 0.25): void {
    const [x, y, w, h] = this.edges(wx, wy, ww, wh);
    if (w <= 0 || h <= 0) return;
    this.ctx.globalAlpha = alpha;
    const pt = shape.part("ink", this.k);
    this.ctx.drawImage(pt.img, pt.sx, pt.sy, pt.sw, pt.sh, x, y, w, h);
    this.ctx.globalAlpha = 1;
    this.draws++;
  }

  /** Clears the whole screen to a colour (the void around the map). */
  clear(key = INK): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillStyle = colour(key);
    this.ctx.fillRect(0, 0, this.viewW, this.viewH);
  }
}

/** Whole device pixels from the screen's edge to the world origin, for a view `view` pixels wide centred on world `centre`. */
export function viewOffset(view: number, centre: number, zoom: number): number {
  return Math.round(view / 2 - centre * zoom);
}
