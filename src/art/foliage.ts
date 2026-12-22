// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Leaves for the wild: trees and bushes built from round clumps of leaves.
// Each clump is lit as a ball from the top left, the crown as a whole is
// lit the same way over it, and a clump casts a thin shade on the ones
// behind it, so a crown reads as a mass of leaves rather than one ball.
// Tones break up in small leaf-sized dashes, and outlines are the leaves'
// own darkest tone, lighter where the light falls. The result is ordinary
// sprite rows, worked out once.

import { CLEAR } from "../engine/palette.ts";
import { hash2 } from "../engine/rng.ts";

/** A round clump of leaves: centre and radius in pixels. */
export type Clump = readonly [x: number, y: number, r: number];

/** Towards the light: top left and in front, as in engine/shade.ts. */
const LIGHT = [-0.55, -0.6, 0.58] as const;

export interface Crown {
  readonly width: number;
  readonly height: number;
  /** Clumps from back to front. */
  readonly clumps: readonly Clump[];
  /** Six palette keys, darkest (outline) to lightest. */
  readonly tones: string;
  readonly seed: number;
}

/** The leaves of a crown as sprite rows. */
export function crown(c: Crown): string[] {
  const { width, height, clumps, tones, seed } = c;
  // Which clump shows at each pixel (-1: none), its rim frayed by leaves.
  const front = new Int8Array(width * height).fill(-1);
  clumps.forEach(([cx, cy, r], i) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const fray = hash2(seed * 17 + i * 5 + (x >> 1), y) * 1.1 - 0.7;
        if (Math.hypot(x + 0.5 - cx, y + 0.5 - cy) < r + fray) front[y * width + x] = i;
      }
    }
  });
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= width || y >= height ? -1 : front[y * width + x]!);
  const left = Math.min(...clumps.map(([x, , r]) => x - r));
  const right = Math.max(...clumps.map(([x, , r]) => x + r));
  const top = Math.min(...clumps.map(([, y, r]) => y - r));
  const bottom = Math.max(...clumps.map(([, y, r]) => y + r));
  const rows: string[] = [];
  for (let y = 0; y < height; y++) {
    let row = "";
    for (let x = 0; x < width; x++) {
      const i = at(x, y);
      if (i < 0) {
        row += CLEAR;
        continue;
      }
      const shaded = at(x + 1, y) < 0 || at(x, y + 1) < 0;
      if (shaded || at(x - 1, y) < 0 || at(x, y - 1) < 0) {
        row += tones[shaded ? 0 : 1]!;
        continue;
      }
      const [cx, cy, r] = clumps[i]!;
      const own = lit((x + 0.5 - cx) / r, (y + 0.5 - cy) / r);
      const whole = lit(((x + 0.5 - left) / (right - left)) * 2 - 1, ((y + 0.5 - top) / (bottom - top)) * 2 - 1);
      const leaf = (hash2(seed * 31 + (x >> 1), y * 7 + i) - 0.5) * 0.24;
      let v = own * 0.6 + whole * 0.4 + leaf;
      // In the shade of the clump in front, just above its rim.
      if (at(x, y + 1) > i || at(x + 1, y + 1) > i) v -= 0.4;
      row += tones[v > 0.86 ? 5 : v > 0.66 ? 4 : v > 0.42 ? 3 : v > 0.16 ? 2 : 1]!;
    }
    rows.push(row);
  }
  return rows;
}

/** Light on a ball at (nx, ny) from its centre, in radii: 0 or less (dark) to 1 (lit). */
function lit(nx: number, ny: number): number {
  const flat = nx * nx + ny * ny;
  return nx * LIGHT[0] + ny * LIGHT[1] + Math.sqrt(Math.max(0, 1 - flat)) * LIGHT[2];
}

/**
 * A conifer: skirts of needles one over the other, wider towards the
 * ground, each lit on its left and along its ragged hem, and dark where
 * the skirt above hangs over it.
 */
export function conifer(width: number, height: number, skirts: number, tones: string, seed: number): string[] {
  const mid = width / 2;
  const g: string[][] = Array.from({ length: height }, () => Array<string>(width).fill(CLEAR));
  const step = height / (skirts + 0.35);
  // From the lowest skirt up, so each hangs over the one below.
  for (let s = skirts - 1; s >= 0; s--) {
    const y0 = Math.round(s * step);
    const y1 = Math.min(height - 1, Math.round((s + 1.35) * step) - 1);
    const reach = (mid - 0.5) * (0.36 + (0.64 * (s + 1)) / skirts);
    for (let y = y0; y <= y1; y++) {
      const t = (y - y0 + 1) / (y1 - y0 + 1);
      const half = s === 0 ? Math.max(0.6, reach * t) : reach * (0.3 + 0.7 * t);
      for (let x = 0; x < width; x++) {
        const u = (x + 0.5 - mid) / half;
        // Boughs droop: the hem is lower at the sides than in the middle, and ragged.
        const hem = y1 - 1.6 * (1 - Math.abs(u)) - Math.floor(hash2(seed + s * 13 + (x >> 1), 5) * 2);
        if (Math.abs(u) > 1 || y > hem) continue;
        const edge = y + 1 > hem || (x + 1.5 - mid) / half > 1;
        const v = 0.55 - u * 0.5 + t * 0.22 - (t < 0.4 && s > 0 ? 0.4 : 0) + (hash2(seed * 7 + x, y * 3 + s) - 0.5) * 0.25;
        g[y]![x] = tones[edge ? 0 : v > 0.98 ? 5 : v > 0.76 ? 4 : v > 0.5 ? 3 : v > 0.22 ? 2 : 1]!;
      }
    }
  }
  return g.map((r) => r.join(""));
}

/** Draws `over` onto `under` with its corner at (x, y), clear pixels left out; both as sprite rows. */
export function overlay(under: readonly string[], over: readonly string[], x: number, y: number): string[] {
  const g = under.map((r) => [...r]);
  over.forEach((row, dy) =>
    [...row].forEach((ch, dx) => {
      if (ch !== CLEAR && g[y + dy]?.[x + dx] !== undefined) g[y + dy]![x + dx] = ch;
    }),
  );
  return g.map((r) => r.join(""));
}
