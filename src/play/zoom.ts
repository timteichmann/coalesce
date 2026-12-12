// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Fixed zoom levels for the map: whole numbers of device pixels per world
// pixel, each about 1.4 times the last, from the whole land at its largest
// (60 × 60 tiles) down to a close look. Whole numbers keep every art pixel
// the same size and need no smoothing; and as the map only ever shows a
// few zooms, what is cached per zoom (sprites, layers, chunks) is reused
// instead of baked again for every in-between step.

/** The zoom levels, from far out to close in. */
export const ZOOM_LEVELS: readonly number[] = [1, 2, 3, 4, 6, 8, 11];

/** The level closest to `zoom` (in ratio, not difference). */
export function nearestLevel(zoom: number): number {
  let best = ZOOM_LEVELS[0]!;
  for (const l of ZOOM_LEVELS) if (Math.abs(Math.log(l / zoom)) < Math.abs(Math.log(best / zoom))) best = l;
  return best;
}

/** The level `steps` levels in (positive) or out (negative) from the one nearest `zoom`, stopping at the ends. */
export function stepLevel(zoom: number, steps: number): number {
  const i = ZOOM_LEVELS.indexOf(nearestLevel(zoom));
  return ZOOM_LEVELS[Math.max(0, Math.min(ZOOM_LEVELS.length - 1, i + steps))]!;
}

/**
 * The closest level at which `w × h` world pixels fit into a view of
 * `viewW × viewH` device pixels with `marginX` on each side and `top` and
 * `bottom` kept free; the farthest level if none fits.
 */
export function fitLevel(w: number, h: number, viewW: number, viewH: number, marginX: number, top: number, bottom: number): number {
  let best = ZOOM_LEVELS[0]!;
  for (const l of ZOOM_LEVELS) if (w * l <= viewW - 2 * marginX && h * l <= viewH - top - bottom) best = l;
  return best;
}
