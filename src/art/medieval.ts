// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Medieval Age, drawn like the eras before: masks in 3/4
// view, shaded per material, top faces (^ ! ?) lit, details placed by
// hand. Each chain keeps its material from first level to last: cream wool
// turning to blue and red cloth, dark brown peat, chalk-white lime and grey
// mortar in wooden tubs, lead cames holding coloured glass, brass and steel
// clockwork, and dark riveted iron plate.

import { BRONZE, CLOTH, DYED, FIRE, FLEECE, LEAD, LIME, PEAT, PLATE, SACK, STEEL, WICKER, WIN_GLASS, WOOD } from "./materials.ts";
import { art, glowing, type ItemArt } from "./mask.ts";

export const MEDIEVAL_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Wool: tufts to fleece and yarn, then cloth and a tapestry. ----
  // A wool tuft: a soft cream wisp.
  "wool:0": art(
    [FLEECE],
    `
    .^^^..
    ^^^^^.
    ^^%^^^
    %%%%%%
    .%%.%.
    `,
  ),
  // A fleece, curly, sheared in one piece.
  "wool:1": art(
    [FLEECE],
    `
    ..^^.^^..
    .^^^^^^^.
    ^^^^^^^^^
    ^^%^^^%^^
    %%%%%%%%%
    %%%%%%%%%
    .%%.%%.%.
    `,
  ),
  // A wool roll: carded wool rolled up, its spiral end towards you.
  "wool:2": art(
    [FLEECE],
    `
    ..^^^^^^^.
    .^^^^^^^^^
    %%%%^^^^^^
    %dd%%%%%%%
    %d%d%%%%%%
    %%d%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // A ball of blue yarn, its strands wound across.
  "wool:3": art(
    [DYED],
    `
    ...^^^^...
    .^^^^^^^^.
    ^^^^Q^^^^^
    ^^^Q^^^^^%
    %%Q%%%%%%%
    %%%%%Q%%%%
    %%%%Q%%%%%
    .%%%%%%%%.
    ...%%%%...
    `,
  ),
  // A bolt of blue cloth wound on a board.
  "wool:4": art(
    [DYED],
    `
    .^^^^^^^^^^.
    ^^^^^^^^^^^^
    ^^^^^^^^^^^^
    %%%%%%%%%%%%
    %Q%%%%%%%%Q%
    %%%%%%%%%%%%
    %Q%%%%%%%%Q%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  // A stack of cloth bolts, blue and red.
  "wool:5": art(
    [DYED, CLOTH],
    `
    ..^^^^^^^^^..
    .^^^^^^^^^^^.
    .%%%%%%%%%%%.
    .%Q%%%%%%%Q%.
    !!!!!!!!!!!!!
    &&&&&&&&&&&&&
    &o&&&&&&&&&o&
    &&&&&&&&&&&&&
    ^^^^^^^^^^^^^
    %%%%%%%%%%%%%
    %Q%%%%%%%%%Q%
    .%%%%%%%%%%%.
    `,
  ),
  // A tapestry: red cloth worked in gold, hanging from a rod.
  "wool:6": art(
    [CLOTH, WOOD],
    `
    !!!!!!!!!!!!!!
    &&&&&&&&&&&&&&
    .%%%%%%%%%%%%.
    .%zz%%%%%%zz%.
    .%z%%%AA%%%z%.
    .%%%%AzzA%%%%.
    .%%%AzzzzA%%%.
    .%%%%AzzA%%%%.
    .%%%%%AA%%%%%.
    .%z%%%%%%%%z%.
    .%zz%%%%%%zz%.
    .%%%%%%%%%%%%.
    .%.%.%.%.%.%..
    `,
  ),

  // ---- Peat: crumbs to cut sods and bricks, a stack, a basket and a barrow. ----
  // Peat crumbs: a few dark bits.
  "peat:0": art(
    [PEAT],
    `
    .^^..
    ^^%.^
    %%.^^
    ..^%%
    .^%%.
    `,
  ),
  // A peat clod: a dark lump, roots showing.
  "peat:1": art(
    [PEAT],
    `
    ..^^^^..
    .^^^^^^^
    ^^^^^^^^
    %%%j%%%%
    %j%%%%j%
    .%%%%%%%
    ..%%%%..
    `,
  ),
  // A sod of peat, cut with its grass still on top.
  "peat:2": art(
    [PEAT],
    `
    .=+=+=+==.
    ^^^^^^^^^^
    ^^^^^^^^^^
    %%%%%%%%%%
    %%%j%%%%%%
    %%%%%%%j%%
    .%%%%%%%%.
    `,
  ),
  // A peat brick: cut square with a spade and dried, standing on end.
  "peat:3": art(
    [PEAT],
    `
    .^^^^^^^.
    ^^^^^^^^^
    %%%%%%%%%
    %j%%%%%%%
    %%%%%j%%%
    %%%%%%%%%
    %%j%%%%%%
    %%%%%%%%%
    %%%%%%j%%
    %%%%%%%%%
    .%%%%%%%.
    `,
  ),
  // A peat stack: bricks standing side by side, more laid across them to dry.
  "peat:4": art(
    [PEAT],
    `
    ...^^^^^^^^...
    ..^^^^^^^^^^..
    ..%%%%%%%%%%..
    .^^^^0^^^0^^^.
    ^^^^^0^^^0^^^^
    %%%%%0%%%0%%%%
    %%j%%0%%j0%%%%
    %%%%%0%%%0%j%%
    %%%%%0%%%0%%%%
    %j%%%0%%%0%%%%
    %%%%%0%j%0%%%%
    .%%%%0%%%0%%%.
    `,
  ),
  // A peat basket: a deep wicker basket heaped with bricks of peat.
  "peat:5": art(
    [PEAT, WICKER],
    `
    ...^^^^.^^^^...
    ..^^^^^^^^^^^..
    .^^^%^^^^^%^^^.
    .^^^%^^^^^%^^^.
    !!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&
    &x&&x&&x&&x&&x&
    &&&&&&&&&&&&&&&
    &x&&x&&x&&x&&x&
    &&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&.
    ..&&&&&&&&&&&..
    `,
  ),
  // A peat sledge: a wooden sledge stacked high with bricks.
  "peat:6": art(
    [PEAT, WOOD],
    `
    ...^^^^^^^^^....
    ..^^^^^^^^^^^...
    ..%%%%a%%%%%%...
    .^^^^^^^^^^^^^..
    .%%%a%%%%a%%%%..
    ^^^^^^^^^^^^^^^.
    %%a%%%%a%%%%a%%.
    %%%%%%%%%%%%%%%.
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&...&....&...&&
    &&&&&&&&&&&&&&&.
    `,
  ),

  // ---- Lime: grit and limestone to blocks, a sack of quicklime, then mortar. ----
  // Lime grit: a small white heap.
  "lime:0": art(
    [LIME],
    `
    ..^..
    .^^^.
    ^^%^^
    %%%%%
    .%.%.
    `,
  ),
  // A lump of limestone, shells pressed into it.
  "lime:1": art(
    [LIME],
    `
    ..^^^...
    .^^^^^^.
    ^^^^^^^%
    ^^4^^^%%
    %%%%%%%%
    %%%%4%%%
    .%%%%%%.
    `,
  ),
  // A lime block: burnt lime, chalk white, crumbling into powder at its foot.
  "lime:2": art(
    [LIME],
    `
    .^^^^^^^...
    ^^^^^^^^^..
    %%%%%%%%%..
    %%%%%%%%%..
    %%%%%%%%%..
    %%%%%%%%%^^
    %%%%%%%%%%%
    `,
  ),
  // A lime sack: tied at the neck, white powder spilling at its foot.
  "lime:3": art(
    [SACK, LIME],
    `
    ....%%.....
    ...%..%....
    ....%%.....
    ..%%%%%%...
    .%%%%%%%%..
    %%%%%%%%%%.
    %%%%%%%%%%.
    %%%%%%%%%%.
    %%%%%%%%%%!
    .%%%%%%%%&&
    `,
  ),
  // A mortar pail: a deep wooden pail of mortar, an iron handle arched over it.
  "lime:4": art(
    [WOOD, LIME],
    `
    ...0000000...
    ..0.......0..
    .0.........0.
    %%%%%%%%%%%%%
    %!!!!!!!!!!!%
    .%%%%%%%%%%%.
    .%%%%%%%%%%%.
    ..%%%%%%%%%..
    ..%%%%%%%%%..
    ...%%%%%%%...
    `,
  ),
  // A mortar tub: a round tub bound with hoops, full of grey mortar.
  "lime:5": art(
    [WOOD, LIME],
    `
    .%%%%%%%%%%%.
    %!!!!!!!!!!!%
    %!!!!!!!!!!!%
    .%%%%%%%%%%%.
    .00000000000.
    .%%%%%%%%%%%.
    .%%%%%%%%%%%.
    .00000000000.
    ..%%%%%%%%%..
    ..%%%%%%%%%..
    `,
  ),
  // A mortar trough: a long trough on legs, a trowel stuck in the mortar.
  "lime:6": art(
    [WOOD, LIME, STEEL],
    `
    .........@......
    ........@@......
    .......@@.......
    %%%%%%%@%%%%%%%%
    %!!!!!!@!!!!!!!%
    %!!!!!!!!!!!!!!%
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    .%%..........%%.
    .%%..........%%.
    `,
  ),

  // ---- Window: glass held in lead cames, then stained glass and a rose window. ----
  // A pane chip: one diamond of glass in its lead.
  "window:0": art(
    [LEAD, WIN_GLASS],
    `
    ..%..
    .%&%.
    %&&&%
    %&&&%
    .%&%.
    ..%..
    `,
  ),
  // A diamond pane: one diamond of blue glass in its lead.
  "window:1": art(
    [LEAD, WIN_GLASS],
    `
    ....%....
    ...%T%...
    ..%TTT%..
    .%TWUTT%.
    %TTUUUTT%
    .%TTUTT%.
    ..%TTT%..
    ...%T%...
    ....%....
    `,
  ),
  // A leaded pane: diamonds of glass held in a square of lead.
  "window:2": art(
    [LEAD, WIN_GLASS],
    `
    %%%%%%%%%%
    %%%&%%&%%%
    %%%&%%&%%%
    %&&%&&%&&%
    %%%&%%&%%%
    %%%&%%&%%%
    %&&%&&%&&%
    %%%&%%&%%%
    %%%&%%&%%%
    %%%%%%%%%%
    `,
  ),
  // A lattice window: a tall arched window of diamond panes.
  "window:3": art(
    [LEAD, WIN_GLASS],
    `
    ...%%%%%...
    .%%&%%&%%%.
    %%%&%%&%%&%
    %&&%&&%&&%%
    %%%&%%&%%&%
    %%%&%%&%%&%
    %&&%&&%&&%%
    %%%&%%&%%&%
    %%%&%%&%%&%
    %&&%&&%&&%%
    %%%&%%&%%&%
    %%%&%%&%%&%
    %%%%%%%%%%%
    `,
  ),
  // A stained pane: a saint in a red robe under a golden halo, on blue glass.
  "window:4": art(
    [LEAD, WIN_GLASS],
    `
    %%%%%%%%%%%%
    %UUUUzzUUUU%
    %UUUzBBzUUU%
    %UUUzBBzUUU%
    %UUUUzzUUUU%
    %UUUrrrrUUU%
    %UUrrrrrrUU%
    %UUrrrrrrUU%
    %UUrrrrrrUU%
    %UUrrrrrrUU%
    %GGGGGGGGGG%
    %GGGGGGGGGG%
    %%%%%%%%%%%%
    `,
  ),
  // A stained window, tall and arched.
  "window:5": art(
    [LEAD, WIN_GLASS],
    `
    ....%%%%....
    ..%%UUUU%%..
    .%UUU%%UUU%.
    .%UU%zz%UU%.
    %UUU%zz%UUU%
    %%%%%%%%%%%%
    %rr%GGGG%rr%
    %rr%GzzG%rr%
    %rr%GzzG%rr%
    %rr%GGGG%rr%
    %%%%%%%%%%%%
    %zz%rrrr%zz%
    %zz%rrrr%zz%
    %%%%%%%%%%%%
    `,
  ),
  // A rose window: rings of coloured glass round a gold heart.
  "window:6": art(
    [LEAD, WIN_GLASS],
    `
    .....%%%%%.....
    ...%%rrrrr%%...
    ..%rr%zzz%rr%..
    .%rr%UUUUU%rr%.
    .%r%UU%%%UU%r%.
    %rr%U%GGG%U%rr%
    %rz%U%GzG%U%zr%
    %rz%%%zzz%%%zr%
    %rz%U%GzG%U%zr%
    %rr%U%GGG%U%rr%
    .%r%UU%%%UU%r%.
    .%rr%UUUUU%rr%.
    ..%rr%zzz%rr%..
    ...%%rrrrr%%...
    .....%%%%%.....
    `,
  ),

  // ---- Clockwork: a steel pinion to wheels, a foliot, a dial, a movement and an astrolabe. ----
  // A pinion: a small steel wheel with few teeth.
  "clockwork:0": art(
    [STEEL],
    `
    .^.^.
    ^^^^^
    .^0^.
    ^%%%^
    .%.%.
    `,
  ),
  // A crown wheel: brass, its teeth standing up round its rim.
  "clockwork:1": art(
    [BRONZE],
    `
    ^.^.^.^.
    ^^^^^^^^
    ^^^^^^^^
    ^^0000^^
    %%%%%%%%
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  // An escapement: a crown wheel on a steel verge.
  "clockwork:2": art(
    [BRONZE, STEEL],
    `
    ....&.....
    .^.^&^.^..
    .^^^&^^^..
    ^^^^&^^^^.
    ^^00&00^^^
    %%%%&%%%%%
    %%%%&%%%%%
    .%%%&%%%%.
    ....&.....
    `,
  ),
  // A foliot: a swinging bar with a weight at each end on an upright spindle.
  "clockwork:3": art(
    [BRONZE, STEEL],
    `
    %%%......%%%
    %%%&&&&&&%%%
    %%%&&&&&&%%%
    .....&&.....
    .....&&.....
    .....&&.....
    ...^^^^^^...
    ..^^^^^^^^..
    ..%%%%%%%%..
    ...%%%%%%...
    `,
  ),
  // A clock dial: a gilded face in a brass ring, one hand.
  "clockwork:4": art(
    [BRONZE],
    `
    ....^^^^....
    ..^^BBBB^^..
    .^BBBBBBBB^.
    .^BB0BBBBB^.
    ^BBBB0BBBBB^
    ^BBBBB00000^
    %BBBBBBBBBB%
    %BBBBBBBBBB%
    .%BBBBBBBB%.
    .%BB0BB0BB%.
    ..%%BBBB%%..
    ....%%%%....
    `,
  ),
  // A clock movement: brass wheels in a steel frame.
  "clockwork:5": art(
    [BRONZE, STEEL],
    `
    !!!!!!!!!!!!!
    &&&&&&&&&&&&&
    &.^.^.&.^.^.&
    &^^^^^&^^^^^&
    &^^0^^&^0^^^&
    &%%%%%&%%%%%&
    &.%.%..^.^..&
    &.....^^^^..&
    &.....^^0^^.&
    &.....%%%%%.&
    &&&&&&&&&&&&&
    &...........&
    `,
  ),
  // An astrolabe: a bronze disc, its star map cut through, hung from a ring.
  "clockwork:6": art(
    [BRONZE, STEEL],
    `
    ......&&&......
    .....&...&.....
    ......&&&......
    ....^^^^^^^....
    ..^^%%%%%%%^^..
    .^%%%0%%%0%%%^.
    .^%%00%%%%%0%^.
    ^%%%%0%0%0%%%%^
    ^%%%%%%0%%%%%%^
    %%%%0%0%0%%%%%%
    %%%%%%%%0%%%%%%
    .%%%0%%%%%0%%%.
    .%%%%0%%%0%%%%.
    ..%%%%%%%%%%%..
    ....%%%%%%%....
    `,
  ),

  // ---- Plate: a rivet to strips and plates, a drum, a kettle and a cauldron. ----
  // A rivet: a domed head on a short shank.
  "plate:0": art(
    [PLATE],
    `
    .^^^.
    ^^^^^
    %%%%%
    .%%%.
    ..%..
    ..%..
    `,
  ),
  // An iron strip: a long thin band, gently bent.
  "plate:1": art(
    [PLATE],
    `
    ...........^^^
    .......^^^^^^%
    ...^^^^^^^%%%.
    ^^^^^^%%%%%...
    %%%%%%%.......
    `,
  ),
  // An iron plate: a square sheet lying flat, seen from above.
  "plate:2": art(
    [PLATE],
    `
    ....^^^^^^^^^..
    ...^^^^^^^^^^^.
    ..^^^^^^^^^^^^^
    .^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^..
    %%%%%%%%%%%%%..
    .%%%%%%%%%%%...
    `,
  ),
  // Riveted plates: two sheets overlapping, a row of bright rivets down the seam.
  "plate:3": art(
    [PLATE],
    `
    ....^^^^^^^^^^.
    ...^^^^^4^^^^^^
    ..^^^^^^^^^^^^^
    .^^^^^^4^^^^^^.
    ^^^^^^^^^^^^^^.
    %%%%%%4%%%%%%..
    ^^^^^^^^^^^^^..
    %%%%%%%%%%%%%..
    .%%%%%%%%%%%...
    `,
  ),
  // An iron drum: a riveted barrel of plate, two hoops round it.
  "plate:4": art(
    [PLATE],
    `
    ..^^^^^^^^^^^..
    .^^^^^^^^^^^^^.
    ^^^000000000^^^
    %^^^^^^^^^^^^^%
    %%%%%%%%%%%%%%%
    %4%%%%%%%%%%4%%
    222222222222222
    %%%%%%%%%%%%%%%
    %4%%%%%%%%%%4%%
    222222222222222
    .%%%%%%%%%%%%%.
    `,
  ),
  // A kettle: a round-bellied pot with a lid, a spout and a handle.
  "plate:5": art(
    [PLATE],
    `
    .......^^.......
    ......%%%%......
    ....%......%....
    ...^^^^^^^^^^...
    ..^^^^^^^^^^^^.%
    .%%%%%%%%%%%%%%.
    %%%%%%%%%%%%%%%.
    %4%%%%%%%%%%4%%.
    %%%%%%%%%%%%%%%.
    %4%%%%%%%%%%4%%.
    %%%%%%%%%%%%%%%.
    .%%%%%%%%%%%%%..
    ..%%%%%%%%%%%...
    `,
  ),
  // A cauldron on three legs, a handle arching over it, simmering over a fire.
  "plate:6": glowing(
    art(
      [PLATE, FIRE],
      `
      ...%%%%%%%%%%...
      ..%..........%..
      .%^^^^^^^^^^^^%.
      ^^^^^^^^^^^^^^^^
      ^^^GGFGGGFGGG^^^
      %%%%%%%%%%%%%%%%
      %4%%%%%%%%%%%%4%
      %%%%%%%%%%%%%%%%
      %4%%%%%%%%%%%%4%
      .%%%%%%%%%%%%%%.
      ..%%%%%%%%%%%%..
      ..%%..s&&s.%%...
      ..%..s&&&&s.%...
      `,
    ),
    "sz",
  ),
};
