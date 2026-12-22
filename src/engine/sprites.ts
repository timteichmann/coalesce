// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprites are written in the source as rows of palette keys ("." is
// transparent), easy to edit and to diff. A sprite is only parsed and
// painted when first drawn, so start-up never builds art the session may
// never show. Each look is baked once per variant and per whole-number
// scale: the world draws sprites pre-scaled by k = ceil(zoom) with
// smoothing on ("sharp bilinear"), which keeps pixels even at any zoom.

import { bake, type Baked, type Paint2D } from "./bake.ts";
import { place, type Part, type Slot } from "./sheet.ts";
import { CLEAR, GLOW_ALPHA, INK, PALETTE, WHITE, colour, fill as fillOf, glowKey, isGlow } from "./palette.ts";

/** normal: as drawn; white: a flash silhouette; ink: a silhouette for cast shadows. */
export type Variant = "normal" | "white" | "ink";

export interface Parsed {
  readonly width: number;
  readonly height: number;
  /** Palette key per pixel, row by row ("." for transparent). */
  readonly keys: readonly string[];
}

/** Parses sprite rows, with errors that name the sprite, row and column. */
export function parseRows(name: string, rows: readonly string[]): Parsed {
  if (rows.length === 0) throw new Error(`sprite "${name}" has no rows`);
  const width = rows[0]!.length;
  if (width === 0) throw new Error(`sprite "${name}" has empty rows`);
  const keys: string[] = [];
  rows.forEach((row, y) => {
    if (row.length !== width) {
      throw new Error(`sprite "${name}" row ${y} is ${row.length} wide, expected ${width}`);
    }
    for (let x = 0; x < row.length; x++) {
      const k = row[x]!;
      if (k !== CLEAR && PALETTE[k] === undefined && !isGlow(k)) {
        throw new Error(`sprite "${name}" row ${y} column ${x}: unknown palette key "${k}"`);
      }
      keys.push(k);
    }
  });
  return { width, height: rows.length, keys };
}

/** Ink at partial opacity: the soft rim of a cast shadow. */
const SOFT_INK = new Set(GLOW_ALPHA.map((_, level) => glowKey(INK, level)));

/**
 * The fill a key is painted with in a variant, or null for none. Glow is
 * light, not a body: flashes and cast shadows leave it out, except that a
 * shadow keeps its own soft rim.
 */
function fillFor(key: string, variant: Variant): string | null {
  if (key === CLEAR) return null;
  if (variant === "normal") return fillOf(key);
  if (isGlow(key)) return variant === "ink" && SOFT_INK.has(key) ? fillOf(key) : null;
  return colour(variant === "white" ? WHITE : INK);
}

/** Paints parsed pixels at scale `k`, merging runs of one colour into one rect. */
export function paintParsed(ctx: Paint2D, p: Parsed, variant: Variant, k: number, ox = 0, oy = 0): void {
  for (let y = 0; y < p.height; y++) {
    let x = 0;
    while (x < p.width) {
      const fill = fillFor(p.keys[y * p.width + x]!, variant);
      let end = x + 1;
      while (end < p.width && fillFor(p.keys[y * p.width + end]!, variant) === fill) end++;
      if (fill !== null) {
        ctx.fillStyle = fill;
        ctx.fillRect(ox + x * k, oy + y * k, (end - x) * k, k);
      }
      x = end;
    }
  }
}

export class Sprite {
  readonly name: string;
  private readonly rows: readonly string[];
  private parsed: Parsed | null = null;
  private readonly images = new Map<string, Baked>();
  /** Per look: its place on a sprite sheet (null: not on one), and where to draw it from until then. */
  private readonly slots = new Map<string, { slot: Slot | null; own: Part }>();

  constructor(name: string, rows: readonly string[]) {
    this.name = name;
    this.rows = rows;
  }

  get width(): number {
    return this.parse().width;
  }

  get height(): number {
    return this.parse().height;
  }

  parse(): Parsed {
    return (this.parsed ??= parseRows(this.name, this.rows));
  }

  /** The baked look for a variant at whole-number scale `k`. */
  image(variant: Variant = "normal", k = 1): Baked {
    const scale = Math.max(1, Math.round(k));
    const id = `${variant}:${scale}`;
    let img = this.images.get(id);
    if (!img) {
      const p = this.parse();
      img = bake(p.width * scale, p.height * scale, (ctx) => paintParsed(ctx, p, variant, scale));
      this.images.set(id, img);
    }
    return img;
  }

  /**
   * Where to draw a look from: its copy on a sprite sheet once the sheet
   * holds it (see sheet.ts), its own image until then or if it isn't on one.
   */
  part(variant: Variant = "normal", k = 1): Part {
    const id = `${variant}:${Math.max(1, Math.round(k))}`;
    let e = this.slots.get(id);
    if (!e) {
      const img = this.image(variant, k);
      e = { slot: place(img), own: { img, sx: 0, sy: 0, sw: img.width, sh: img.height } };
      this.slots.set(id, e);
    }
    return e.slot?.ready ?? e.own;
  }
}

const registry = new Map<string, Sprite>();

/** Declares a sprite. Parsing and painting wait until it is first used. */
export function sprite(name: string, rows: readonly string[]): Sprite {
  if (registry.has(name)) throw new Error(`sprite "${name}" defined twice`);
  const s = new Sprite(name, rows);
  registry.set(name, s);
  return s;
}

/** Every declared sprite (tests parse them all to catch typos). */
export function allSprites(): readonly Sprite[] {
  return [...registry.values()];
}
