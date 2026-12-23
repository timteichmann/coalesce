// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners and machines of the Digital Age, drawn like the items: quartz
// in grey rock, amber seams, green light behind steel, and clean white
// halls. The robot arm is drawn with the Industrial Age's yellow machines.

import { glowing, tall, type ItemArt } from "./mask.ts";
import { AMBER, CASING, CEMENT, COACHWORK, CONCRETE, CONSOLE, HAZARD, OIL, PAPER, PLASTIC, QUARTZ, RUBBER, SOLAR, STEEL, STONE, SUNNY } from "./materials.ts";

export const DIGITAL_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A quartz cave: tall crystals growing out of a rock and in its dark mouth.
  quartzcave: tall(
    [STONE, QUARTZ],
    `
    ......!&........
    .....!!&&.......
    ..^^^!!&&^^^.!..
    .^^^^!!&&^^^^!&.
    ^^^^^!!&&^^^!!&^
    ^^^^^^^^^^^^!!&^
    %%%%000000%%%%%%
    %%%00000000%%%%%
    %%!000000000%%%%
    %%!&00!00000%!%%
    %!!&0!!&0!00%!&%
    %!!&0!!&0!&0!!&%
    %!!&!!!&!!&0!!&%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A rare earth quarry: steps cut into a grey hillside, amber seams along them, a black crane lifting some out.
  rareearthquarry: tall(
    [CEMENT, AMBER, OIL],
    `
    .........???....
    ^^^^^...?@@@??..
    ^^^^^..?@...@@..
    ^^^^^..@@....5..
    sssss..@@....5..
    %%%%%^^@@....5..
    %%%%%^@@@@..ss..
    rrrrr^^^^^.ssts.
    %%%%%sssss^^^^^^
    %%%%%%%%%%^^^^^^
    rrrrrrrrrr^^^^^^
    %%%%%%%%%%ssssss
    %%%%%%%%%%%%%%%%
    rrrrrrrrrrrrrrrr
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A uranium mine: a winding tower over a shaft with green light in it, a yellow hut.
  uraniummine: glowing(
    tall(
      [STEEL, HAZARD, CEMENT],
      `
      .....555........
      ....5...5.......
      ....5.5.5%......
      ....5...5%%.....
      .....555.%%.....
      .....%.%..%%....
      .....%%%..%%....
      ....%.%.%..%%...
      ....%%%%%..%%...
      ...%..%..%..%!!!
      ...%%%%%%%.!!!!!
      ..%%HHHHH%%&&&&&
      .?%%GHHHG%%&00&&
      ??%%GGGGG%%&00&&
      ??%%%%%%%%%&00&&
      @@@@@@@@@@@@@@@@
      .@@@@@@@@@@@@@@.
      `,
    ),
    "HG",
  ),
  // A silicon foundry: a clean white hall, a crystal being drawn from the melt behind glass.
  siliconfoundry: glowing(
    tall(
      [CASING, SOLAR, STEEL],
      `
      .....??..??.....
      .....@@..@@.....
      .^^^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^^^
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %%%%00000000%%%%
      %VV%000@@000%VV%
      %UU%000&&000%UU%
      %%%%00&V&&00%%%%
      %VV%00&V&&00%VV%
      %UU%00&V&&00%UU%
      %%%%rABBBBAr%%%%
      %%%%srAAAArs%%%%
      %%%%%%%%%%%%%%%%
      %%%%%%%%%%%%%%%%
      `,
    ),
    "rAB",
  ),
  // A separation plant: two amber tanks joined by pipes, on a black stand with lamps.
  separationplant: glowing(
    tall(
      [OIL, AMBER, STEEL],
      `
      ..!!!!....!!!!..
      .!!!!!!..!!!!!!.
      .&!!!!&??&!!!!&.
      .&&&&&&..&&&&&&.
      .&&&&&&??&&&&&&.
      .@@@@@@..@@@@@@.
      .&&&&&&..&&&&&&.
      .&&&&&&??&&&&&&.
      .@@@@@@..@@@@@@.
      .&&&&&&..&&&&&&.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %GG%%@@@@@@%%rA%
      %%%%%@@@@@@%%%%%
      %%%%%%%%%%%%%%%%
      .%%..........%%.
      `,
    ),
    "GrA",
  ),
  // An enrichment plant: a row of spinning steel columns, green light in each, under a yellow frame.
  enrichmentplant: glowing(
    tall(
      [STEEL, HAZARD, OIL],
      `
      !!!!!!!!!!!!!!!!
      &&&&&&&&&&&&&&&&
      &.0...0..0...0.&
      &.0...0..0...0.&
      &^^^.^^^^^^.^^^&
      &%%%.%%%%%%.%%%&
      &%H%.%H%%H%.%H%&
      &%H%.%H%%H%.%H%&
      &%H%.%H%%H%.%H%&
      &%H%.%H%%H%.%H%&
      &%%%.%%%%%%.%%%&
      &%%%.%%%%%%.%%%&
      ????????????????
      @@@@@@@@@@@@@@@@
      @@r@@@GGGG@@@A@@
      @@@@@@@@@@@@@@@@
      .@@..........@@.
      `,
    ),
    "HrGA",
  ),
};

export const DIGITAL_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // A reactor: a concrete dome with a yellow band, green light in a long window.
  reactor: glowing(
    tall(
      [CONCRETE, STEEL, HAZARD],
      `
      ......^^^^......
      ....^^^^^^^^....
      ..^^^^^^^^^^^^..
      .^^^^^^^^^^^^^^.
      .^^^^^^^^^^^^^^.
      %%^^^^^^^^^^^^%%
      %%%%%%%%%%%%%%%%
      @@@@@@@@@@@@@@@@
      %%%%%%%%%%%%%%%%
      %000000000000000
      %0HHHH0HHHH0HHH0
      %0HIIH0HIIH0HIH0
      %0HHHH0HHHH0HHH0
      %000000000000000
      %%%%%%%&&&%%%%%%
      %GG%%%%&&&%%%rA%
      %%%%%%%&&&%%%%%%
      ^^^^^^^^^^^^^^^^
      `,
    ),
    "HIGrA",
  ),
  // A plastics works: a violet hopper over a steel press, yellow ducks coming out on a belt.
  plasticsworks: tall(
    [PLASTIC, SUNNY, STEEL],
    `
    ^^^^^^^^........
    .%%%%%%.........
    ..%%%%...?????..
    ...%%...???????.
    ???????????????.
    @@@@@@@@@@@@@@@@
    @@Z9Z9Z9@%%%%%@@
    @@@@@@@@@%%%%%@@
    @@@@@@@@@%%%%%@@
    ..@@....@@@@@@@@
    .!!...!!...!!...
    .!0s..!0s..!0s..
    !!!..!!!..!!!...
    &&&&.&&&&.&&&&..
    ????????????????
    @@5@@5@@5@@5@@@@
    .@@..........@@.
    `,
  ),
  // A control works: a beige cabinet with a green screen and lamps, a punched card on its desk.
  controlworks: glowing(
    tall(
      [CONSOLE, STEEL, PAPER],
      `
      .^^^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %0000000%r%A%G%%
      %0EGGEE0%%%%%%%%
      %0EEGGE0%G%r%A%%
      %0GGEEE0%%%%%%%%
      %0000000%A%G%r%%
      %%%%%%%%%%%%%%%%
      ^^&&&&&&&&&&&&^^
      ^^????????????^^
      ^^?2??2?2??2??^^
      ^^??2?2??2??2?^^
      ^^????????????^^
      %%%%%%%%%%%%%%%%
      .%%..........%%.
      .%%..........%%.
      `,
    ),
    "rAG",
  ),
  // A car works: a teal car on a line, two welding arms at it from a yellow frame.
  carworks: glowing(
    tall(
      [SUNNY, COACHWORK, RUBBER],
      `
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %%.@@......@@.%%
      %%.@@......@@.%%
      %%..@@....@@..%%
      %%...B!!!!B...%%
      %%..!!!!!!!!..%%
      %%.!!VV!!VV!!.%%
      %%.!!VV!!VV!!.%%
      %%!!!!!!!!!!!!%%
      %%&&&&&&&&&&&&%%
      %%&@@@&&&&@@@&%%
      %%.@5@....@5@.%%
      %%.@@@....@@@.%%
      ????????????????
      @5@@5@@5@@5@@5@@
      .@@..........@@.
      `,
    ),
    "B",
  ),
  // A launch pad: a white rocket with teal fins on a round pad, a steel tower beside it.
  launchpad: tall(
    [CASING, STEEL, CONCRETE],
    `
    ......^^........
    .....^^^^....&&.
    .....^^^^...&..&
    ....^^^^^^..&&&&
    ....^^^^^^&&&..&
    ....%0000%..&&&&
    ....%0VU0%..&..&
    ....%0000%&&&&&&
    ....%%%%%%..&..&
    ....%OONN%..&&&&
    ....%NNMM%&&&..&
    ....%%%%%%..&&&&
    ...N%%%%%%M.&..&
    ..NN%%%%%%MM&&&&
    ..NM%0000%ML&..&
    ..N??0000??L???.
    .??????????????.
    ????????????????
    @A0A0A0A0A0A0A0@
    .@@@@@@@@@@@@@@.
    `,
  ),
};
