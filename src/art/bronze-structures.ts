// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines and the storehouse of the Bronze Age, drawn like the
// items: oak timber, clay furnaces glowing at the mouth, bronze fittings.

import { art } from "./bronze.ts";
import {
  BRONZE,
  CLAY,
  COPPER,
  FIRE,
  LEAF,
  OAK,
  STONE,
  TIN,
  TIN_ORE,
  WATER,
  WOOD,
} from "./materials.ts";
import type { ItemArt } from "./stone-age.ts";

export const BRONZE_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A clay shaft furnace glowing at its mouth, a copper bead cooling beside it.
  smelter: art(
    [CLAY, FIRE, COPPER],
    `
    .....%%%%%......
    .....%%%%%......
    ....%%%%%%%.....
    ....%%%%%%%.....
    ...%%%%%%%%%....
    ...%%%%%%%%%....
    ..%%%%&&&%%%%...
    ..%%%&&&&&%%%...
    .%%%%&&&&&%%%%..
    .%%%%%%%%%%%%%.@
    %%%%%%%%%%%%%%@@
    `,
  ),
  // A stream over dark tin pebbles.
  tinstream: art(
    [WATER, TIN_ORE],
    `
    &&...........&&.
    %%%%%%%%%%%%%%%%
    %%&&%%%%%%&%%%%%
    %%%%%%&&%%%%%&&%
    %&%%%%%%%%&%%%%%
    %%%%&%%%%%%%%&%%
    &&%%%%%%&&%%%%%&
    .&&&&&&&&&&&&&&.
    `,
  ),
  // Two young oaks.
  oakwood: art(
    [LEAF, OAK],
    `
    ..%%%%..........
    .%%%%%%...%%%%..
    %%%%%%%%.%%%%%%.
    %%%%%%%%%%%%%%%%
    .%%%%%%.%%%%%%%%
    ...&&....%%%%%%.
    ...&&......&&...
    ...&&......&&...
    ..&&&&....&&&&..
    `,
  ),
  // A hill with a timbered mine mouth and a copper vein.
  coppermine: art(
    [STONE, OAK, COPPER],
    `
    ......%%%%......
    ....%%%%%%%%....
    ...%%%@@%%%%%...
    ..%%%%%%@@%%%%..
    .%%%&&&&&&&%%%%.
    .%%%&00000&%@%%.
    %%%%&00000&%%@%%
    %%@%&00000&%%%%%
    %%%%&00000&%%%%%
    `,
  ),
  // A hill with a timbered mine mouth and pale tin in the rock.
  tinmine: art(
    [STONE, OAK, TIN],
    `
    ......%%%%......
    ....%%%%%%%%....
    ...%%@@%%%%%%...
    ..%%%%%%%%@@%%..
    .%%%&&&&&&&%%%%.
    .%%%&00000&%%%%.
    %%@@&00000&%%@%%
    %%%%&00000&%%%%%
    %%%%&00000&%%%%%
    `,
  ),
  // Three tall oaks.
  oakgrove: art(
    [LEAF, OAK],
    `
    .%%%%.....%%%%..
    %%%%%%...%%%%%%.
    %%%%%%%.%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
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
  storehouse: art(
    [OAK, STONE, BRONZE],
    `
    .......hh.......
    .....%%%%%%.....
    ...%%%%%%%%%%...
    .%%%%%%%%%%%%%%.
    %%%%%%%%%%%%%%%%
    hhhhhhhhhhhhhhhh
    .%%i%%@@@@%%i%%.
    .%%i%@0000@%i%%.
    .%%i%@0000@%i%%.
    .%%i%@0000@%i%%.
    .%%i%@0000@%i%%.
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
};

export const BRONZE_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // A miner's pick leaning on a heap of copper ore.
  copperminer: art(
    [STONE, COPPER, WOOD],
    `
    ..........&&....
    .........&&&....
    ........&&.@....
    .......@@.......
    ......%%@%......
    ....%%%%%%%%....
    ...%%@%%%%@%%...
    ..%%%%%%@%%%%%..
    .%%@%%%%%%%%@%%.
    %%%%%%%@%%%%%%%%
    `,
  ),
  // A felled oak log on trestles with an axe in it.
  forester: art(
    [OAK, BRONZE, WOOD],
    `
    .....&&.........
    ....&&&@........
    .....&..@.......
    .........@......
    .%%%%%%%%%%%%%%.
    %%%%%%%%%%%%%%%%
    %ii%%%%%%%%%%ii%
    .%%%%%%%%%%%%%%.
    .@@..........@@.
    @..@........@..@
    `,
  ),
  // A wooden sluice with water running over dark tin gravel.
  tinwasher: art(
    [OAK, WATER, TIN_ORE],
    `
    %...............
    %%..............
    %&&&............
    %%&&&&..........
    .%%%&&&&........
    ..%%%%&&&&......
    ...%%%%%&&&&....
    ....%%%%%%@@&&..
    .....%%%%%%@@@@.
    ......%....%@@@@
    `,
  ),
  // A squat clay furnace glowing at its mouth, bellows at its side.
  furnace: art(
    [CLAY, FIRE, WOOD],
    `
    ......%%%%......
    ....%%%%%%%%....
    ...%%%%%%%%%%...
    ..%%%%%%%%%%%%..
    ..%%%%%&&%%%%%..
    .%%%%%&&&&%%%%%.
    .%%%%%&&&&%%%%%.
    @@%%%%&&&&%%%%%.
    @@@%%%%%%%%%%%%.
    @@@@%%%%%%%%%%%%
    .@@.............
    `,
  ),
};
