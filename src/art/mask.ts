// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Art as masks (see engine/shade.ts): rows of material symbols and palette
// keys, written as one indented block in the source.

import type { Material } from "../engine/shade.ts";

export interface ItemArt {
  readonly mats: readonly Material[];
  readonly rows: readonly string[];
}

/**
 * How far a structure may reach up into the tile behind it, in pixels: in
 * the 3/4 view tall things (a kiln's chimney, a tree's crown) stand up out
 * of their footprint. The map draws back to front, so the overhang covers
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
 * A structure's art, `size` pixels wide for its footprint and as tall as
 * its rows, up to OVERHANG more: it stands on the footprint's bottom edge.
 */
export function tall(mats: readonly Material[], body: string, size = 16): ItemArt {
  return block(mats, body, size, size, size + OVERHANG);
}
