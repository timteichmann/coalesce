// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners and machines of Fire & Clay, in 3/4 view like the items, top
// faces lit. Spawners show the place they draw from; machines show the
// device and some of its work. Each is a tile (16 pixels) wide and up to
// OVERHANG taller, standing on the tile's bottom edge.

import { BRONZE_CONTAINER_ART, BRONZE_MACHINE_ART } from "./bronze-structures.ts";
import { CLASSICAL_CONTAINER_ART, CLASSICAL_MACHINE_ART } from "./classical-structures.ts";
import { MEDIEVAL_MACHINE_ART } from "./medieval-structures.ts";
import { STEAM_MACHINE_ART } from "./steam-structures.ts";
import { ELECTRIC_MACHINE_ART } from "./electric-structures.ts";
import { DIGITAL_MACHINE_ART } from "./digital-structures.ts";
import { INDUSTRIAL_MACHINE_ART } from "./industrial-structures.ts";
import { IRON_CONTAINER_ART, IRON_MACHINE_ART } from "./iron-structures.ts";
import { glowing, tall } from "./mask.ts";
import { CLAY, FIBRE, GRAIN, HIDE, MALACHITE, POTTERY, STONE, STRAW, TIN_ORE, WATER, WOOD } from "./materials.ts";
import type { ItemArt } from "./mask.ts";

export const FIRE_CLAY_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  hearth: tall(
    [STONE],
    `
    .......B........
    .......B........
    ......BAB.......
    .....zBABz......
    ......BAB.......
    ......BAB.......
    .....zABAz......
    ....zAABAAz.....
    ....szABAzs.....
    ...rszAAAzsr....
    ..^^rszAzsr^^...
    .^%%%rsssr%%%^..
    ^^%%%jjjjjj%%^^.
    %%^^^^^^^^^^^^%%
    %%%%%%%%%%%%%%%%
    %%%%0%%%%%%0%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  riverbank: tall(
    [CLAY, WATER],
    `
    .jk..........jk.
    .jk.........FjkG
    ..G.....G....FG.
    .FG....GH.....G.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    !!!!!!%%%%%%%%%%
    !!!!!!!!!!!%%%%%
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
  wildgrass: tall(
    [FIBRE],
    `
    ..A.....A....A..
    ..zA...zA...zA..
    ..yz..Gyz..Gyz..
    .G.y.GH.y.GH.y..
    .GH.G.H.G.H.G.H.
    .GH.GGH.GGH.GGH.
    ..^^^^^^^^^^^^..
    .^^%%%%%%%%%%^^.
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  claypit: tall(
    [CLAY, WOOD],
    `
    ............&...
    ...........&&...
    ..........&&....
    .........&&.....
    ...^^^^^^&^^^...
    .^^^^^^^^^^^^^^.
    ^^^aaaaaaaaaa^^^
    ^^aacccccccaaa^^
    ^^^aaccccccaa^^^
    %%%^^^^^^^^^^%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  well: tall(
    [STONE, WOOD, WATER],
    `
    .!!!!!!!!!!!!!!.
    .&&&&&&&&&&&&&&.
    .&&....ii....&&.
    .&&....ii....&&.
    .&&....ii....&&.
    .&&....ii....&&.
    .&&....ii....&&.
    .&&...!!!!...&&.
    .&&...&&&&...&&.
    .&&..........&&.
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    ^^^??????????^^^
    ^^??????????^^^^
    %%%^^^^^^^^^^%%%
    %%%%%%%%%%%%%%%%
    %%%%0%%%%%%0%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  field: tall(
    [CLAY, GRAIN],
    `
    .A..A..A..A..A..
    .zA.zA.zA.zA.zA.
    .yz.yz.yz.yz.yz.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    .A..A..A..A..A..
    .zA.zA.zA.zA.zA.
    .yz.yz.yz.yz.yz.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    .A..A..A..A..A..
    .zA.zA.zA.zA.zA.
    .yz.yz.yz.yz.yz.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    `,
  ),
  // A scree hill with green malachite showing through.
  greenhill: tall(
    [STONE, MALACHITE],
    `
    .......^^.......
    .....^^^^^^.....
    ....^^!!^^^^....
    ...^^^^^!!^^^...
    ..^^!!^^^^^^^^..
    ..%%%%%%&&&%%%..
    .%%%&&%%%%%%&&%.
    .%%%%%%%%&&%%%%.
    %%&&%%%%%%%%%%%%
    %%%%%%&&%%%%&&%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A river over dark tin pebbles.
  tinriver: tall(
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
};

/** Containers: a big terracotta storage jar with a wooden lid and a rope band. */
export const CONTAINER_ART: Readonly<Record<string, ItemArt>> = {
  ...BRONZE_CONTAINER_ART,
  ...IRON_CONTAINER_ART,
  ...CLASSICAL_CONTAINER_ART,
  jar: tall(
    [POTTERY, WOOD, STRAW],
    `
    ......!!!!......
    ....!!!!!!!!....
    ....&&&&&&&&....
    .....%%%%%%.....
    ....%%%%%%%%....
    ..%%%%%%%%%%%%..
    .%%%%%%%%%%%%%%.
    %%%%%%%%%%%%%%%%
    %@@@@@@@@@@@@@@%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    ...%%%%%%%%%%...
    .....%%%%%%.....
    `,
  ),
};

export const MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  ...BRONZE_MACHINE_ART,
  ...IRON_MACHINE_ART,
  ...CLASSICAL_MACHINE_ART,
  ...MEDIEVAL_MACHINE_ART,
  ...STEAM_MACHINE_ART,
  ...ELECTRIC_MACHINE_ART,
  ...INDUSTRIAL_MACHINE_ART,
  ...DIGITAL_MACHINE_ART,
  // A camp: a hide tent beside a fire ringed with stones.
  "camp": glowing(
    tall(
      [HIDE, WOOD, STONE],
      `
      ....&...&.......
      .....&.&........
      ......^.........
      .....^^%........
      ....^^%%%.......
      ...^^%0%%%......
      ..^^%%0%%%%..B..
      .^^%%000%%%%BAB.
      ^^%%%000%%%zABAz
      ^%%%00000%%szAzs
      %%%%00000%%r??r.
      ..........?@@@?.
      ..........@@@@@.
      `,
    ),
    "rszAB",
  ),
  workbench: tall(
    [WOOD, STONE],
    `
    ...^^.......!!..
    ...%%......!&&..
    ..^%%^.....&&...
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    iiiiiiiiiiiiiiii
    .%%..........%%.
    .%%..........%%.
    .%%..........%%.
    .%%..........%%.
    `,
  ),
};
