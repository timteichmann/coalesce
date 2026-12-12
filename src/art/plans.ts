// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Plans: the item a spawner recipe makes, bought into a spawner from the
// build drawer. Every plan is the same pegged-out hide with a small picture
// of its spawner scratched onto it, so plans read as one family and each
// still shows what it builds. [proposal: placeholder until per-era art]

import { CLEAR } from "../engine/palette.ts";
import type { Material } from "../engine/shade.ts";

/** A pale scraped hide. */
export const PLAN_HIDE: Material = { tones: "bcdef" };

/** The hide, pegged at its corners (wood). */
export const PLAN_BASE: readonly string[] = [
  "................",
  ".j............j.",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  ".j............j.",
  "................",
];

/**
 * A finished plan: the shaded hide `base` with the shaded spawner `picture`
 * (16 × 16) drawn on it at half size, its middle on the hide's. Each 2 × 2
 * block of the picture becomes its most common colour; ties go to the
 * darker-in-reading-order first, and blocks mostly clear stay hide.
 */
export function planRows(base: readonly string[], picture: readonly string[]): string[] {
  const out = base.map((r) => r.split(""));
  const half = Math.floor(picture.length / 2);
  const ox = Math.floor((base[0]!.length - half) / 2);
  const oy = Math.floor((base.length - half) / 2);
  for (let y = 0; y < half; y++) {
    for (let x = 0; x < half; x++) {
      const counts = new Map<string, number>();
      let clear = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) {
        const k = picture[y * 2 + dy]?.[x * 2 + dx] ?? CLEAR;
        if (k === CLEAR) clear++;
        else counts.set(k, (counts.get(k) ?? 0) + 1);
      }
      if (clear > 2) continue;
      let best = CLEAR;
      let n = 0;
      for (const [k, c] of counts) if (c > n) [best, n] = [k, c];
      const row = out[oy + y];
      if (row && row[ox + x] !== undefined && row[ox + x] !== CLEAR) row[ox + x] = best;
    }
  }
  return out.map((r) => r.join(""));
}
