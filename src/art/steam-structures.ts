// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines, the fast belt and the bridge of the Steam Age, drawn
// like the items: black coal under a winding wheel, white bolls on green
// bushes, grey cement kilns, workshops with brass and steel, and iron
// machines with a glowing firebox.

import { art, glowing, tall, type ItemArt } from "./mask.ts";
import { BRASS, CEMENT, COAL, COTTON, ENAMEL, FIRE, LEAF, OAK, PLATE, STEEL, STONE, WIN_GLASS, WOOD } from "./materials.ts";

export const STEAM_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A coal pit: a black seam cut open, a shovel stuck in the heap.
  coalpit: tall(
    [COAL, WOOD, STEEL],
    `
    ...........&&&..
    ............&...
    .....^^^....&...
    ...^^^4^^...&...
    ..^^^4^^^^..&...
    ..^^4%%%%%.@@@..
    .^^4%%%%%%%@@@..
    .^%%%%4%%%%@@@^.
    ^^%%%4%%%%%%@^^^
    %%%%4%%%%%4%%%4^
    %%%%%%%%%4%%%4%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A cotton patch: two leafy bushes with white bolls.
  cottonpatch: tall(
    [LEAF, COTTON],
    `
    ...!!......!!...
    ..!!!!....!!!!..
    ..&&&&^...&&&&..
    .^^&&^^^.^^&&^..
    !!^^^^!!^^^^^!!.
    !!!^^!!!!^^^!!!!
    &&&%%&&&&%%%&&&&
    %&&%%%&&%%%%%&&.
    %%%%!!%%%%!!%%%.
    .%%!!!!%%!!!!%..
    ..%&&&&%%&&&&...
    ...%&&%..%&&....
    `,
  ),
  // A marl pit: grey marl dug in a step, a barrow of it in front.
  marlpit: tall(
    [CEMENT, WOOD],
    `
    ......^^^^^^....
    ....^^^^^^^^^^..
    ...^%%%%%%%%%^^.
    ..^%%%λ%%%%%%%%.
    .^^^^^^%%%%λ%%%%
    .%%%%%%^^%%%%%%%
    .%%^^^^^^^^%%%%%
    .%^^^^^^^^^^%%%%
    !!!!!!!!!!!!!%%%
    .&&&&&&&&&&..!!!
    ..&&&&&&&&......
    ...00....&......
    ...00....&......
    `,
  ),
  // A coal mine: a winding wheel on a timber headframe over the shaft, coal heaped beside.
  coalmine: tall(
    [WOOD, COAL, STEEL],
    `
    ....@@@@@.......
    ...@..@..@......
    ...@@@@@@@......
    ...@..@..@......
    ....@@@@@.......
    ...%%.%.%%......
    ...%%.%.%%......
    ..%%%%%%%%%.....
    ..%%..%..%%..!!.
    ..%%..%..%%.!!4!
    .%%%%%%%%%%%!4!!
    .%%0000000%%&&&&
    .%%0000000%%&4&&
    %%%0000000%%%&&&
    %%%0000000%%%&&&
    `,
  ),
  // A cotton field: three full rows of bolls behind a wooden fence.
  cottonfield: tall(
    [LEAF, COTTON, WOOD],
    `
    .!!..!!..!!..!!.
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    %&&%%&&%%&&%%&&%
    %%%%%%%%%%%%%%%%
    %!!%%!!%%!!%%!!%
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    %&&%%&&%%&&%%&&%
    ????????????????
    @@@@@@@@@@@@@@@@
    %@%%@%%@%%@%%@%%
    ????????????????
    @@@@@@@@@@@@@@@@
    .@..@..@..@..@..
    `,
  ),
  // Cement works: a tall bottle kiln and a low shed, white dust at the door.
  cementworks: tall(
    [CEMENT, STONE, FIRE],
    `
    ....!!!!........
    ....&&&&........
    ....&&&&........
    ...&&&&&&.......
    ...&&&&&&.......
    ..&&&&&&&&......
    ..&&&&&&&&^^^^^^
    .&&&&&&&&^^^^^^^
    .&&&&&&&&&^^^^^^
    &&&&@@&&&&%%%%%%
    &&&@@@@&&&%00%%%
    &&&@@@@&&&%00%%%
    &&&@@@@&&&^^^^%%
    !!!!!!!!!^^^^^^%
    &&&&&&&&&%%%%%%.
    `,
  ),
};

export const STEAM_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // A glazier's bench: an easel with a leaded window on it, panes stacked beside.
  glazier: tall(
    [OAK, WIN_GLASS, FIRE],
    `
    ..^^^^^^^^^^....
    ..%&&0&&0&&%....
    ..%&*0&&0*&%....
    ..%00000000%....
    ..%&&0rr0&&%....
    ..%&&0rr0&&%....
    ..%00000000%....
    ..%*&0&&0&*%....
    ..%&&0&&0&&%.!!.
    ..%%%%%%%%%%.&&.
    ^^^^^^^^^^^^^&&^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    .%%..........%%.
    .%%..........%%.
    `,
  ),
  // A clockmaker's: a tall case clock beside a bench of brass wheels.
  clockmaker: tall(
    [OAK, BRASS, COTTON],
    `
    ...^^^^.........
    ..^^^^^^........
    .^^^^^^^^.......
    .%??????%.......
    .%@@0@@@%.......
    .%@@000@%.......
    .%@@@@@@%..!!...
    .%%%%%%%%.!!!!..
    ..%0zz0%..!00!..
    ..%0zz0%..!!!!!!
    ..%00z0%...!!!0!
    ..%0zz0%^^^^^!!!
    ..%0zz0%^^^^^^^^
    .%%%%%%%%%%%%%%%
    .%%%%%%%%.....%%
    .%%%%%%%%.....%%
    `,
  ),
  // A rolling mill: two steel rollers in a heavy frame, a glowing sheet drawn between them.
  rollingmill: glowing(
    tall(
      [PLATE, STEEL, BRASS],
      `
      .??..........??.
      .@@..........@@.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %%%!!!!!!!!!!%%%
      %0%!!!!!!!!!!%0%
      %%%&&&&&&&&&&%%%
      %%%rsssssssst%%%
      %%%!!!!!!!!!!%%%
      %0%!!!!!!!!!!%0%
      %%%&&&&&&&&&&%%%
      %%%ssssssssss%%%
      ^^^rsssssssst^^^
      %%%%rrrrrrrr%%%%
      %%%%%%%%%%%%%%%%
      `,
    ),
    "st",
  ),
  // A generator: a big wound drum turning between two green stands, brass poles on top, a lamp lit.
  generator: glowing(
    tall(
      [ENAMEL, STEEL, BRASS],
      `
      ..............**
      ..............AA
      .??........??.0.
      .@@........@@.0.
      ^^^^!!!!!!^^^^0.
      ^^^!!!!!!!!^^^0.
      %%!!!kk!!kk!!%%.
      %%!!kkk!kkk!!%%.
      %%&&jjj&jjj&&%%.
      %%&&jjj&jjj&&%%.
      %%&&&ii&&ii&&%%.
      %%%&&&&&&&&%%%%.
      %%%%&&&&&&%%%%%.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %%%%%%%%%%%%%%%%
      `,
    ),
    "*A",
  ),
  // The fast belt: white cotton canvas between steel rails, double chevrons showing the way;
  // the belt's shape, so the two join (see "belt" in iron-structures.ts).
  fastbelt: art(
    [],
    `
    ................
    ................
    ................
    hhhhhhhhhhhhhhhh
    εεεεεεεεεεεεεεεε
    1111111111111111
    666M6M66666M6M66
    5555M5M55555M5M5
    5555M5M55555M5M5
    444M4M44444M4M44
    1111111111111111
    γγγγγγγγγγγγγγγγ
    hhhhhhhhhhhhhhhh
    ................
    ................
    ................
    `,
  ),
  // A bridge: an iron deck carries what goes left and right over a belt running up and down.
  bridge: art(
    [],
    `
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    ..αααααααααααα..
    hhεεεεεεεεεεεεhh
    llηζζζζζζζζζζεll
    1δδδδδδδδδδδδδδ1
    kεεδεεδεεδεεδεεk
    jεεδεεδεεδεεδεεj
    jδδγδδγδδγδδγδδj
    iδδγδδγδδγδδγδδi
    1γγγγγγγγγγγγγγ1
    iiδεεεεεεεεεεδii
    hhααααααααααααhh
    ...h00100100h...
    ...hl1kjjj1kh...
    ...hl1kjjj1kh...
    `,
  ),
};

/** Fast belts running up and down (see BELT_DOWN_ART in iron-structures.ts). */
export const STEAM_BELT_DOWN_ART: Readonly<Record<string, ItemArt>> = {
  fastbelt: art(
    [],
    `
    ...hε165561γh...
    ...hε165561γh...
    ...hε1M55M1γh...
    ...hε16MM61γh...
    ...hε1M55M1γh...
    ...hε16MM61γh...
    ...hε165561γh...
    ...hε165561γh...
    ...hε165561γh...
    ...hε165561γh...
    ...hε1M55M1γh...
    ...hε16MM61γh...
    ...hε1M55M1γh...
    ...hε16MM61γh...
    ...hε165561γh...
    ...hε165561γh...
    `,
  ),
};

/** A bridge's deck alone: its rows between the belt under it above and below, drawn over what passes beneath. */
export const BRIDGE_DECK_ART: Readonly<Record<string, ItemArt>> = {
  bridge: {
    mats: [],
    rows: STEAM_MACHINE_ART["bridge"]!.rows.map((r, y) => (y >= 2 && y <= 12 ? r : ".".repeat(16))),
  },
};
