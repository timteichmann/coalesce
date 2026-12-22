// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners that are trees and bushes, grown like the woods around the land
// (see foliage.ts) but in fresher greens, so they stand out from the wild
// and from the grass they are set in.

import { conifer, crown, overlay, type Clump } from "./foliage.ts";
import { OVERHANG, type ItemArt } from "./mask.ts";

const W = 16;
const H = 16 + OVERHANG;
/** Leaf tones, darkest to lightest. */
const FRESH = ",;-=+~";
const OAKEN = ",;:-=+";
const YOUNG = ";:=+~G";

type Rows = readonly string[];

const lit = (rows: Rows): ItemArt => ({ mats: [], rows, lit: true });

const EMPTY: Rows = Array.from({ length: H }, () => ".".repeat(W));

/** A trunk two pixels wide with a spread foot, from row `top` to the ground, its middle at `x`. */
function trunk(under: Rows, x: number, top: number, light: string, dark: string): Rows {
  const rows = Array.from({ length: H - top }, (_, i) => (i === H - top - 1 ? light + light + dark + dark : `.${light}${dark}.`));
  return overlay(under, rows, x - 2, top);
}

function leaves(under: Rows, clumps: readonly Clump[], tones: string, seed: number): Rows {
  return overlay(under, crown({ width: W, height: H, clumps, tones, seed }), 0, 0);
}

function fir(under: Rows, x: number, width: number, height: number, bottom: number, seed: number): Rows {
  return overlay(under, conifer(width, height, 3, OAKEN, seed), x, bottom - height);
}

/** Single pixels, or small pieces, set on top. */
function dotted(under: Rows, piece: Rows, at: readonly (readonly [number, number])[]): Rows {
  return at.reduce((r, [x, y]) => overlay(r, piece, x, y), under);
}

const stems = (xs: readonly number[], top: number, light: string, dark: string) => xs.reduce((r, x) => trunk(r, x, top, light, dark), EMPTY);

export const TREE_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A thicket: a round bush on a few stems, berries in it.
  thicket: lit(
    dotted(leaves(stems([5, 8, 11], 16, "c", "b"), [[6.4, 7.8, 3.4], [10, 8.4, 3.5], [4.3, 12.4, 3.3], [11.7, 12.6, 3.3], [8, 12.4, 4]], FRESH, 4), ["s", "q"], [[4, 11], [9, 7], [12, 11], [8, 14]]),
  ),
  // A grove: two young birches.
  grove: lit(leaves(leaves(stems([4, 12], 9, "g", "4"), [[4.4, 4.4, 3.2], [3.9, 7.8, 3.5]], YOUNG, 7), [[11.8, 6.2, 3.1], [12, 9.4, 3.5]], YOUNG, 9)),
  // A bramble: a low, wide tangle, heavy with berry clusters.
  bramble: lit(
    dotted(leaves(EMPTY, [[8, 11, 4.2], [3.9, 13.6, 3.9], [12.1, 13.4, 3.9], [8, 15, 4]], FRESH, 12), ["st", "qr"], [[3, 11], [7, 9], [11, 11], [5, 15], [10, 15], [13, 14]]),
  ),
  // An oak in full leaf, a sapling beside it.
  oakwood: lit(leaves(leaves(stems([6, 13], 11, "d", "b"), [[6, 4.6, 4.2], [3.8, 8.6, 3.8], [9, 8.4, 3.8]], OAKEN, 5), [[13, 11.4, 2.9]], OAKEN, 6)),
  // Old oaks grown together into one wide crown.
  oakgrove: lit(
    leaves(stems([3, 8, 13], 11, "d", "b"), [[8, 4, 3.8], [3.8, 5.6, 3.8], [12.4, 5.4, 3.7], [8, 8.4, 4], [3.6, 9.4, 3.4], [12.6, 9.4, 3.4]], OAKEN, 8),
  ),
  // Two pines, a drop of amber resin at the foot of one.
  pinewood: lit(dotted(fir(fir(stems([4, 12], 15, "d", "b"), 8, 8, 14, 18, 3), 0, 9, 17, 18, 5), ["zA", "yz"], [[7, 17]])),
  // Three tall pines.
  pineforest: lit(fir(fir(fir(stems([3, 8, 13], 15, "d", "b"), 0, 8, 14, 17, 3), 8, 8, 14, 17, 7), 3, 10, 18, 18, 5)),
};
