// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The world camera. It looks at a point of the world (in world pixels; a
// tile is 16 of them) at a free zoom, measured in device pixels per world
// pixel. Pinch and wheel zoom about the fingers or the cursor, so the point
// under them stays put. The view is kept on the map: the camera's centre
// stays inside the map's bounds, so the map can't be lost off screen; with
// an overhang set, the view itself stays on it but for that share of it.

export interface Bounds {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

/** Wheel zoom factor per step. */
const WHEEL_STEP = 1.2;

export class Camera {
  /** World point at the centre of the screen. */
  x = 0;
  y = 0;
  /** Device pixels per world pixel. */
  zoom = 1;
  minZoom = 0.25;
  maxZoom = 12;
  /** Screen size in device pixels. */
  viewW = 1;
  viewH = 1;
  bounds: Bounds = { x: 0, y: 0, w: 0, h: 0 };
  /**
   * When set, the share of the view (per axis) that may show past the
   * bounds; where the bounds are too small for that, they stay centred.
   * When null, only the camera's centre is kept inside them.
   */
  overhang: number | null = null;

  setView(w: number, h: number): void {
    this.viewW = Math.max(1, w);
    this.viewH = Math.max(1, h);
    this.clamp();
  }

  setBounds(b: Bounds): void {
    this.bounds = b;
    this.clamp();
  }

  /** Screen (device px) position of a world point. */
  toScreenX(wx: number): number {
    return (wx - this.x) * this.zoom + this.viewW / 2;
  }
  toScreenY(wy: number): number {
    return (wy - this.y) * this.zoom + this.viewH / 2;
  }

  /** World position of a screen (device px) point. */
  toWorldX(sx: number): number {
    return (sx - this.viewW / 2) / this.zoom + this.x;
  }
  toWorldY(sy: number): number {
    return (sy - this.viewH / 2) / this.zoom + this.y;
  }

  /** Pans by a screen distance in device pixels (dragging the map along). */
  pan(dx: number, dy: number): void {
    this.x -= dx / this.zoom;
    this.y -= dy / this.zoom;
    this.clamp();
  }

  /** Zooms by `ratio` about a screen point, keeping the world point under it fixed. */
  zoomAt(sx: number, sy: number, ratio: number): void {
    if (!(ratio > 0) || !Number.isFinite(ratio)) return;
    const wx = this.toWorldX(sx);
    const wy = this.toWorldY(sy);
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoom * ratio));
    this.x = wx - (sx - this.viewW / 2) / this.zoom;
    this.y = wy - (sy - this.viewH / 2) / this.zoom;
    this.clamp();
  }

  /** Sets the zoom to exactly `zoom` (clamped) about a screen point, keeping the world point under it fixed. */
  zoomTo(zoom: number, sx: number, sy: number): void {
    const wx = this.toWorldX(sx);
    const wy = this.toWorldY(sy);
    this.zoom = Math.max(this.minZoom, Math.min(this.maxZoom, zoom));
    this.x = wx - (sx - this.viewW / 2) / this.zoom;
    this.y = wy - (sy - this.viewH / 2) / this.zoom;
    this.clamp();
  }

  /** A pinch step from the input layer: pan with the fingers, then zoom about them. */
  pinch(cx: number, cy: number, ratio: number, panX: number, panY: number): void {
    this.pan(panX, panY);
    this.zoomAt(cx, cy, ratio);
  }

  /** A wheel step; positive steps zoom out. */
  wheel(cx: number, cy: number, steps: number): void {
    this.zoomAt(cx, cy, Math.pow(WHEEL_STEP, -steps));
  }

  /** The visible world rectangle, for drawing only what is on screen. */
  visible(): Bounds {
    const w = this.viewW / this.zoom;
    const h = this.viewH / this.zoom;
    return { x: this.x - w / 2, y: this.y - h / 2, w, h };
  }

  private clamp(): void {
    const b = this.bounds;
    const o = this.overhang;
    if (o === null) {
      this.x = Math.max(b.x, Math.min(b.x + b.w, this.x));
      this.y = Math.max(b.y, Math.min(b.y + b.h, this.y));
      return;
    }
    this.x = clampSpan(this.x, b.x, b.w, (this.viewW / this.zoom) * (0.5 - o));
    this.y = clampSpan(this.y, b.y, b.h, (this.viewH / this.zoom) * (0.5 - o));
  }
}

/** A centre kept at least `inset` inside the span [start, start + size], or the span's middle when it is too small. */
function clampSpan(c: number, start: number, size: number, inset: number): number {
  const lo = start + inset;
  const hi = start + size - inset;
  return lo > hi ? start + size / 2 : Math.max(lo, Math.min(hi, c));
}
