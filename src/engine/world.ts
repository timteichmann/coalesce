// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Drawing the world at any zoom without uneven pixels ("sharp bilinear").
// Each sprite is drawn from a copy pre-scaled by the whole number
// k = ceil(zoom) and shrunk the rest of the way with smoothing on. At a
// whole-number zoom that is exact; in between, only the edge of each pixel
// blends over one device pixel, so all pixels look the same size instead of
// some being a pixel wider than others as with nearest-neighbour.
// Edges are rounded from world positions, so neighbouring tiles share their
// edges exactly: no seams, no overlaps.

import type { Camera } from "./camera.ts";
import type { Draw2D } from "./gfx.ts";
import { INK, colour } from "./palette.ts";
import type { Sprite, Variant } from "./sprites.ts";

/** Largest pre-scale; beyond it the extra sharpness isn't visible. */
const MAX_K = 8;

export class WorldPainter {
  readonly ctx: Draw2D;
  private cam: Camera | null = null;
  private k = 1;
  /** drawImage calls this frame, for the perf overlay. */
  draws = 0;

  constructor(ctx: Draw2D) {
    this.ctx = ctx;
  }

  /** Starts a world frame for a camera. */
  begin(cam: Camera): void {
    this.cam = cam;
    this.k = Math.max(1, Math.min(MAX_K, Math.ceil(cam.zoom - 1e-6)));
    this.draws = 0;
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.globalAlpha = 1;
    this.ctx.imageSmoothingEnabled = Math.abs(cam.zoom - Math.round(cam.zoom)) > 1e-6 || cam.zoom < 1;
  }

  private get camera(): Camera {
    if (!this.cam) throw new Error("WorldPainter.begin() not called");
    return this.cam;
  }

  /** Screen edges of a world rectangle, rounded so neighbours share them. */
  edges(wx: number, wy: number, ww: number, wh: number): [number, number, number, number] {
    const c = this.camera;
    const x0 = Math.round(c.toScreenX(wx));
    const y0 = Math.round(c.toScreenY(wy));
    const x1 = Math.round(c.toScreenX(wx + ww));
    const y1 = Math.round(c.toScreenY(wy + wh));
    return [x0, y0, x1 - x0, y1 - y0];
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
    if (w <= 0 || h <= 0 || x >= this.camera.viewW || y >= this.camera.viewH || x + w <= 0 || y + h <= 0) return;
    this.ctx.globalAlpha = alpha;
    if (flip) this.ctx.setTransform(-1, 0, 0, 1, 2 * x + w, 0);
    this.ctx.drawImage(s.image(variant, this.k), x, y, w, h);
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
    this.ctx.drawImage(shape.image("ink", this.k), x, y, w, h);
    this.ctx.globalAlpha = 1;
    this.draws++;
  }

  /** Clears the whole screen to a colour (the void around the map). */
  clear(key = INK): void {
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.fillStyle = colour(key);
    this.ctx.fillRect(0, 0, this.camera.viewW, this.camera.viewH);
  }
}
