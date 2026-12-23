// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines, the air tube and the robot arm of the Industrial Age,
// drawn like the items: derricks and red pumps, rusty earth, grey silos,
// concrete halls with lit windows, and yellow machinery.

import { art, glowing, tall, type ItemArt } from "./mask.ts";
import { ALUMINIUM, BAUXITE, BRASS, CARDBOARD, CONCRETE, CONSOLE, COPPER, FIRE, LACQUER, MOTOR, OIL, STEEL, SUNNY } from "./materials.ts";

export const INDUSTRIAL_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // An oil well: a red nodding pump over a black puddle.
  oilwell: tall(
    [LACQUER, STEEL, OIL],
    `
    ............^^..
    .........^^^^^^.
    ......^^^^%%%^^.
    ...^^^^%%%...%%.
    .^^^%%%&&...&&%.
    .%%%...&&...&&..
    ..&...&&&&..&&..
    ..&...&..&.!!!!.
    ..&...&..&.&&&&.
    ..&..&&..&&&%%&.
    ..&..&....&&%%&.
    ..&.&&&&&&&&&&&.
    .???&!!!!!!!!!!!
    ??5??&&&&&&&&&&&
    ?????..?????....
    .@@@@@@@@@@.....
    `,
  ),
  // A bauxite pit: a yellow digger standing over rusty steps in the ground.
  bauxitepit: tall(
    [BAUXITE, SUNNY, STEEL],
    `
    ..........!!!...
    .........!!.!!..
    ........!!...!!.
    ..!!!!.!!.....&.
    ..!VV!!!.....@@@
    ..!VV!!!.....@.@
    .!!!!!!!!.......
    .&&&&&&&&.......
    @@@@@@@@@@^^^^..
    @5@@5@@5@@%%%^^^
    ^@@@@@@@@^%%%%%%
    %%%%%%%%%%^^^^%%
    ^^^^%%e%%%%%%%^^
    %%%%^^^^^^^%%%%%
    %%e%%%%%%%%%%e%%
    %%%%%%%%e%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A gravel pit: a grey heap under a yellow conveyor.
  gravelpit: tall(
    [CONCRETE, SUNNY, STEEL],
    `
    .....!!.........
    ....!!!!!.......
    ....&&!!!!!.....
    .....%&&!!!!!...
    ....%...&&!!!!!.
    ....%.%...&&!!!!
    ...^^.......&&&&
    ..^^^^^......@@.
    ..^μ^^^^.....@@.
    .^^^^^μ^^....@@.
    .^^^^^^^^^..@@@@
    ^^μ^^^^μ^^^.....
    ^^^^^^^^^^^^^^..
    %%%%μ%%%%%%%^^^^
    %%%%%%%%μ%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // An oil field: a tall steel derrick, a flare burning at its side, a red tank.
  oilfield: glowing(
    tall(
      [STEEL, LACQUER, OIL, FIRE],
      `
      ......^^........
      ......%%........
      .....%%%%.......
      .....%55%.....A.
      .....%..%....AB.
      ....%%55%%...sA.
      ....%5..5%...%%.
      ....%.55.%...%%.
      ...%%5..5%%..%%.
      ...%.5555.%..%%.
      ...%5....5%.....
      ..%%.5555.%!!!!!
      ..%.5....5!!!!!!
      ..%5......&!!!!&
      .%%^^^^^^^&&&&&&
      .%%%%%%%%%gggggg
      ??????????&&&&&&
      @@@@@@@@@@@&&&&.
      `,
    ),
    "ABs",
  ),
  // An aluminium smelter: a concrete hall with a glowing mouth, bright ingots stacked in front.
  smeltery: glowing(
    tall(
      [CONCRETE, ALUMINIUM, BAUXITE],
      `
      .%%%....%%%.....
      .%%%....%%%.....
      .rrr....rrr.....
      .%%%....%%%.....
      ^^^^^^^^^^^^^^^^
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %TT%TT%TT%TT%TT%
      %%%%%%%%%%%%%%%%
      %%%AAAAA%%%%%%%%
      %%AsssA%%%%.!!!.
      %%sBBBBs%%%.&&&.
      %%sBBBBs%%!!!!!!
      %%sBBBBs%%&&&&&&
      ??%%%%%%!!!!!!!!
      @@@%%%%%&&&&&&&&
      `,
    ),
    "AsB",
  ),
  // A mixing plant: a tall cement silo, a yellow conveyor up to it, a tub of wet concrete below.
  mixingplant: tall(
    [CONCRETE, SUNNY, STEEL],
    `
    ...^^^^^........
    ..^^^^^^^.......
    ..%^^^^^%.......
    ..%%%%%%%.......
    ..%%%%%%%....!!.
    ..AAAAAAA...!!&&
    ..%%%%%%%..!!&&.
    ..%%%%%%%.!!&&..
    ..%%%%%%%!!&&...
    ..%%%%%%!!&&....
    ...%%%%!!&&.....
    ...@%%%!&&......
    ...@..@@@@......
    ...@..@@@@......
    ..@@..^^^^......
    .^^^^^^^^^^^^^^.
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
};

export const INDUSTRIAL_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
  // A power station: a hall of lit windows under two striped chimneys.
  powerstation: glowing(
    tall(
      [CONCRETE, CARDBOARD, STEEL],
      `
      .........%%..%%.
      .........qq..qq.
      .........%%..%%.
      .........qq..qq.
      .........%%..%%.
      .........%%..%%.
      .!!!!!!!!%%..%%.
      !!!!!!!!!!!!!!!!
      !!!!!!!!!!!!!!!!
      &&&&&&&&&&&&&&&&
      &AA&AA&AA&AA&AA&
      &AA&AA&AA&AA&AA&
      &AA&AA&AA&AA&AA&
      &&&&&&&&&&&&&&&&
      &&&&&00000&&&&&&
      &&&&&0@@@0&GGr&&
      &&&&&0@@@0&&&&&&
      ^^^^^^^^^^^^^^^^
      `,
    ),
    "AGr",
  ),
  // A wire mill: a drawing bench between two drums wound with copper.
  wiremill: tall(
    [MOTOR, COPPER, STEEL],
    `
    .^^^^^....^^^^^.
    ^^^^^^^..^^^^^^^
    ^!!!!!^..^!!!!!^
    %&&&&&%..%&&&&&%
    %&ij&j%..%&ij&j%
    %&ij&j%..%&ij&j%
    %&ij&j%tt%&ij&j%
    %&&&&&%..%&&&&&%
    %%%%%%%..%%%%%%%
    .%%%%%.??.%%%%%.
    ^^^^^^^@@^^^^^^^
    ^^^^^^^@@^^^^^^^
    %%%%%%%%%%%%%%%%
    %R%%%%%AA%%%%%R%
    .%%%........%%%.
    .%%%........%%%.
    `,
  ),
  // A motor works: a motor hanging from a yellow hoist over a bench.
  motorworks: tall(
    [SUNNY, MOTOR, STEEL],
    `
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%.....00.....%%
    %%.....00.....%%
    %%....@@@@....%%
    %%..!!!!!!!!..%%
    %%.@&&&&&&&&@.%%
    %%.@&R&R&R&&@@%%
    %%.@&R&R&R&&@.%%
    %%..&&&&&&&&..%%
    %%...&&..&&...%%
    ????????????????
    ????????????????
    @@@@@@@@@@@@@@@@
    @α@@@@@@@@@@@@α@
    .@@@........@@@.
    .@@@........@@@.
    `,
  ),
  // A switch works: a press over a tray of red buttons, a beige cabinet of lamps behind.
  switchworks: glowing(
    tall(
      [CONSOLE, STEEL, BRASS],
      `
      .^^^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %r%G%A%%&&&&&%%%
      %%%%%%%%&&&&&%%%
      %G%A%r%%%!!!%%%%
      %%%%%%%%%&&&%%%%
      %A%r%G%%%&&&%%%%
      %%%%%%%@@@@@@@%%
      ^^^^^^^^^^^^^^^^
      ^rr^rr^rr^rr^rr^
      ^qq^qq^qq^qq^qq^
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %%%d%%%%%%%%d%%%
      .%%..........%%.
      .%%..........%%.
      `,
    ),
    "GA",
  ),
  // A robot arm: a yellow jointed arm on a round base, a gripper at its end.
  robotarm: tall(
    [SUNNY, STEEL, OIL],
    `
    .......^^^^.....
    ....^^^^00^^^^..
    ..^^^^%%00%%^^^.
    .^^^%%%.%%.%%%^^
    ^^%%%.......%%00
    00%%.........%00
    00^..........%%%
    ^^^..........&&&
    %^^.........&&.&
    %%^^........&..&
    .%%^^.......&..&
    .%%%^^..........
    ..%%%%^.........
    ..!!!!!!!!......
    .!!!!00!!!!.....
    .&&&&&&&&&&.....
    ??????????????..
    @@A@@@@A@@@@@@..
    `,
  ),
  // An air tube's hood, facing right: a steel mouth on the belt, a glass dome sloping under
  // the ground ahead of it (hand-placed colours; index.ts puts it on the belt, turned).
  airtube: art(
    [],
    `
    ................
    ......αααααα....
    .....αηζζζζεα...
    .....αζVVVVUδα..
    .....αεVWWVUTδα.
    .....α0VWVVUTSα.
    .....α0VVVVUTSα.
    .....α0UVVVUTSα.
    .....α0UVVUUTSα.
    .....α0UUUUUTSα.
    .....α0UUUUTTSα.
    .....αεTTTTTSγα.
    .....αδTTSSSγα..
    .....αγγγγγγα...
    ......αααααα....
    ................
    `,
  ),
};

/** An air tube's hood facing down (see BELT_DOWN_ART in iron-structures.ts). */
export const TUBE_DOWN_ART: Readonly<Record<string, ItemArt>> = {
  airtube: art(
    [],
    `
    ................
    ................
    ................
    ................
    ................
    ..αααααααααααα..
    .αζε00000000εγα.
    .αηVVVVVVVVUUγα.
    .αζVWWWVVVUUTγα.
    .αζVWWVVVUUUTγα.
    .αζVVVVVUUUTTγα.
    .αεUVVUUUUTTSγα.
    ..αδTUUUTTTSγα..
    ...αδTTTSSSγα...
    ....αγγγγγγα....
    .....αααααα.....
    `,
  ),
};
