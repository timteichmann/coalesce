// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners and machines of the Medieval Age, drawn like the items: cream
// sheep behind wattle fences, dark peat cut from wet ground, a white lime
// kiln, and timber workshops with brass, steel and riveted iron.

import { tall } from "./mask.ts";
import { BRONZE, FIRE, FLEECE, LEAF, LIME, OAK, PEAT, PLATE, STEEL, STONE, WATER, WOOD } from "./materials.ts";
import type { ItemArt } from "./mask.ts";

export const MEDIEVAL_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // Two sheep in a pen behind a wattle fence.
  sheepfold: tall(
    [FLEECE, WOOD, LEAF],
    `
    ...^^^^....^^^..
    ..^^^^^^..^^^^^.
    .0^^^^^^^0^^^^^^
    .0%%%%%%%0%%%%%%
    ..%%%%%%%.%%%%%.
    ..1.1..1...1.1..
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &.&.&.&.&.&.&.&.
    &&&&&&&&&&&&&&&&
    ????????????????
    @@@@@@@@@@@@@@@@
    .@@@@@@@@@@@@@@.
    `,
  ),
  // Dark wet ground, cut peat stacked to dry beside a pool.
  peatbog: tall(
    [PEAT, WATER, LEAF],
    `
    .....^^^^.......
    ....^%%%%^......
    ...^^^^^^^^.....
    ...%%%%%%%%.....
    ..^^^^^^^^^^....
    ..%%%%%%%%%%....
    ??????????????..
    @@@@@@@@@@@@@@@.
    @@!!!!!!@@@@@@@@
    @&&&&&&&&@@@@@@@
    @@&&&&&&@@@@@@@@
    .@@@@@@@@@@@@@@.
    `,
  ),
  // A stone lime kiln with fire at its mouth, burnt lime heaped beside it.
  limepit: tall(
    [LIME, STONE, FIRE],
    `
    ....!!!!!!......
    ....&&&&&&......
    ...&&&&&&&&.....
    ...&&&&&&&&.....
    ..&&&@@@@&&&....
    ..&&&@@@@&&&.^^.
    ..&&&&&&&&&&^^^^
    .&&&&&&&&&&^^^^^
    .&&&&&&&&&&%%%%%
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
  // A flock on a meadow, a shepherd's crook planted among them.
  flock: tall(
    [FLEECE, WOOD, LEAF],
    `
    ..^^^^...^^^^...
    .^^^^^^.^^^^^^..
    0^^^^^^0^^^^^^^.
    0%%%%%%0%%%%%%%.
    .%%%%%%.%%%%%%..
    .1.1..1.1..1.1..
    .....^^^^....!!.
    ....^^^^^^...&..
    ...0^^^^^^^..&..
    ...0%%%%%%%..&..
    ....%%%%%%...&..
    ....1.1..1...&..
    ????????????????
    @@@@@@@@@@@@@@@@
    .@@@@@@@@@@@@@@.
    `,
  ),
  // A deep bog: tall stacks of cut peat between dark pools.
  deepbog: tall(
    [PEAT, WATER, LEAF],
    `
    ..^^^^.....^^^^.
    ..%%%%.....%%%%.
    .^^^^^^...^^^^^^
    .%%%%%%...%%%%%%
    ^^^^^^^^.^^^^^^^
    %%%%%%%%.%%%%%%%
    %%%%%%%%.%%%%%%%
    ????????????????
    @!!!!!@@@@!!!!!@
    &&&&&&&@@&&&&&&@
    @&&&&&@@@@&&&&&@
    @@@@@@@@@@@@@@@@
    .@@@@@@@@@@@@@@.
    `,
  ),
  // A white lime cliff cut in steps, its kiln smoking below.
  limequarry: tall(
    [LIME, STONE, FIRE],
    `
    ......^^^^^^....
    ....^^^^^^^^^^..
    ..^^%%%%%%%%%^^.
    .^%%%4%%%%%%%%%^
    ^%%%%%4%%%%%%%%%
    %%%%%%%^^^^^^^^%
    %%4%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    !!!!!!%%%%%%%%%%
    &&&&&&%%%%4%%%%%
    &&@@&&%%%%%%%%%%
    &&@@&&^^^^^^^^^^
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
};

export const MEDIEVAL_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // Two hearths side by side under one broad hood, two anvils before them.
  doubleforge: tall(
    [STONE, FIRE, STEEL],
    `
    ...^^^^^^^^^^...
    ..^^^^^^^^^^^^..
    .%%%%%%%%%%%%%%.
    ^%%%%%%%%%%%%%%^
    %%%%%%%%%%%%%%%%
    %%&&&&%%%%&&&&%%
    %&&&&&&%%&&&&&&%
    %&&!!&&%%&&!!&&%
    %%%%%%%%%%%%%%%%
    ^^^^^^^^^^^^^^^^
    %??????%%??????%
    %.@@@@.%%.@@@@.%
    %..@@..%%..@@..%
    %.@@@@.%%.@@@@.%
    `,
  ),
  // A water wheel turning the shaft of a heavy hammer, raised over a glowing bar on its anvil.
  "triphammer": tall(
    [WOOD, STEEL, WATER],
    `
    ...%%%%.........
    .%%.%%.%%.!!!!!.
    .%..%%..%.&&&&&.
    %...%%...%&&&&&.
    %%%%jj%%%%&&&&&.
    %%%%jj%%%%&&&&&.
    %...%%...%......
    .%..%%..%..srr..
    .%%.%%.%%.!!!!!!
    ...%%%%....&&&&.
    ????????...&&&..
    @@@@@@@@@.&&&&&.
    .@@@@@@@..&&&&&.
    `,
  ),
  // A domed glass furnace glowing at its mouth, a blowpipe with a bulb before it.
  glassworks: tall(
    [STONE, FIRE, WATER],
    `
    .....^^^^^^.....
    ...^^^^^^^^^^...
    ..^%%%%%%%%%%^..
    .^%%%%%%%%%%%%^.
    .%%%%&&&&&%%%%%.
    %%%%&&!!!&&%%%%%
    %%%%&&!!!&&%%%%%
    %%%%%&&&&&%%%%%%
    %%%%%%%%%%%%%%%%
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    ......1111111??.
    ............@@@@
    .............@@.
    `,
  ),
  // A mechanic's shop: a bench with a big gear set up on it and a vise at its end.
  "mechanic": tall(
    [OAK, BRONZE, WOOD],
    `
    .....!!!........
    ...!!!!!!!......
    ...!!!!!!!......
    ..!!!&&&!!!.....
    ..!!!&0&!!!..@@.
    ..!!!&&&!!!.@@@.
    ...!!!!!!!..@.@.
    ...!!!!!!!..@@@.
    .....!!!.....@..
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    .%%..........%%.
    .%%..........%%.
    .%%..........%%.
    `,
  ),
  // A riveted iron boiler lying on a brick firebox, its chimney at the back.
  boiler: tall(
    [PLATE, STONE, FIRE],
    `
    .............!!.
    .............&&.
    .............&&.
    ..^^^^^^^^^^^&&.
    .^^^^^^^^^^^^^&.
    ^^^^^^^^^^^^^^^^
    %%0%%%%%%%%%0%%%
    %%%%%%%%%%%%%%%%
    %%0%%%%%%%%%0%%%
    .%%%%%%%%%%%%%%.
    !!!!!!!!!!!!!!!!
    &&&&@@@@@@@&&&&&
    &&&@@@@@@@@@&&&&
    &&&&&&&&&&&&&&&&
    `,
  ),
};
