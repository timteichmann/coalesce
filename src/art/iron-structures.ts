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
  // A bloomery: a tall narrow clay shaft, fire glowing in its top and at the tap hole by its foot.
  "bloomery": tall(
    [CLAY, FIRE, STONE],
    `
    .....&&&&&&.....
    ....^&&&&&&^....
    ....%%%%%%%%....
    ....%%%%%%%%....
    ....%%0%%%%%....
    ....%%%%%%%%....
    ....%%%%%%0%....
    ....%%%%%%%%....
    ....%%%%%%%%....
    ...%%%%%%%%%%...
    ...%%%%%%%%%%...
    ...%%%%%%%%%%...
    ...%%%%&&%%%%...
    ..????????????..
    ..@@@@@@@@@@@@..
    ..@@@@@@@@@@@@&&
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
  // A smithy: an anvil on a tree stump, a quench tub beside it.
  "smithy": tall(
    [STEEL, PINE, WOOD],
    `
    ................
    ..^^^^^^^^^.....
    ^^^^^^^^^^^^....
    ..%%%%%%%%%%....
    ....%%%%%%......
    ...%%%%%%%%.....
    ..!!!!!!!!!!....
    ..&&&&&&&&&&....
    ..&&&&&&&&&&.???
    ..&&&&&&&&&&?QQ?
    ..&&&&&&&&&&@@@@
    ..&&&&&&&&&&@@@@
    ...&&&&&&&&.@@@@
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
  // showing the way; ten pixels across the middle of its tile, so what it carries runs
  // down its middle every way. Drawn facing right, mirrored for left; up and down
  // have their own art (see BELT_DOWN_ART). Hand-placed colours, so tiles join
  // without outlines between them.
  belt: art(
    [],
    `
    ................
    ................
    ................
    hhhhhhhhhhhhhhhh
    llllllllllllllll
    1111111111111111
    kkkakkmkkkkakkkk
    jjjajjjmjjjajjjj
    jjjajjjmjjjajjjj
    iiiaiimiiiiaiiii
    1111111111111111
    iiiiiiiiiiiiiiii
    hhhhhhhhhhhhhhhh
    ................
    ................
    ................
    `,
  ),
};

/**
 * Belts drawn facing down, by the key of their art facing right: seen from
 * above at an angle, a belt running up or down shows no side face along
 * it as one running across does, only both rails' tops, the left one in
 * the light; flipped for up.
 */
export const BELT_DOWN_ART: Readonly<Record<string, ItemArt>> = {
  // The belt's leather band and rollers between its rails, a chevron showing the way.
  belt: art(
    [],
    `
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ...hl1aaaa1kh...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ...hl1mjjm1kh...
    ...hl1kmmj1kh...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ...hl1aaaa1kh...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    `,
  ),
};
