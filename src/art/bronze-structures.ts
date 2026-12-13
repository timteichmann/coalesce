// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines and the storehouse of the Bronze Age, drawn like the
// items: oak timber, clay furnaces glowing at the mouth, bronze fittings.

import { tall } from "./mask.ts";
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
import type { ItemArt } from "./mask.ts";

export const BRONZE_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A clay shaft furnace glowing at its mouth, a copper bead cooling beside it.
  smelter: tall(
    [CLAY, FIRE, COPPER],
    `
    .....^^^^^......
    .....^000^......
    .....%%%%%......
    .....%%%%%......
    .....%%%%%......
    .....%%%%%......
    ....^^%%%%%.....
    ....%%%%%%%.....
    ...^^%%%%%%%....
    ...%%%%%%%%%....
    ..^^%%%%%%%%%...
    ..%%%%&&&%%%%...
    ..%%%&&&&&%%%...
    .%%%%&&&&&%%%%..
    .%%%%&&&&&%%%%..
    %%%%%%%%%%%%%%.?
    %%%%%%%%%%%%%%?@
    .%%%%%%%%%%%%%.@
    `,
  ),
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
  // A hill with a timbered mine mouth and a copper vein.
  coppermine: tall(
    [STONE, OAK, COPPER],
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
  // A miner's pick leaning on a heap of copper ore.
  copperminer: tall(
    [STONE, COPPER, WOOD],
    `
    ..........!!....
    .........&&&....
    ........&&.?....
    .......??.......
    ......^^?^......
    ....^^^^^^^^....
    ...^^!^^^^!^^...
    ..^^%%%%&%%%%%..
    .%%&%%%%%%%%&%%.
    %%%%%%%&%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A felled oak log on trestles with an axe in it.
  forester: tall(
    [OAK, BRONZE, WOOD],
    `
    .....!!.........
    ....&&&?........
    .....&..@.......
    .........@......
    .0mm0^^^^^^^^^^.
    0mllm^^^^^^^^^^^
    0lkkl%%%%%%%%%%%
    0mllm%%%%%%%%%%%
    .0mm0%%%%%%%%%%.
    .??..........??.
    .@@..........@@.
    @..@........@..@
    `,
  ),
  // A wooden sluice with water running over dark tin gravel.
  tinwasher: tall(
    [OAK, WATER, TIN_ORE],
    `
    ^...............
    ^^..............
    %!!!............
    %%!!!!..........
    .%%%!!!!........
    ..%%%%!!!!......
    ...%%%%%!!!!....
    ....%%%%%%??!!..
    .....%%%%%%????.
    ......%....%@@@@
    ...........^^^^^
    ...........%%%%%
    `,
  ),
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
