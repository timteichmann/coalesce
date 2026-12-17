// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Every cached image goes through bake(): paint it once on an
// OffscreenCanvas and hand out an ImageBitmap that is never repainted.
// Drawing one canvas onto another every frame is very slow in Firefox for
// Android (and made its audio crackle); bitmaps are not. Never repainting
// also lets the frame recorder compare images by identity.
// Where OffscreenCanvas or bitmaps are missing (tests, old browsers), or
// with ?nobitmap, it falls back to a plain canvas from a replaceable factory.

import { mark, measure } from "./debug.ts";

export type Paint2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
export type Baked = ImageBitmap | HTMLCanvasElement | OffscreenCanvas;

/** A drawable surface with a 2D context; tests supply a software one. */
export interface Surface {
  readonly width: number;
  readonly height: number;
  getContext(kind: "2d"): unknown;
}

let factory: ((w: number, h: number) => Surface) | null = null;
let bitmaps = true;
let count = 0;
/** Bakes in progress (a chunk bake may bake its mist), so only the outer one is timed. */
let depth = 0;

/** Replaces how fallback canvases are made (for tests without a DOM). */
export function setCanvasFactory(make: ((w: number, h: number) => Surface) | null): void {
  factory = make;
}

/** Turns ImageBitmaps off (the ?nobitmap experiment) or back on. */
export function setBitmaps(on: boolean): void {
  bitmaps = on;
}

/** How many images have been baked so far (for perf stats and tests). */
export function bakedCount(): number {
  return count;
}

/** A fresh surface of the given size, for one-off painting. */
export function surface(w: number, h: number): Surface {
  const width = Math.max(1, Math.ceil(w));
  const height = Math.max(1, Math.ceil(h));
  if (factory) return factory(width, height);
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(width, height);
  if (typeof document !== "undefined") {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    return c;
  }
  throw new Error("no canvas available: call setCanvasFactory() first");
}

/** Paints `w × h` pixels once and returns an image that never changes. */
export function bake(w: number, h: number, paint: (ctx: Paint2D) => void): Baked {
  const since = depth === 0 ? mark() : 0;
  const s = surface(w, h);
  const ctx = s.getContext("2d") as Paint2D | null;
  if (!ctx) throw new Error("2d context unavailable");
  ctx.imageSmoothingEnabled = false;
  depth++;
  try {
    paint(ctx);
  } finally {
    depth--;
  }
  count++;
  const img = !factory && bitmaps && typeof OffscreenCanvas !== "undefined" && s instanceof OffscreenCanvas ? s.transferToImageBitmap() : (s as unknown as Baked);
  if (depth === 0) measure("bake", since);
  return img;
}

/** What a baked image changed from a predecessor (see derive). */
export interface Change {
  readonly from: Baked;
  /** Rectangles (x, y, w, h in the image's pixels, four numbers each) outside which the image equals `from`. */
  readonly rects: readonly number[];
}

const changes = new WeakMap<object, Change>();

/**
 * Declares that `img` (same size as `from`) shows what `from` shows except
 * inside `rects` (x, y, w, h in image pixels, four numbers each), so the
 * frame recorder, seeing one drawn where the other was, repaints only
 * those. `from` forgets its own such link, so a chain of them isn't kept.
 */
export function derive(img: Baked, from: Baked, rects: readonly number[]): void {
  changes.delete(from);
  changes.set(img, { from, rects });
}

/** What `img` changed from its predecessor, if it was declared (see derive). */
export function changeOf(img: unknown): Change | undefined {
  return typeof img === "object" && img !== null ? changes.get(img) : undefined;
}
