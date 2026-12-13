// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines and the storehouse of the Bronze Age, drawn like the
// items: oak timber, clay furnaces glowing at the mouth, bronze fittings.

import { tall } from "./mask.ts";
import {
  BRONZE,
  CLAY,
  FIRE,
  LEAF,
  MALACHITE,
  OAK,
  STONE,
  TIN,
  TIN_ORE,
  WATER,
  WOOD,
} from "./materials.ts";
import type { ItemArt } from "./mask.ts";

export const BRONZE_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A stream over dark tin pebbles.
  tinstream: tall(
    [WATER, TIN_ORE],
    `
    !!...........!!.
    &&..........&&&.
    ^^^^^^^^^^^^^^^^
    ^^!!^^^^^^!^^^^^
    ^^^^^^!!^^^^^!!^
    ^!^^^^^^^^!^^^^^
    ^^^^!^^^^^^^^!^^
    !!^^^^^^!!^^^^^!
    %%%%%%%%%%%%%%%%
    .&&&&&&&&&&&&&&.
    `,
  ),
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
  // A hill with a timbered mine mouth and a green malachite vein, like the Green hill's.
  coppermine: tall(
    [STONE, OAK, MALACHITE],
    `
    ......^^^^......
    ....^^^^^^^^....
    ...^^^??^^^^^...
    ..^^%%%%??%%%^..
    .^%%!!!!!!!%%%^.
    .%%%&&&&&&&%?%%.
    %%%%&00000&%%@%%
    %%@%&00000&%%%%%
    %%%%&00000&%%%%%
    %%%%&00000&%%%%%
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    `,
  ),
  // A hill with a timbered mine mouth and pale tin in the rock.
  tinmine: tall(
    [STONE, OAK, TIN],
    `
    ......^^^^......
    ....^^^^^^^^....
    ...^^??^^^^^^...
    ..^^%%%%%%??%^..
    .^%%!!!!!!!%%%^.
    .%%%&&&&&&&%%%%.
    %%@@&00000&%%@%%
    %%%%&00000&%%%%%
    %%%%&00000&%%%%%
    %%%%&00000&%%%%%
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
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
};

export const BRONZE_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // A squat clay furnace glowing at its mouth, bellows at its side.
  furnace: tall(
    [CLAY, FIRE, WOOD],
    `
    ......^^^^......
    ....^^^^^^^^....
    ...^^%%%%%%^^...
    ..^%%%%%%%%%%^..
    ..%%%%%&&%%%%%..
    .%%%%%&&&&%%%%%.
    .%%%%%&&&&%%%%%.
    ??%%%%&&&&%%%%%.
    @@?%%%%%%%%%%%%.
    @@@?%%%%%%%%%%%%
    .@@.%%%%%%%%%%%.
    `,
  ),
};
