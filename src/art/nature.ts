// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The wild around the land: trees, bushes, rocks and flowers. Drawn like
// items (masks shaded per material plus hand-placed pixels), but kept
// calmer and darker than items so the things the player works with stay
// in front.

import { shadeMask, type Material } from "../engine/shade.ts";
import { Sprite } from "../engine/sprites.ts";
import { WOOD } from "./materials.ts";

const LEAF: Material = { tones: "DEFGH", rim: "N" };
const NEEDLE: Material = { tones: "CDEFG", rim: "M" };
const BUSH: Material = { tones: "CDEFG", rim: "L" };
const MOSSY: Material = { tones: "01223", rim: "L" };
const BARK: Material = WOOD;

function shaded(name: string, mats: readonly Material[], rows: readonly string[]): Sprite {
  return new Sprite(name, shadeMask(rows, mats));
}

/** A broadleaf tree, 16 × 24: stands on its tile and reaches 8 px into the one above. */
export const OAK = shaded("oak", [LEAF, BARK], [
  "................",
  "......%%%.......",
  "....%%%%%%%%....",
  "...%%%%%%%%%%...",
  "..%%%%%%%%%%%%..",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  "%%%%%%%%%%%%%%%%",
  "%%%%D%%%%%%%%%%%",
  "%%%DD%%%%%%%D%%%",
  "%%%%%%%%%%%DD%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%DD%%%%..",
  "..%%%%%DD%%%%%..",
  "...%%%%%%%%%%...",
  ".....%%&&%%.....",
  "......&&&&......",
  "......&&&&......",
  "......&&&&......",
  "......&&&&......",
  ".....&&&&&&.....",
  "....&&&..&&&....",
  "................",
  "................",
]);

/** A pine, 16 × 24, like OAK. */
export const PINE = shaded("pine", [NEEDLE, BARK], [
  ".......%........",
  "......%%%.......",
  ".....%%%%%......",
  "....%%%%%%%.....",
  "......CCCC......",
  ".....%%%%%%.....",
  "....%%%%%%%%....",
  "...%%%%%%%%%%...",
  ".....CCCCCCC....",
  "....%%%%%%%%%...",
  "...%%%%%%%%%%%..",
  "..%%%%%%%%%%%%%.",
  "....CCCCCCCCC...",
  "...%%%%%%%%%%%..",
  "..%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%%",
  "%%%%%%%%%%%%%%%%",
  "......&&&&......",
  "......&&&&......",
  "......&&&&......",
  ".....&&&&&&.....",
  "................",
  "................",
  "................",
]);

export const BUSH_PLAIN = shaded("bush", [BUSH], [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  ".....%%%..%%....",
  "...%%%%%%%%%%...",
  "..%%%%%%%%%%%%..",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%..",
  "...%%%%%%%%%%...",
  "................",
  "................",
]);

export const BUSH_BERRY = shaded("bush-berry", [BUSH], [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  ".....%%%..%%....",
  "...%%%%%%%%%%...",
  "..%%%t%%%%%%%%..",
  ".%%%%%%%%%r%%%%.",
  ".%%r%%%%%%%%%%%.",
  ".%%%%%%%t%%%%%%.",
  "..%%%%%%%%%%r%..",
  "...%%%%%%%%%%...",
  "................",
  "................",
]);

/** A mossy rock, darker than stone items so it never looks like one. */
export const BOULDER = shaded("boulder", [MOSSY], [
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  "................",
  ".....GFFG.......",
  "...GF%%%FG%.....",
  "..F%%%%%%%%%....",
  "..%%%%%%%%%%%%..",
  ".%%%%%%%%%%%%%..",
  ".%%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%..",
  "................",
]);

/** Small decorations that lie flat on the ground, each smaller than a tile. */
export const PEBBLES = new Sprite("pebbles", [
  "..23....",
  ".1220...",
  "..00..3.",
  "......20",
  ".3......",
].map((r) => r.padEnd(8, ".")));

export const MUSHROOMS = new Sprite("mushrooms", [
  ".rr.....",
  "rs*r....",
  ".ff..rr.",
  ".fe.r*sr",
  ".....ff.",
  ".....fe.",
]);

export const TALL_GRASS = new Sprite("tall-grass", [
  "..G....G..",
  "..G.G..F.H",
  ".GF.F.GF.G",
  ".FE.FGFE.F",
  "GFEGEFEEFE",
  "EEDEDEDDED",
]);

/** Flower clusters: one per colour family. */
export const FLOWERS = ([
  ["flowers-red", "t", "s", "B"],
  ["flowers-gold", "A", "z", "u"],
  ["flowers-violet", "#", "8", "B"],
  ["flowers-white", "*", "5", "A"],
  ["flowers-blue", "V", "U", "A"],
] as const).map(
  ([name, petal, shade, heart]) =>
    new Sprite(
      name,
      [
        ".P.......",
        "PHP...P..",
        "SPF..PHP.",
        "..F..SPF.",
        "..FP..F..",
        "..PHP.F..",
        "..SPFFE..",
      ].map((r) => r.replaceAll("P", petal).replaceAll("S", shade).replaceAll("H", heart)),
    ),
);

/** A bare patch of earth. */
export const DIRT = new Sprite("dirt", [
  "....ccccc.....",
  "..ccbccccdcc..",
  ".ccccccbccccc.",
  "cccdcccccccbcc",
  ".cbccccdcccc..",
  "..ccccccbcc...",
  "....cccc......",
]);
