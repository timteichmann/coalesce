// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprite sheets: baked sprite images copied into a few large pages, so
// consecutive draws take their pixels from the same image. A phone's
// graphics side can then batch them instead of switching images for every
// draw. A page is painted on its own surface and handed out as a fresh
// baked image (never repainted, as the frame recorder needs) by
// commitSheets(), which runs once at the start of a frame; a sprite placed
// in a frame keeps drawing from its own image until then. Each copy gets a
// border of its edge pixels repeated outward, so smoothed scaling at its
// edge blends with itself, as it does at the edge of a separate image, and
// never with a neighbour on the page. Images too large to share a page
// stay on their own. ?nosheet turns sheets off.

import { bake, surface, type Baked, type Paint2D, type Surface } from "./bake.ts";

/** Page side in pixels. */
const PAGE = 1024;
/** Repeated edge pixels around each copy. */
const GUTTER = 2;
/** Larger images stay on their own. */
const MAX_SIDE = 256;

/** Where to draw an image from: part of a page, or a whole image. */
export interface Part {
  readonly img: Baked;
  readonly sx: number;
  readonly sy: number;
  readonly sw: number;
  readonly sh: number;
}

class Page {
  readonly surface: Surface;
  readonly ctx: Paint2D;
  /** The image handed out, as of the last commit. */
  image: Baked | null = null;
  /** Copies placed, and how many of them the image holds. */
  placed = 0;
  committed = 0;
  /** Shelf packing: the current shelf's top and height, and the next free x on it. */
  shelfY = GUTTER;
  shelfH = 0;
  x = GUTTER;

  constructor() {
    this.surface = surface(PAGE, PAGE);
    this.ctx = this.surface.getContext("2d") as Paint2D;
    this.ctx.imageSmoothingEnabled = false;
  }

  /** A free spot for a w × h copy, or null when the page is full. */
  spot(w: number, h: number): { x: number; y: number } | null {
    if (this.x + w + GUTTER > PAGE) {
      this.shelfY += this.shelfH + 2 * GUTTER;
      this.shelfH = 0;
      this.x = GUTTER;
    }
    if (this.shelfY + h + GUTTER > PAGE) return null;
    const at = { x: this.x, y: this.shelfY };
    this.x += w + 2 * GUTTER;
    this.shelfH = Math.max(this.shelfH, h);
    return at;
  }
}

/** A copy's place on a page. */
export class Slot {
  readonly page: Page;
  /** The copy's number on its page; usable once the page image holds it. */
  readonly index: number;
  private part: Part | null = null;
  private readonly x: number;
  private readonly y: number;
  private readonly w: number;
  private readonly h: number;

  constructor(page: Page, index: number, x: number, y: number, w: number, h: number) {
    this.page = page;
    this.index = index;
    this.x = x;
    this.y = y;
    this.w = w;
    this.h = h;
  }

  /** Where to draw from, or null until the page image holds this copy. */
  get ready(): Part | null {
    const img = this.page.image;
    if (!img || this.index >= this.page.committed) return null;
    if (this.part?.img !== img) this.part = { img, sx: this.x, sy: this.y, sw: this.w, sh: this.h };
    return this.part;
  }
}

const pages: Page[] = [];
let enabled = true;

/** Turns sprite sheets off (the ?nosheet experiment) or back on; only before anything is placed. */
export function setSheets(on: boolean): void {
  enabled = on;
}

/** Copies an image onto a page; null when sheets are off or it is too large to share one. */
export function place(img: Baked): Slot | null {
  const w = img.width;
  const h = img.height;
  if (!enabled || w > MAX_SIDE || h > MAX_SIDE || w <= 0 || h <= 0) return null;
  let page = pages.at(-1);
  let at = page?.spot(w, h) ?? null;
  if (!page || !at) {
    page = new Page();
    pages.push(page);
    at = page.spot(w, h)!;
  }
  const c = page.ctx;
  const { x, y } = at;
  const g = GUTTER;
  // The image, then its edge rows and columns (and corners) stretched over the border.
  c.drawImage(img, x, y);
  c.drawImage(img, 0, 0, 1, h, x - g, y, g, h);
  c.drawImage(img, w - 1, 0, 1, h, x + w, y, g, h);
  c.drawImage(img, 0, 0, w, 1, x, y - g, w, g);
  c.drawImage(img, 0, h - 1, w, 1, x, y + h, w, g);
  c.drawImage(img, 0, 0, 1, 1, x - g, y - g, g, g);
  c.drawImage(img, w - 1, 0, 1, 1, x + w, y - g, g, g);
  c.drawImage(img, 0, h - 1, 1, 1, x - g, y + h, g, g);
  c.drawImage(img, w - 1, h - 1, 1, 1, x + w, y + h, g, g);
  return new Slot(page, page.placed++, x, y, w, h);
}

/**
 * Hands out a fresh image of every page with new copies. Call only at the
 * start of a frame, before anything of it is drawn: the pages' old images
 * are closed.
 */
export function commitSheets(): void {
  for (const page of pages) {
    if (page.committed === page.placed) continue;
    const old = page.image;
    page.image = bake(PAGE, PAGE, (ctx) => ctx.drawImage(page.surface as CanvasImageSource, 0, 0));
    page.committed = page.placed;
    if (old && "close" in old && typeof old.close === "function") old.close();
  }
}

/** Pages in use, for the perf figures. */
export function sheetPages(): number {
  return pages.length;
}
