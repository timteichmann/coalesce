// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The wild around the land: trees, bushes, rocks, flowers, and the small
// animals that live there. Drawn like items (masks shaded per material
// plus hand-placed pixels), but kept calmer and darker than items so the
// things the player works with stay in front.

import { shadeMask, type Material } from "../engine/shade.ts";
import { Sprite } from "../engine/sprites.ts";
import { conifer, crown, overlay, type Clump } from "./foliage.ts";

/** Leaf tones, darkest to lightest: warm broadleaf, cool needles, low bushes. */
const LEAVES = [",;:-=+", ",;:-==", ",;:--="];
const NEEDLES = ",,;:-=";
const BUSH_LEAVES = ",;:-=+";
/** Bark, duller than the wood items so it stays behind them. */
const BARK: Material = { tones: "abbcd" };
const MOSSY: Material = { tones: "01223" };

/** Trees are 24 × 30: they stand on their tile and reach 14 px into the one above and 4 px to each side. */
export const TREE_W = 24;
export const TREE_H = 30;

const blank = (w: number, h: number): string[] => Array.from({ length: h }, () => ".".repeat(w));

const TRUNK = shadeMask(
  [
    "..%%%%..",
    "..%%%%..",
    "..%%%%..",
    "..%%%%..",
    "..%%%%..",
    "..%%%%..",
    "..%%%%..",
    ".%%%%%%.",
    "%%%..%%%",
  ],
  [BARK],
);

function broadleaf(name: string, seed: number, clumps: readonly Clump[], tones: string): Sprite {
  const trunk = overlay(blank(TREE_W, TREE_H), TRUNK, 8, TREE_H - TRUNK.length);
  return new Sprite(name, overlay(trunk, crown({ width: TREE_W, height: TREE_H, clumps, tones, seed }), 0, 0));
}

/** Broadleaf trees: a wide crown, a tall one, and one leaning to the right. */
export const OAKS: readonly Sprite[] = [
  broadleaf("oak0", 3, [[12, 7, 6], [6, 11, 5.4], [18, 10.5, 5.4], [8, 17, 5.2], [16.5, 17, 5.6], [12, 13, 5.6]], LEAVES[0]!),
  broadleaf("oak1", 8, [[12, 6, 5], [7.5, 11, 5], [16.5, 11, 5.2], [7.5, 18, 4.8], [16.5, 18, 4.8], [12, 15, 5.4]], LEAVES[1]!),
  broadleaf("oak2", 14, [[9, 8, 5.4], [16, 7, 5.2], [5.6, 14, 4.8], [19, 13, 4.6], [11, 18.5, 4.6], [13.5, 13.5, 5.4]], LEAVES[2]!),
];

function pine(name: string, seed: number, width: number, height: number, skirts: number): Sprite {
  const trunk = overlay(blank(TREE_W, TREE_H), TRUNK, 8, TREE_H - TRUNK.length);
  return new Sprite(name, overlay(trunk, conifer(width, height, skirts, NEEDLES, seed), (TREE_W - width) / 2, TREE_H - 4 - height));
}

/** Conifers: a broad one and a slim, shorter one. */
export const PINES: readonly Sprite[] = [pine("pine0", 5, 20, 26, 4), pine("pine1", 11, 16, 23, 4)];

/** Bushes, 18 × 14: like OAKS, low on the ground. */
export const BUSH_W = 18;
export const BUSH_H = 14;

function bushRows(seed: number, clumps: readonly Clump[]): string[] {
  return crown({ width: BUSH_W, height: BUSH_H, clumps, tones: BUSH_LEAVES, seed });
}

const BUSH_CLUMPS: readonly (readonly Clump[])[] = [
  [[9, 5.5, 4.4], [5, 8.5, 4], [13, 8.5, 4]],
  [[6.5, 7, 4.8], [13, 9, 3.8]],
  [[12, 6.5, 4.6], [5.5, 9, 3.8], [10, 10, 3]],
];

export const BUSHES: readonly Sprite[] = BUSH_CLUMPS.map((c, i) => new Sprite(`bush${i}`, bushRows(21 + i * 4, c)));

/** Bushes with a scatter of berries, each with its lit pixel. */
export const BERRY_BUSHES: readonly Sprite[] = BUSH_CLUMPS.slice(0, 2).map(
  (c, i) =>
    new Sprite(
      `bush-berry${i}`,
      ([[5, 7], [9, 4], [12, 8], [8, 10]] as const).reduce((rows, [x, y]) => overlay(rows, ["sq", "qp"], x, y), bushRows(21 + i * 4, c)),
    ),
);

function boulder(name: string, rows: readonly string[]): Sprite {
  return new Sprite(name, shadeMask(rows, [MOSSY]));
}

/** Mossy rocks, darker than stone items so they never look like one. */
export const BOULDERS: readonly Sprite[] = [
  boulder("boulder0", [
    ".....===+.......",
    "...:=%%-==+.....",
    "..=%%%%%%:-%....",
    "..%%%%%%%%%%%...",
    ".%%%%%%1%%%%%%..",
    ".%%%%%1%%%%%%%%.",
    ".%%%%%%%%%%%%%%.",
    "..%%%%%%%%%%%%..",
  ]),
  boulder("boulder1", [
    "...-==..........",
    "..=%%-=+........",
    ".%%%%%%%%.-=....",
    ".%%%%%%%%%%%-+..",
    "%%%%1%%%%%%%%%..",
    "%%%%%%%%%1%%%%%.",
    ".%%%%%%%%%%%%%..",
  ]),
];

/** A fern: arching fronds, lit on their upper sides. */
export const FERN = new Sprite("fern", [
  ".....-..-....",
  "..--.=-.=.--.",
  ".-==-.=-=-==-",
  "-=.-=-==-=-.=",
  "-..:-=-=-=-..",
  ".:--=-=-=--:.",
  "::-.:-:-:.--:",
  ":...;:;:;...:",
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
  ".....+....",
  "..+..=..+.",
  "+.=.+=..=.",
  "=.-=.-=.-+",
  "-=-=-=-=-=",
  ":-:-:-:-:-",
  ".;:;:;:;:.",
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
        "P~P...P..",
        "SP=..P~P.",
        "..=..SP=.",
        "..=P..=..",
        "..P~P.=..",
        "..SP==-..",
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

// ---- animals ----

/** A rabbit sitting, facing right. */
export const RABBIT_SIT = new Sprite("rabbit-sit", [
  "......cc.",
  "......dc.",
  ".......d.",
  "...dddee.",
  "..deeee0e",
  ".gdeeeedd",
  "..dddddd.",
  "..cc.cc..",
]);

/** A rabbit in mid hop, facing right. */
export const RABBIT_HOP = new Sprite("rabbit-hop", [
  "........cc",
  ".......dc.",
  "..ddddddee",
  ".gdeeeee0e",
  "..dddddddd",
  ".cc....cc.",
]);

/** A bird seen from above, wings up and down. */
export const BIRD = [
  new Sprite("bird-up", [
    "1.......1",
    "21.....12",
    ".21.2.12.",
    "...131...",
    "....1....",
  ]),
  new Sprite("bird-down", [
    "....1....",
    "...131...",
    ".222322..",
    "21.....12",
    "1.......1",
  ].map((r) => r.padEnd(9, "."))),
];

/** A butterfly, wings open and closed. */
export const BUTTERFLY = [
  new Sprite("butterfly-open", [
    "BA.AB",
    "zA0Az",
    ".z.z.",
  ]),
  new Sprite("butterfly-shut", [
    ".A.A.",
    ".zAz.",
    "..0..",
  ]),
];
