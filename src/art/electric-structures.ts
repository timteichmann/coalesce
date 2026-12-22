// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawners, machines, the power pole and the sorter of the Electric Age,
// drawn like the items: a tapped rubber tree, vats of pulp, white kaolin,
// blue enamelled machines with copper windings, and lamps that are lit.

import { art, glowing, tall, type ItemArt } from "./mask.ts";
import { BARK, BRASS, CARDBOARD, COPPER, ENAMEL, FIRE, GLASS, LEAF, MARBLE, MOTOR, OAK, PAPER, PLATE, PORCELAIN, STEEL, STONE, WOOD } from "./materials.ts";

export const ELECTRIC_SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  // A rubber tree: a pale trunk scored slantwise, latex running into a cup.
  rubbertree: tall(
    [LEAF, BARK, PORCELAIN],
    `
    ....^^^^^^......
    ..^^^^%^^^^^^...
    .^^^%^^^^%^^^^..
    ^^%^^^^%^^^%^^^.
    ^^^^%^^^^^^^^^^.
    %%^^^^%%^^^%%%%.
    .%%%%%%%%%%%%%..
    ...%%%&&&%%%....
    ......&&g.......
    ......&g&.......
    ......g&&.......
    ......&&g.......
    ......&g&!!.....
    .....&&&*@@.....
    ....&&&&&@@.....
    ...&&&.&&&&.....
    `,
  ),
  // A pulp vat: a wooden tub of white pulp, a sheet mould leant on it.
  pulpvat: tall(
    [OAK, PAPER, STEEL],
    `
    ............%%..
    ...........%%...
    ..........%%....
    ...&&&&&&%%&....
    .&&!!!!!%%!!&&..
    %&!!!!!!%!!!!&%.
    %%&&!!!!!!!!&&%.
    %%%&&&&&&&&&&%%.
    %h%%%%%%%%%h%%%.
    @@@@@@@@@@@@@@@.
    %h%%%%%%%%%h%%%.
    %h%%%%%%%%%h%%%.
    @@@@@@@@@@@@@@@.
    .%%%%%%%%%%%%%..
    `,
  ),
  // A kaolin pit: a white face dug in steps, a spade in it.
  kaolinpit: tall(
    [PORCELAIN, WOOD, STEEL],
    `
    .....^^^^^......
    ...^^^^^^^^^.&&&
    ..^^%%%%%%%^^.&.
    ..%%%%%%%%%%%.&.
    .^^^^^^^^%%%%%&.
    .%%%%%%%^^%%%%&.
    ^%%%ε%%%%%^^^@@@
    ^^^^^^^^^^%%%@@@
    %%%%%%%%%%^^%@@@
    %%%ε%%%%%%%%^^@.
    %%%%%%%ε%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A rubber plantation: three tapped trees in a row, a cup on each.
  rubberplantation: tall(
    [LEAF, BARK, PORCELAIN],
    `
    ..^^^..^^^..^^^.
    .^^%^^^^%^^^^%^^
    ^^^^^^^^^^^^^^^^
    ^%^^%^%^^%^%^^%^
    %^^^%%^^^%%^^^%%
    %%%%%%%%%%%%%%%%
    .%&&%..&&%.%&&%.
    ..&g...&g...&g..
    ..g&...g&...g&..
    ..&g...&g...&g..
    ..g&!!.g&!!.g&!!
    ..&&@@.&&@@.&&@@
    .&&&...&&..&&&..
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    `,
  ),
  // A paper mill: a brick hall with a chimney, a great white reel at its door.
  papermill: tall(
    [CARDBOARD, STONE, PAPER],
    `
    ...........%%%..
    ...........%%%..
    ...........%%%..
    ..^^^^^^^^^%%%..
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %11%11%AA%%%%%%%
    %11%11%AA%.!!!!.
    %%%%%%%%%%!!!!!!
    %%%%%%%%%@@@!!!!
    %11%11%%@@@@@!!!
    %11%11%%@@d@@@@@
    %%%%%%%%@@@@@@@@
    &&&&&&&&&@@@@@@.
    `,
  ),
  // Porcelain works: a bottle kiln with a glowing mouth, white vases set out in front.
  porcelainworks: tall(
    [CARDBOARD, PORCELAIN, FIRE],
    `
    ......^^^^......
    ......%%%%......
    ......%%%%......
    .....%%%%%%.....
    ....%%%%%%%%....
    ...%%%%%%%%%%...
    ..%%%%%%%%%%%%..
    ..%%%i%%%%i%%%..
    .%%%%%%%%%%%%%%.
    .%%%%%hhhh%%%%%.
    .%%%%h@@@@h%%%%.
    !!.%%h@@@@h%%.!!
    T&.%%h@@@@h%%.&T
    &&!%%h@@@@h%%!&&
    &&&^^^^^^^^^^&&&
    `,
  ),
};

export const ELECTRIC_MACHINE_ART: Readonly<Record<string, ItemArt>> = {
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
  // A power pole: a tarred mast with two crossarms, white insulators on them.
  powerpole: tall(
    [WOOD, PORCELAIN],
    `
    .......%%.......
    ..!....%%....!..
    ..&....%%....&..
    .^^^^^^^^^^^^^^.
    .%%%%%%%%%%%%%%.
    ....!..%%..!....
    ....&..%%..&....
    ...^^^^^^^^^^...
    ...%%%%%%%%%%...
    .......%%.......
    .......%%.......
    .......%%.......
    .......%%.......
    .......%%.......
    .......%%.......
    .......%%.......
    .......%%.......
    ......%%%%......
    ......%%%%......
    `,
  ),
  // A battery: glass jars of acid in an oak rack, lead plates in them, copper bars across.
  battery: glowing(
    tall(
      [OAK, GLASS, COPPER, PLATE],
      `
      .r............T.
      .@@@@@@@@@@@@@@.
      .!!!!.!!!!.!!!!.
      .&&&&.&&&&.&&&&.
      .&00&.&00&.&00&.
      .&00&.&00&.&00&.
      .&&&&.&&&&.&&&&.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %!!!!%!!!!%!!!!%
      %&00&%&00&%&00&%
      %&00&%&00&%&00&%
      %&&&&%&&&&%&&&&%
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      .%%..........%%.
      `,
    ),
    "rT",
  ),
  // An engine works: a lathe with a steel piston in its chuck, a belt wheel at the end.
  engineworks: tall(
    [MOTOR, STEEL, BRASS],
    `
    ..&&&&..........
    .&&..&&.........
    .&.!!.&....@@...
    .&&..&&...@@@@..
    ..&&&&.....@@...
    .^^^^^^....@@^^.
    .^^^^^^!!!!@@^^^
    .%%%%%!!!!!!.%%%
    .%%%%%&&αα&&&%%%
    .%%%%%&&αα&&.%%%
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %R%%%%%%%%%%%%R%
    .%%%........%%%.
    .%%%........%%%.
    `,
  ),
  // A rail works: a drop press over a glowing rail, a stack of finished ones beside it.
  railworks: glowing(
    tall(
      [MOTOR, STEEL, WOOD],
      `
      ...^^^^^^^^^....
      ..^^^^^^^^^^^...
      ..%%%%%%%%%%%...
      ..%%.!!!!!.%%...
      ..%%.&&&&&.%%...
      ..%%.&&&&&.%%...
      ..%%..&&&..%%...
      ..%%..&&&..%%...
      ..%%.!!!!!.%%...
      ..%%.&&&&&.%%!!!
      .rsssssssssss&&&
      .qrrrrrrrrrrr!!!
      ^^^^^^^^^^^^^&&&
      %%%%%%%%%%%%%!!!
      %%%%%%%%%%%%%&&&
      %R%%%%%%%%%R%???
      `,
    ),
    "st",
  ),
  // An instrument maker's: a glass-doored cabinet of dials over a workbench.
  instrumentmaker: tall(
    [OAK, BRASS, MARBLE],
    `
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %.!!!..!!!..!!.%
    %!@@@!!@@@!.WW.%
    %&@0@&&@r@&.WV.%
    %&@@0&&r@@&.VV.%
    %.&&&..&&&..rr.%
    %%%%%%%%%%%%%%%%
    ^^^^^^^^^^^^^^^^
    ^^!!!^^^^^WW^^^^
    ^^&&&^^^^^WW^^^^
    %%%%%%%%%%%%%%%%
    %%%%%0%%%%0%%%%%
    .%%..........%%.
    .%%..........%%.
    `,
  ),
  // A sorter: a blue enamelled plate over the middle of a belt, a brass rim about the window
  // that shows its item; square where a divider is round (see "divider" in
  // classical-structures.ts). It looks the same every way (hand-placed colours).
  sorter: art(
    [],
    `
    ................
    ................
    ...QQQQQQQQQQ...
    ..QUUUUUUUUUTQ..
    ..QUTTTTTTTTSQ..
    ..QUTvvvvvvTSQ..
    ..QUTvAzzyvTSQ..
    ..QUTvz11yvTSQ..
    ..QUTvz11yvTSQ..
    ..QUTvyyyxvTSQ..
    ..QUTvvvvvvTSQ..
    ..QUTTTTTTTTSQ..
    ..QTSSSSSSSSRQ..
    ...QQQQQQQQQQ...
    ................
    ................
    `,
  ),
  // An assembler: a jointed arm with a drill reaching over a steel table, a lit panel at its side.
  assembler: glowing(
    tall(
      [MOTOR, STEEL, BRASS],
      `
      ..@@^^^^^^......
      .@@@@^^^^^^@@...
      .@@@@%%%%%@@@@..
      ..@@......@@@@..
      ..^^.......%%...
      ..^^......^^^^..
      ..%%......%%%%..
      ..%%.......&&...
      ..%%.......&&...
      .^^^^......5....
      ^^^^^^!!!!!3!!!!
      ^^^^^^!!!!!!!!!!
      %%%%%%!!!!!!!!!!
      %AA%r%&&&&&&&&&&
      %AA%G%&&&&&&&&&&
      %%%%%%R%%%%%%%R%
      %%%%%%%......%%%
      %%%%%%%......%%%
      `,
    ),
    "ArG",
  ),
};
