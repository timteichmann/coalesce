// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners and machines of Fire & Clay. Spawners show the place they draw
// from; machines show the device and some of its work. Machines are as big
// as their footprint: 16 × 16 for one tile, 32 × 32 for 2 × 2.

import { BRONZE_CONTAINER_ART, BRONZE_MACHINE_ART } from "./bronze-structures.ts";
import { IRON_CONTAINER_ART, IRON_MACHINE_ART } from "./iron-structures.ts";
import { art } from "./fire-clay.ts";
import { CLAY, FIBRE, GRAIN, HIDE, MALACHITE, POTTERY, STONE, STRAW, WATER, WOOD } from "./materials.ts";
import type { ItemArt } from "./stone-age.ts";

export const FIRE_CLAY_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  hearth: art(
    [STONE],
    `
    .......B........
    ......BAB.......
    .....zABAz......
    ....szAAAzs.....
    ...rszABAzsr....
    ..%%rsszssr%%...
    .%%%%jjjjj%%%%..
    %%%%%%%%%%%%%%%.
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  riverbank: art(
    [CLAY, WATER],
    `
    .jk..........jk.
    .jk.........FjkG
    ..G..........FG.
    .FG...........G.
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    &&&&&&%%%%%%%%%%
    &&&&&&&&&&&%%%%%
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
  wildgrass: art(
    [FIBRE],
    `
    ..A.....A....A..
    ..zA...zA...zA..
    ..yz..Gyz..Gyz..
    .G.y.GH.y.GH.y..
    .GH.G.H.G.H.G.H.
    ..H.G.H.G.H.G.H.
    .%%%%%%%%%%%%%%.
    %%%%%%%%%%%%%%%%
    `,
  ),
  claypit: art(
    [CLAY, WOOD],
    `
    ............&...
    ...........&&...
    ..........&&....
    .........&&.....
    ...%%%%%%&%%%...
    .%%%%%%%%%%%%%%.
    %%%cccccccccc%%%
    %%cccccccccccc%%
    %%%cccccccccc%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  well: art(
    [STONE, WOOD, WATER],
    `
    .&&&&&&&&&&&&&&.
    .&............&.
    .&.....ii.....&.
    .&.....ii.....&.
    .&.....&&.....&.
    .%%%%%%%%%%%%%%.
    %%%@@@@@@@@@@%%%
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  field: art(
    [CLAY, GRAIN],
    `
    .&..&..&..&..&..
    .&&.&&.&&.&&.&&.
    %%%%%%%%%%%%%%%%
    cccccccccccccccc
    .&..&..&..&..&..
    .&&.&&.&&.&&.&&.
    %%%%%%%%%%%%%%%%
    cccccccccccccccc
    `,
  ),
  greenhill: art(
    [STONE, MALACHITE],
    `
    .......%%.......
    .....%%%%%%.....
    ....%%&&%%%%....
    ...%%%%%&&%%%...
    ..%%&&%%%%%%%%..
    ..%%%%%%&&&%%%..
    .%%%&&%%%%%%&&%.
    .%%%%%%%%&&%%%%.
    %%&&%%%%%%%%%%%%
    %%%%%%&&%%%%&&%%
    `,
  ),
};

/** Containers: a big terracotta storage jar with a wooden lid and a rope band. */
export const CONTAINER_ART: Readonly<Record<string, ItemArt>> = {
  ...BRONZE_CONTAINER_ART,
  ...IRON_CONTAINER_ART,
  jar: art(
    [POTTERY, WOOD, STRAW],
    `
    ......&&&&......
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
  // A hide tent and a fire in a stone ring: where the workers eat.
  camp: art(
    [HIDE, WOOD, STONE],
    `
    ....&...&.......
    .....&.&........
    ......%.........
    .....%%%........
    ....%%%%%.......
    ...%%%0%%%......
    ..%%%%0%%%%..B..
    .%%%%000%%%%BAB.
    %%%%%000%%%zABAz
    %%%%00000%%szAzs
    ..........r@@@r.
    .........@@@@@@@
    ..........@@@@@.
    `,
  ),
  workbench: art(
    [WOOD, STONE],
    `
    ...%%.......&&..
    ...%%......&&&..
    ..&%%&.....&&...
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    iiiiiiiiiiiiiiii
    .%%..........%%.
    .%%..........%%.
    .%%..........%%.
    .%%..........%%.
    `,
  ),
};
