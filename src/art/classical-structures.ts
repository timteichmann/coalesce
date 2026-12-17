// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines, the divider and the hopper of the Classical Age,
// drawn like the items: white marble, vines on stakes, grey lead, warm
// bronze, and oak frames.

import { art, tall } from "./mask.ts";
import { BRONZE, FIRE, GALENA, GRAPE, LEAD, LEAF, MARBLE, OAK, PINE, STEEL, STONE, WOOD } from "./materials.ts";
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
  // A big wooden cogwheel on an oak frame, a pile of pegs below.
  millwright: tall(
    [WOOD, OAK, BRONZE],
    `
    ...%.%..%.%.....
    ..%%%%%%%%%%....
    .%%%%.%%.%%%%...
    %%%.%.%%.%.%%%..
    .%%..%%%%..%%...
    %%%%%%??%%%%%%..
    .%%..%%%%..%%...
    %%%.%.%%.%.%%%..
    .%%%%.%%.%%%%...
    ..%%%%%%%%%%....
    ...%.%..%.%.....
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&..........&&&&
    &&.........?&&&&
    `,
  ),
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
  // A divider: belts meeting at a bronze turntable, leaving ahead and to both sides; drawn
  // facing right like the belt (hand-placed colours), turned for the other headings.
  divider: art(
    [],
    `
    .....hjjjjh.....
    .....h1mm1h.....
    .....hjjjjh.....
    .....h1jj1h.....
    hhhhhvzzzzvhhhhh
    llllvzAAAAzvllll
    jjjjvzABBAzvjjmj
    1111vzABBAzv111m
    kkkkvzABBAzvkkmk
    jjjjvzAAAAzvjjjj
    iiiiivzzzzviiiii
    hhhhhh1jj1hhhhhh
    .....h1jj1h.....
    .....hjjjjh.....
    .....h1mm1h.....
    .....hjjjjh.....
    `,
  ),
};
