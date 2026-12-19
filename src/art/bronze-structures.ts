// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines and the storehouse of the Bronze Age, drawn like the
// items: oak timber, clay furnaces glowing at the mouth, bronze fittings.

import { tall } from "./mask.ts";
import {
  BRONZE,
  CLAY,
  FIRE,
  HIDE,
  LEAF,
  OAK,
  STONE,
} from "./materials.ts";
import type { ItemArt } from "./mask.ts";

export const BRONZE_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // Two young oaks.
  oakwood: tall(
    [LEAF, OAK],
    `
    ..^^^^..........
    .^^%%%^...^^^^..
    ^%%%%%%%.^%%%%^.
    %%%%%%%%^%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%.%%%%%%%%
    ...&&....%%%%%%.
    ...&&......&&...
    ...&&......&&...
    ...&&......&&...
    ...&&......&&...
    ...&&......&&...
    ...&&......&&...
    ..&&&&....&&&&..
    `,
  ),
  // Three tall oaks.
  oakgrove: tall(
    [LEAF, OAK],
    `
    .^^^^.....^^^^..
    ^^%%^^...^^%%^^.
    %%%%%%%.%%%%%%%%
    %%%%%%%^%%%%%%%%
    %%%%%%^^^%%%%%%%
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    ...&&..&&..&&...
    ...&&..&&..&&...
    ...&&..&&..&&...
    ...&&..&&..&&...
    ...&&..&&..&&...
    ...&&..&&..&&...
    ...&&..&&..&&...
    ..&&&&&&&&&&&&..
    `,
  ),
  // A domed clay kiln on a stone footing, fire in its mouth.
  kiln: tall(
    [CLAY, FIRE, STONE],
    `
    .......^^.......
    ......^%%^......
    .....^%%%%^.....
    ....^%%%%%%^....
    ...^%%%%%%%%^...
    ..^%%%%%%%%%%^..
    ..%%%%%%%%%%%%..
    .%%%%%%&&%%%%%%.
    .%%%%%&&&&%%%%%.
    .%%%%%&&&&%%%%%.
    ????????????????
    @@@@@@@@@@@@@@@@
    .@@@@@@@@@@@@@@.
    `,
  ),
};

/** The storehouse: an oak barn on a stone footing, a bronze-bound door. */
export const BRONZE_CONTAINER_ART: Readonly<Record<string, ItemArt>> = {
  // An oak barn on a stone footing, a bronze-bound door.
  storehouse: tall(
    [OAK, STONE, BRONZE],
    `
    .......hh.......
    .....^^^^^^.....
    ...^^^^^^^^^^...
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    hhhhhhhhhhhhhhhh
    .%%i%%????%%i%%.
    .%%i%@0000@%i%%.
    .%%i%@0000@%i%%.
    .%%i%@0000@%i%%.
    .%%i%@0000@%i%%.
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
  // A domed clay kiln on a stone footing, fire in its mouth.
  kiln: tall(
    [CLAY, FIRE, STONE],
    `
    .......^^.......
    ......^%%^......
    .....^%%%%^.....
    ....^%%%%%%^....
    ...^%%%%%%%%^...
    ..^%%%%%%%%%%^..
    ..%%%%%%%%%%%%..
    .%%%%%%&&%%%%%%.
    .%%%%%&&&&%%%%%.
    .%%%%%&&&&%%%%%.
    ????????????????
    @@@@@@@@@@@@@@@@
    .@@@@@@@@@@@@@@.
    `,
  ),
};

export const BRONZE_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // The bronze furnace: a low clay dome, a fire in its mouth, leather bellows blowing into its side.
  "furnace": tall(
    [CLAY, FIRE, HIDE],
    `
    ......^^^^......
    ....^^^^^^^^....
    ...^^%%%%%%^^...
    ..^%%%%%%%%%%^..
    ..%%%%%%%%%%%%..
    ..%%%%%&&%%%%%%.
    ??.%%%&&&&%%%%%.
    @@?0%%&&&&%%%%%.
    @@@0%%&&&&%%%%%%
    @@?.%%%%%%%%%%%%
    ??..%%%%%%%%%%%.
    `,
  ),
  // A domed clay kiln on a stone footing, fire in its mouth.
  kiln: tall(
    [CLAY, FIRE, STONE],
    `
    .......^^.......
    ......^%%^......
    .....^%%%%^.....
    ....^%%%%%%^....
    ...^%%%%%%%%^...
    ..^%%%%%%%%%%^..
    ..%%%%%%%%%%%%..
    .%%%%%%&&%%%%%%.
    .%%%%%&&&&%%%%%.
    .%%%%%&&&&%%%%%.
    ????????????????
    @@@@@@@@@@@@@@@@
    .@@@@@@@@@@@@@@.
    `,
  ),
};
