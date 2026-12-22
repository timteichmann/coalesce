// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Art as masks (see engine/shade.ts): rows of material symbols and palette
// keys, written as one indented block in the source.

import { shadeMask, type Material, type ShadeOptions } from "../engine/shade.ts";

export interface ItemArt {
  readonly mats: readonly Material[];
  readonly rows: readonly string[];
  /** Hand-placed keys that give light (flames, embers): they glow. */
  readonly emit?: string;
  /** Already lit (grown foliage, see foliage.ts): its keys are drawn as they are. */
  readonly lit?: boolean;
}

/** An art's finished pixels. */
export function shaded(a: ItemArt, opts: ShadeOptions = {}): string[] {
  return a.lit ? [...a.rows] : shadeMask(a.rows, a.mats, { emit: a.emit, ...opts });
}

/** The same art with these hand-placed keys giving light. */
export function glowing(a: ItemArt, emit: string): ItemArt {
  return { ...a, emit };
}

/**
 * How far a structure may reach up into the tile behind it, in pixels: in
 * the 3/4 view tall things (a kiln's chimney, a tree's crown) stand up out
 * of their tile. The map draws back to front, so the overhang covers
 * the lower edge of what stands behind.
 */
export const OVERHANG = 4;

function lines(body: string): string[] {
  return body
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

function block(mats: readonly Material[], body: string, width: number, height: number, most: number): ItemArt {
  const ls = lines(body);
  if (ls.length > most || ls.some((l) => l.length > width)) throw new Error(`art too big:\n${body}`);
  const rows = ls.map((l) => l.padEnd(width, "."));
  while (rows.length < height) rows.unshift(".".repeat(width));
  return { mats, rows };
}

/**
 * Art `size` pixels square from rows drawn bottom-aligned: rows missing at
 * the top are empty, short rows are filled up on the right (items are
 * centred when drawn). Leading spaces are ignored.
 */
export function art(mats: readonly Material[], body: string, size = 16): ItemArt {
  return block(mats, body, size, size, size);
}

/**
 * A structure's art, a tile (16 pixels) wide and as tall as its rows, up
 * to OVERHANG more: it stands on the tile's bottom edge.
 */
export function tall(mats: readonly Material[], body: string): ItemArt {
  return block(mats, body, 16, 16, 16 + OVERHANG);
}
