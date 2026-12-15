// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines, belts and the warehouse of the Iron Age, drawn like
// the items: pine timber on stone footings, dark steel, clay shafts
// glowing at the mouth, tan leather belts.

import { art, tall } from "./mask.ts";
import {
  AMBER,
  BARK,
  BRONZE,
  CLAY,
  FIRE,
  HIDE,
  LEAF,
  LIMESTONE,
  OAK,
  PINE,
  RUST,
  STEEL,
  STONE,
  WOOD,
} from "./materials.ts";
import type { ItemArt } from "./mask.ts";

export const IRON_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // Two pines, a drop of amber resin at the foot of one.
  pinewood: tall(
    [LEAF, BARK, AMBER],
    `
    ...^.......^....
    ...^.......^....
    ...^.......^....
    ..^^%.....^^%...
    ..^%%.....^%%...
    .^^%%%...^^%%%..
    ..^%%%...^^%%...
    .^^%%%%.^^%%%%..
    ^^%%%%%%^%%%%%%.
    .^^%%%%..^^%%%%.
    ^^%%%%%%^^%%%%%%
    %%%%%%%%%%%%%%%%
    ..&&&.....&&&...
    ..&&&.?@..&&&...
    ..&&&.@@..&&&...
    .&&&&&@@.&&&&&..
    `,
  ),
  // A brown and white cow behind a fence.
  cattle: tall(
    [HIDE, WOOD],
    `
    ^^..............
    %%^^^^^^^^^^^^..
    %0%%%%66%%%%%%%.
    %%%%%%666%%%%%%.
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    ..%%.%%...%%.%%.
    ..%%.%%...%%.%%.
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&..........&&.
    `,
  ),
  // A pit dug into red earth, rust ore in it, a pick stuck in its edge.
  orepit: tall(
    [CLAY, RUST, STEEL],
    `
    ....??@.........
    .....@@.........
    .....@..........
    ..^^^@^^^^^^....
    .^^^^^^^^^^^^^..
    ^^^^00000000^^^.
    ^^^0!!0!!00!0^^^
    ^^^00!000!!0^^^^
    %%%%00000000%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // Three tall pines.
  pineforest: tall(
    [LEAF, BARK],
    `
    .......^........
    .......^........
    ......^^%.......
    .......^........
    ......^^%.......
    ......^%%.......
    ..^..^^%%%..^...
    .^^%..^%%..^^%..
    .^%%.^^%%%.^%%..
    ^^%%%.^%%%^^%%%.
    .^%%.^^%%%%^%%..
    ^^%%%^%%%%%^%%%.
    %%%%%%%%%%%%%%%.
    %%%%%%%%%%%%%%%%
    ..&&...&&...&&..
    ..&&...&&...&&..
    ..&&...&&...&&..
    .&&&&.&&&&.&&&&.
    `,
  ),
  // Two cows, one behind the other.
  herd: tall(
    [HIDE, WOOD],
    `
    ......^^........
    ......%%^^^^^^^.
    ......%0%%66%%%%
    ..^^..%%%%666%%%
    ^^%%^^^^^^^^^%%.
    %0%%66%%%%%%%%..
    %%%%%666%%%%%%..
    .%%%%%%%%%%%%%..
    ..%%.%%..%%.%%..
    ..%%.%%..%%.%%..
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    `,
  ),
  // A hill with a timbered mine mouth and rust-red ore.
  ironmine: tall(
    [STONE, BARK, RUST],
    `
    ......^^^^......
    ....^^^^^^^^....
    ...^^^??^^^^^...
    ..^^%%%%%??%%^..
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
};

/** The warehouse: a long pine hall on a limestone footing, an iron-bound door. */
export const IRON_CONTAINER_ART: Readonly<Record<string, ItemArt>> = {
  // A long pine hall on a limestone footing, an iron-bound door.
  warehouse: tall(
    [PINE, LIMESTONE, STEEL],
    `
    ......^^^^......
    ....^^^^^^^^....
    ..^^^^^^^^^^^^..
    ^^^^^^^^^^^^^^^^
    .%%%%%%%%%%%%%%.
    .%%%%@@@@@@%%%%.
    .%%%%@0000@%%%%.
    .%%%%@0000@%%%%.
    .%%%%@0000@%%%%.
    .%%%%@0000@%%%%.
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    `,
  ),
};

export const IRON_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // A tall clay shaft furnace on a stone base, glowing at its foot, slag run off.
  bloomery: tall(
    [CLAY, FIRE, STONE],
    `
    .....^^^^^^.....
    .....^0000^.....
    .....%%%%%%.....
    .....%%%%%%.....
    ....^%%%%%%^....
    ....%%%%%%%%....
    ...^%%%%%%%%^...
    ...%%%%%%%%%%...
    ..^%%%%%%%%%%^..
    ..%%%%%&&%%%%%..
    ..%%%%&&&&%%%%..
    .%%%%%&&&&%%%%%.
    .??????????????.
    .@@@@@@@@@@@@@@.
    .@@@@@@@@@@@@@@&
    ............&&&.
    `,
  ),
  // A stone hearth glowing under its hood, an anvil before it.
  forge: tall(
    [STONE, FIRE, STEEL],
    `
    ....^^^^^^^^....
    ...^^^^^^^^^^...
    ...%%%%%%%%%%...
    ..%%%%%%%%%%%%..
    ..%%&&&&&&&&%%..
    ..%&&&&&&&&&&%..
    ..%%%%%%%%%%%%..
    ..%%%%%%%%%%%%..
    ......?????????.
    .....@@@@@@@@@@.
    ........@@@@....
    ........@@@@....
    .......@@@@@@...
    `,
  ),
  // A pine lean-to, a bronze blade hung up, an anvil stone.
  smithy: tall(
    [PINE, STONE, BRONZE],
    `
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    .%%.........?%%.
    .%%........@@%%.
    .%%.......@@.%%.
    .%%......@@..%%.
    .%%....%%....%%.
    .%%...%%.....%%.
    .%%..!!!!!!..%%.
    .%%..&&&&&&..%%.
    .%%..&&&&&&..%%.
    `,
  ),
  // A spoked wheel with a bronze tyre over an oak trestle.
  wheelwright: tall(
    [WOOD, OAK, BRONZE],
    `
    ....@@@@@@......
    ...@%%%%%%@.....
    ..@%%.%%.%%@....
    .@%.%.%%.%.%@...
    .@%..%%%%..%@...
    .@%%%%%%%%%%@...
    .@%..%%%%..%@...
    .@%.%.%%.%.%@...
    ..@%%.%%.%%@....
    ...@%%%%%%@.....
    ....@@@@@@......
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&............&&
    &&............&&
    `,
  ),
  // A stone block on a bench, a mallet and a bronze chisel.
  mason: tall(
    [STONE, WOOD, BRONZE],
    `
    ..........!!....
    .........&&&....
    ........&&......
    .......?........
    ....^^^^^^^^....
    ...^^^^^^^^^^...
    ...%%%%%%%%%%...
    ...%%%%%%%%%%...
    ..!!!!!!!!!!!!..
    ..&&&&&&&&&&&&..
    ..&&........&&..
    ..&&........&&..
    ..&&........&&..
    `,
  ),
  // A leather band over wooden rollers between two rails, flat on the ground, a chevron
  // showing the way; drawn facing right, turned for the other headings (hand-placed colours,
  // so tiles join without outlines between them).
  belt: art(
    [],
    `
    ................
    ................
    ................
    hhhhhhhhhhhhhhhh
    llllllllllllllll
    jjjjjjjjjjjjjjjj
    1111111111111111
    kkkakkkkkkkakkkk
    jjjajjmjjjjajjjj
    jjjajjjmjjjajjjj
    jjjajjjmjjjajjjj
    iiiaiimiiiiaiiii
    1111111111111111
    kkkkkkkkkkkkkkkk
    iiiiiiiiiiiiiiii
    hhhhhhhhhhhhhhhh
    `,
  ),
  // A stone arch, timber centring still under it, a crane with a steel hook.
  bridgeworks: tall(
    [LIMESTONE, PINE, STEEL],
    `
    .......@@@@@@@@.
    .......@......@.
    .......@......@.
    .......@.....@@@
    .......@........
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    %%%%%......%%%%%
    %%%%........%%%%
    %%%..&....&..%%%
    %%%..&&..&&..%%%
    %%%..&.&&.&..%%%
    %%%..&&..&&..%%%
    %%%..&&&&&&..%%%
    `,
  ),
};
