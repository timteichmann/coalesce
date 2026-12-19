// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines, the divider and the hopper of the Classical Age,
// drawn like the items: white marble, vines on stakes, grey lead, warm
// bronze, and oak frames.

import { art, tall } from "./mask.ts";
import { BRONZE, GALENA, GRAPE, LEAD, LEAF, MARBLE, OAK, PINE, STEEL, STONE, WOOD } from "./materials.ts";
import type { ItemArt } from "./mask.ts";

export const CLASSICAL_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A white marble outcrop, blocks cut out of it in steps.
  marblequarry: tall(
    [MARBLE, STONE],
    `
    ....^^^^^^......
    ..^^^^^^^^^^....
    .^^%%%%%%%^^^...
    ^^%%%3%%%%%%^^..
    ^%%%%%3%%%%%%%^.
    %%%%%%%%^^^^^^%.
    %%3%%%%%%%%%%%%%
    %%%3%%%^^^^^^^%%
    %%%%%%%%%%%%%%%%
    ^^^^^^^^^^^^^^^^
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
  // Vines on stakes, violet bunches hanging.
  vineyard: tall(
    [LEAF, GRAPE, WOOD],
    `
    .^^^^%...^^^^%..
    ^^^%%%%.^^^%%%%.
    .%%%%%...%%%%%..
    ..??@.....??@...
    ..@@@.....@@@...
    ...@......@@....
    ..^^^%...^^^%...
    .^^%%%%.^^%%%%..
    ..%%%%...%%%%...
    ...??@....??@...
    ...@@@....@@@...
    ....@......@....
    ...&&......&&...
    ...&&......&&...
    `,
  ),
  // A grey hill with a dark shaft mouth and a heap of galena before it.
  leadmine: tall(
    [STONE, WOOD, GALENA],
    `
    ......^^^^......
    ....^^^^^^^^....
    ...^^^^^^^^^^...
    ..^%%%%%%%%%%^..
    .^%%!!!!!!!%%%^.
    .%%%&00000&%%%%.
    %%%%&00000&%%%%%
    %%%%&00000&%%%%%
    %%%%&00000&??%%%
    %%%%&00000??@?%%
    ^^^^^^^^^@@@@@^^
    %%%%%%%%%%%%%%%%
    `,
  ),
  // A tall marble cliff face, cut in steps, a block lifted from it.
  marblecliffs: tall(
    [MARBLE, STONE, WOOD],
    `
    ......^^^^^^....
    ....^^^^^^^^^^..
    ..^^%%%%%%%%%^^.
    .^%%%3%%%%%%%%%^
    ^%%%%%3%%%%%%%%%
    %%%%%%%^^^^^^^^%
    %%3%%%%%%%%%%%%%
    %%%3%%%%%%%%%%%%
    %%%%%%%^^^^^^^^%
    %%%%3%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    ^^^^^^^^^^^^^^^^
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
  // Vines in rows on stepped terraces, held by low stone walls.
  terraces: tall(
    [LEAF, GRAPE, STONE],
    `
    ........^^%^^%^.
    ........%%@%%@%.
    ........&&&&&&&&
    ....^^%^^%^^%...
    ....%%@%%@%%@...
    ....&&&&&&&&&&&&
    ^^%^^%^^%^^%....
    %%@%%@%%@%%@....
    &&&&&&&&&&&&&&&&
    ^^%^^%^^%^^%^^%.
    %%@%%@%%@%%@%%@.
    &&&&&&&&&&&&&&&&
    `,
  ),
  // A timbered shaft with a windlass, silver glinting in the ore beside it.
  silvermine: tall(
    [STONE, WOOD, LEAD],
    `
    ....!!!!!!!!....
    ....&......&....
    ....&.!!!!.&....
    ....&..&...&....
    ....&..&...&....
    ..^^&^^&^^^&^^..
    .^^^&%%&%%%&%^^.
    ^^%%&00000&%%%^^
    %%%%&00000&%?*?%
    %%%%&00000&?@@@?
    ^^^^^^^^^^^@@@@@
    %%%%%%%%%%%%%%%%
    `,
  ),
};

/** The hopper: a broad funnel bin on legs, banded in bronze. */
export const CLASSICAL_CONTAINER_ART: Readonly<Record<string, ItemArt>> = {
  hopper: tall(
    [OAK, BRONZE, STONE],
    `
    ^^^^^^^^^^^^^^^^
    ^000000000000000
    %%%%%%%%%%%%%%%%
    ????????????????
    @@@@@@@@@@@@@@@@
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    ...%%%%%%%%%%...
    ....????????....
    ....@@@@@@@@....
    .....%%%%%%.....
    ..%%..%00%..%%..
    ..%%..%%%%..%%..
    ..%%........%%..
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    `,
  ),
};

export const CLASSICAL_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // An anvil and a hammer under a pine roof, a rack of tools behind.
  toolsmith: tall(
    [PINE, STEEL, WOOD],
    `
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    .%%.?.?.?.?..%%.
    .%%.@.@.@.@..%%.
    .%%.!.!.!.!..%%.
    .%%.&.&.&.&..%%.
    .%%..........%%.
    .%%.????????.%%.
    .%%..@@@@@@..%%.
    .%%....@@....%%.
    .%%..!!!!!!..%%.
    .%%..&&&&&&..%%.
    `,
  ),
  // A millwright's mill: two round millstones, the upper one turned by a wooden crank.
  "millwright": tall(
    [STONE, OAK, BRONZE],
    `
    .......@@.......
    .......@@..&&&..
    .......@@&&&....
    ...^^^^^^^^^^...
    .^^^^^^00^^^^^^.
    .^^^^^^^^^^^^^^.
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    0000000000000000
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&............&&
    `,
  ),
  // A divider: a round bronze turntable over the middle of a belt, as wide as its band,
  // a raised ring about its hub; the belt through it and its arms out to the sides come
  // from the belt's art (see dividerRows). Round, so it looks the same every way
  // (hand-placed colours).
  divider: art(
    [],
    `
    ................
    ................
    ................
    .....vvvvvv.....
    ....vzAAzzyv....
    ...vzAzzzzyyv...
    ...vAzyxxyzyv...
    ...vAzxBAxzyv...
    ...vzzxAyxyxv...
    ...vzzyxxyyxv...
    ...vyzzyyyyxv...
    ....vyyyyyxv....
    .....vvvvvv.....
    ................
    ................
    ................
    `,
  ),
};
