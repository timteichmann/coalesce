// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Electric Age, drawn like the eras before: masks in 3/4
// view, shaded per material, top faces (^ ! ?) lit, details placed by
// hand. Each chain keeps its material from first level to last: dull black
// rubber, later under yellow oilskin, cream paper, white porcelain painted
// blue, copper, blue enamelled motors, and brown bakelite with brass.

import { BAKELITE, BRASS, CARDBOARD, CLOTH, COPPER, FIRE, MARBLE, MOTOR, OILSKIN, PAPER, PORCELAIN, RUBBER, STEEL, WOOD } from "./materials.ts";
import { art, glowing, type ItemArt } from "./mask.ts";

export const ELECTRIC_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Rubber: latex and a ball, then hose, boots and a tyre, and yellow oilskin: a coat and a dinghy. ----
  // A latex drop: thick and white, a leaf's green at its tip.
  "rubber:0": art(
    [PAPER],
    `
    ...F..
    ..^^..
    .^^^^.
    ^^^^^^
    %%%%%%
    .%%%%.
    `,
  ),
  // A rubber ball, a red stripe down its side.
  "rubber:1": art(
    [RUBBER],
    `
    ...^^^...
    .^^^^s^^.
    .^^^^^ss^
    ^^^^^^^rs
    ^^^^^^^rr
    %%%%%%%rr
    %%%%%%rr%
    .%%%%rr%.
    ...%%%...
    `,
  ),
  // A rubber hose, coiled, a brass nozzle at its end.
  "rubber:2": art(
    [RUBBER, BRASS],
    `
    ...^^^^^....
    .^^^^^^^^^..
    ^^^^%%%^^^^.
    ^^%.....%^^.
    %^^^%%%^^^%.
    %%%^^^^^%%%.
    ^^%%%%%%%^^.
    %^^^%%%^^^%.
    .%%^^^^^%%%&
    ...%%%%%..&&
    `,
  ),
  // Rubber boots, a pair, red soles and a lining turned over.
  "rubber:3": art(
    [RUBBER, CLOTH],
    `
    !!!!!..!!!!!.
    %%%%%..%%%%%.
    %%%%%..%%%%%.
    %%5%%..%%5%%.
    %%5%%..%%5%%.
    %%%%%..%%%%%.
    %%%%%%.%%%%%%
    %%%%%%%%%%%%%
    %%%%%%%%%%%%%
    &&&&&&&&&&&&&
    `,
  ),
  // A bicycle tyre on its rim, thin spokes to a hub.
  "rubber:4": art(
    [RUBBER, STEEL],
    `
    ....^^^^^^....
    ..^^^^^^^^^^..
    .^^^&&&&&&^^^.
    .^^&..5..5&^^.
    ^^&5..5.5..&^^
    ^%&.5.55...&%^
    ^%&..5&&555&%^
    %%&555&&5..&%%
    %%&...55.5.&%%
    %%&..5.5..5&%%
    .%%&5..5..&%%.
    .%%%&&&&&&%%%.
    ..%%%%%%%%%%..
    ....%%%%%%....
    `,
  ),
  // A raincoat: yellow oilskin with a hood, black buttons and boots' rubber at the hem.
  "rubber:5": art(
    [OILSKIN, RUBBER],
    `
    .....^^^^^.....
    ....^^000^^....
    ....^00000^....
    ..^^%%000%%^^..
    .^^^%%%0%%%^^^.
    ^^^%%%%0%%%%^^^
    ^%%%%%%y%0%%%%%
    %%%.%%%y%%%.%%%
    %%%.%%%y%0%.%%%
    %%%.%%%y%%%.%%%
    &&&.%%%y%0%.&&&
    ....%%%y%%%....
    ...%%%%y%%%%...
    ...%%%%y%%%%...
    ...&&&&&&&&&...
    `,
  ),
  // A rubber dinghy: a fat yellow tube round a dark floor and a seat, an oar over its side.
  "rubber:6": art(
    [OILSKIN, RUBBER, WOOD],
    `
    ...........@@...
    ...........@@...
    ..........@@....
    .^^.......@@..^^
    ^^^^^....@@.^^^^
    ^%%^^^^^^@@^^^^%
    %%%&&&&&@@&&^^%%
    %%&&&@@@@@@&&%%%
    %%%&&&&@@&&&%%%%
    ^^^^^^^@@^^^^^%.
    %%%%%%@@%%%%%%%.
    %rrrrr@@rrrrrr%.
    .%%%%@@@%%%%%%..
    ..%%@@@@%%%%%...
    ....@@@.........
    `,
  ),

  // ---- Paper: pulp and a sheet, then an envelope, a newspaper, a box, a reel and a lantern. ----
  // Paper pulp: a wet grey-white clump.
  "paper:0": art(
    [PAPER],
    `
    ..^^..
    .^^^^^
    ^^%^^^
    %%^%%^
    %%%%%%
    .%%%.%
    `,
  ),
  // A paper sheet, written on, a corner folded over.
  "paper:1": art(
    [PAPER],
    `
    .^^^^^^^..
    .^^^^^^cc.
    .^3333^cec
    .^^^^^^^^^
    .^33333^^.
    .^^^^^^^^.
    ^^3333^^^.
    ^^^^^^^^^.
    ^^^^^^^^..
    `,
  ),
  // An envelope with a red seal and a blue stamp.
  "paper:2": art(
    [PAPER],
    `
    ^^^^^^^^^^^^
    ^d^^^^^^^^d^
    ^^d^^^^^^d^^
    %^^d^^^^d^^%
    %%^^drrd^^%%
    %%%%rsrr%%%%
    %%%%rrrr%%%%
    %%%d%rr%d%%%
    %%d%%%%%%d%%
    `,
  ),
  // A newspaper, folded, its title in black over a picture and columns.
  "paper:3": art(
    [PAPER],
    `
    ..^^^^^^^^^^.
    .^00^000^00^^
    .^00^0^0^00^^
    .^^^^^^^^^^^^
    .^4444^222^^^
    .^4224^^^^^%%
    .^4244^222^%%
    .^4444^^^^^%%
    .^^^^^^222^%%
    .^2222^^^^^%%
    .%%%%%%%%%%%.
    `,
  ),
  // A cardboard box, taped shut, a label on its side.
  "paper:4": art(
    [CARDBOARD, PAPER],
    `
    ...^^^^^BB^^^.
    ..^^^^^BB^^^^^
    .^^^^^BB^^^^^%
    ^^^^^BB^^^^^%%
    %%%%%AA%%%%%%%
    %%%%%AA%%%%%%%
    %%%%%AA%%%%%%%
    %&&&&%%%%%%%%%
    %&22&%%%%%%%%%
    %&&&&%%%%%%%%.
    %%%%%%%%%%%%..
    %%%%%%%%%%%...
    `,
  ),
  // A paper reel: a great roll lying on its side, its end hanging off, a wooden core.
  "paper:5": art(
    [PAPER, WOOD],
    `
    ....^^^^^^^^^^.
    ..^^^^^^^^^^^^^
    .^^%%%%^^^^^^^^
    .^%%dd%%%^^^^^^
    ^%%d%%d%%%^^^^^
    ^%d%&&%d%%%%%%%
    %%d%&0&%d%%%%%%
    %%d%&&%d%%%%%%%
    %%%d%%d%%%%%%%%
    .%%%dd%%%%%%%%%
    .%%%%%%%%%%%%%.
    ..%%%%%%.^^^^^^
    .........%%%%%%
    .........^^^^^.
    `,
  ),
  // A paper lantern: red paper over bamboo rings, glowing, brass at its top and foot.
  "paper:6": glowing(
    art(
      [CLOTH, BRASS, FIRE],
      `
      .......&&.......
      .....&&&&&&.....
      ...^^^^^^^^^^...
      ..qqqqqqqqqqqq..
      .^^^^sttttt^^^^.
      .qqqqqrrrrqqqqq.
      ^^^sttAAAAtts^^^
      qqqqrrzzzzrrqqqq
      %%sttABBBBAtts%%
      qqqqrrzzzzrrqqqq
      %%%sttAAAAtts%%%
      .qqqqqrrrrqqqqq.
      .%%%%stttts%%%%.
      ...qqqqqqqqqq...
      .....&&&&&&.....
      ......A..A......
      `,
    ),
    "tAB",
  ),

  // ---- Porcelain: kaolin and a teacup, then an insulator, vase, teapot, washbasin and a tiled stove. ----
  // A kaolin lump: chalky white, broken square.
  "porcelain:0": art(
    [PORCELAIN],
    `
    ..^^^.
    .^^^^^
    ^^^^%%
    %%%%%%
    %%%%%.
    `,
  ),
  // A teacup on its saucer, a blue rim.
  "porcelain:1": art(
    [PORCELAIN],
    `
    ..TTTTTT...
    .TiiiiiiT..
    .TTjjjjTT%.
    .%%TTTT%%.%
    .%%%%%%%%.%
    .%%S%%S%%%.
    ..%%SS%%...
    ^^^%%%%^^^.
    %%%%%%%%%%.
    ..%%%%%%...
    `,
  ),
  // An insulator: three white skirts one over another, on a steel pin.
  "porcelain:2": art(
    [PORCELAIN, STEEL],
    `
    ....^^^^....
    ...^^^^^^...
    ...%%%%%%...
    ....%%%%....
    ..^^^^^^^^..
    .%%%%%%%%%%.
    ...%%%%%%...
    .^^^^^^^^^^.
    %%%%%%%%%%%%
    ....&&&&....
    .....&&.....
    .....&&.....
    `,
  ),
  // A porcelain vase: a narrow neck, blue flowers on its belly.
  "porcelain:3": art(
    [PORCELAIN],
    `
    ...^^^^^^...
    ...TTTTTT...
    ....%%%%....
    ....%%%%....
    ...%TTTT%...
    ..^%%%%%%%..
    .^%%S%%S%%%.
    ^%%STS%TT%%%
    ^%SSTSSTSS%%
    %%%%S%%S%%%%
    %%%%%G%G%%%%
    .%%%%%G%%%%.
    ..TTTTTTTT..
    ...%%%%%%...
    `,
  ),
  // A teapot: round-bellied, a blue lid and a spray of flowers.
  "porcelain:4": art(
    [PORCELAIN, MOTOR],
    `
    ......&&......
    .....!!!!.....
    ...!!!!!!!!...
    .....%%%%..%%.
    %%.^^^^^^^%%%%
    %%^^^^^^^^^%.%
    .%%^%%S%S%%%.%
    .%%%%S%TS%%%.%
    ..%%%%STS%%%%%
    ..%%%%%G%%%%%.
    ..%%%%%G%%%%..
    ...%%%%%%%%...
    ...TTTTTTTT...
    `,
  ),
  // A washbasin on its pedestal, two brass taps.
  "porcelain:5": art(
    [PORCELAIN, BRASS],
    `
    ...&.......&...
    ..&&&.&&&.&&&..
    ...&..&.&..&...
    .^^^^^&^^^^^^^.
    ^^^εεεεεεεεε^^^
    ^^εεεUUVUUεεε^^
    ^^^εεUVVUUεε^^^
    %%^^^^^^^^^^^%%
    %%%%%%%%%%%%%%%
    .%TTTTTTTTTTT%.
    ..%%%%%%%%%%%..
    .....%%%%%.....
    .....%%%%%.....
    .....%%%%%.....
    ....%%%%%%%....
    `,
  ),
  // A tiled stove: white tiles painted blue, a brass door with the fire behind it.
  "porcelain:6": glowing(
    art(
      [PORCELAIN, BRASS, FIRE],
      `
      ..TT^^TTTT^^TT..
      .^^^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^^^
      TTTTTTTTTTTTTTTT
      .%%%%ζ%%%%ζ%%%%.
      .%SS%ζ%SS%ζ%SS%.
      .%SS%ζ%SS%ζ%SS%.
      .ζζζζζζζζζζζζζζ.
      .%%%&&&&&&&&%%%.
      .%S%&srrrrs&%S%.
      .%S%&stssts&%S%.
      .%%%&sBttBs&%%%.
      .ζζζ&&&&&&&&ζζζ.
      .%SS%ζ%SS%ζ%SS%.
      TTTTTTTTTTTTTTTT
      %%%%%%%%%%%%%%%%
      `,
    ),
    "stB",
  ),

  // ---- Wire: copper, wound: a wire, coil and cable, a magnet, a reel, a transformer and a Tesla coil. ----
  // Copper wire: one bright length, bent.
  "wire:0": art(
    [COPPER],
    `
    lmh...
    hklmh.
    ..hklm
    .hlmkh
    hmlh..
    hkkjjk
    .hhhh.
    `,
  ),
  // A wire coil: a ring of copper wound tight, its end sticking out.
  "wire:1": art(
    [COPPER],
    `
    ...^^^^...
    .^^^^^^^^.
    ^^^i^^i^^^
    ^^%....%^^
    ^i%....%i^
    %%%....%%%
    %i%%..%%i%
    .%%%ii%%%.
    ...%%%%.%%
    `,
  ),
  // A cable: three copper strands out of a black sleeve.
  "wire:2": art(
    [COPPER, RUBBER],
    `
    ........%%..
    .....%%.%%.%
    .....%%%%.%%
    ....!%%%%%%.
    ...!!!%%%%%%
    ..!!!!!%%%..
    .!!!!!&&....
    !!!!!&&&....
    !!!!&&&.....
    &&&&&&......
    .&&&&.......
    ..&&........
    `,
  ),
  // An electromagnet: a steel horseshoe, both legs wound with copper, red tips.
  "wire:3": art(
    [STEEL, COPPER],
    `
    ...^^^^^^^...
    .^^^^^^^^^^^.
    ^^^^^%%%^^^^^
    %%%%.....%%%%
    !!!!!...!!!!!
    &&&&&...&&&&&
    iiiii...iiiii
    &&&&&...&&&&&
    iiiii...iiiii
    &&&&&...&&&&&
    .rrr.....rrr.
    .rrr.....rrr.
    `,
  ),
  // A cable reel: black cable on a wooden drum, copper showing at its end.
  "wire:4": art(
    [WOOD, RUBBER, COPPER],
    `
    ..^^^.....^^^.
    .^^^^^!!!^^^^^
    .^%%%^!!!^%%%^
    ^%%%%%!!!%%%%%
    ^%%%%%&&&%%%%%
    %%%h%%κκκ%%h%%
    %%hhh%&&&%hhh%
    %%%h%%κκκ%%h%%
    %%%%%%&&&%%%%%
    %%%%%%κκκ%%%%%
    .%%%%%&&&%%%%.
    .%%%%%&&&%%%%.
    ..%%%..&&@%%..
    .........@@@..
    `,
  ),
  // A transformer: a ribbed blue tank, three insulators with copper tips on top.
  "wire:5": art(
    [MOTOR, PORCELAIN, COPPER],
    `
    ..@@...@@...@@.
    ..!!...!!...!!.
    .&&&&.&&&&.&&&&
    ..&&...&&...&&.
    ..&&...&&...&&.
    ^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^
    %Q%%Q%%Q%%Q%%Q%
    %Q%%QAAAAAQ%%Q%
    %Q%%QA000AQ%%Q%
    %Q%%QAA0AAQ%%Q%
    %Q%%QA0AAAQ%%Q%
    %Q%%QAAAAAQ%%Q%
    %%%%%%%%%%%%%%%
    .00.........00.
    `,
  ),
  // A Tesla coil: a tall copper winding under a steel ring, sparks leaping off it.
  "wire:6": glowing(
    art(
      [COPPER, STEEL, WOOD],
      `
      V......*......V.
      .W*...W......W..
      ..!!!!!!!!!!!!.*
      *!!!!!!!!!!!!!!.
      .&&&&&&&&&&&&&&.
      .W&&&&&&&&&&&&W.
      V....%%%%%%....*
      .....iiiiii.....
      ....%%%%%%%%....
      ....iiiiiiii....
      ....%%%%%%%%....
      ....iiiiiiii....
      ...^%%%%%%%%^...
      ..%%iiiiiiii%%..
      ????????????????
      @@@@@@@@@@@@@@@@
      `,
    ),
    "VW*",
  ),

  // ---- Motors: a commutator and rotor to a blue motor, then what it drives: fan, drill, winch and tram. ----
  // A commutator: a short copper drum in segments, on a shaft.
  "motor:0": art(
    [COPPER, STEEL],
    `
    ..^^^^.
    .^^&&^^
    .%i%i%%
    .%i%i%%
    .%i%i%%
    ..%%%%.
    `,
  ),
  // A rotor: copper windings in a steel core, a shaft through it.
  "motor:1": art(
    [STEEL, COPPER],
    `
    ....!!!!...
    ...^^^^^^..
    ..!^^^^^^!.
    .%&%%i%%&&.
    %%&%i%%i&%%
    .%&%%i%%&&.
    ..&%i%%i&..
    ...%%%%%%..
    ....&&&&...
    `,
  ),
  // An electric motor: a finned blue drum between two steel ends, bolted to its bed, the shaft out to the right.
  "motor:2": art(
    [MOTOR, BRASS, STEEL],
    `
    ......!!......
    .@^^^^^^^^@...
    @@^^^^^^^^@@..
    @@RRRRRRRR@@..
    @@%%%%%%%%@@&&
    @@RRRRRRRR@@&&
    @@%%%%%%%%@@..
    @@RRRRRRRR@@..
    .@%%%%%%%%@...
    &&&&&&&&&&&&..
    &00&&&&&&00&..
    `,
  ),
  // An electric fan: brass blades in a round cage, on a blue foot.
  "motor:3": art(
    [MOTOR, BRASS, STEEL],
    `
    ....@@@@@@....
    ..@@..&&..@@..
    .@...&&&....@.
    .@...&&&.&&.@.
    @..&..&&&&&&.@
    @.&&&&00&&&..@
    @.&&&&00.....@
    @..&&.&&&....@
    .@....&&&...@.
    .@@...&&...@@.
    ...@@@@@@@@...
    ......%%......
    ...^^^^^^^^...
    ..%%%%%%%%%%..
    `,
  ),
  // A power drill: a blue body and grip, a steel chuck and a twisted bit.
  "motor:4": art(
    [MOTOR, STEEL, RUBBER],
    `
    .^^^^^^^^......
    ^^^^^^^^^&&....
    ^R^R^^^^^&&&...
    %R%R%%%%%&&&&&5
    %R%R%%%%%&&&3&&
    %%%%%%%%%&&&...
    .%%%%%%%%&&....
    ..%%%%.rr......
    ..%%%%.r.......
    .@@@@@.........
    .@@@@@.........
    .@@@@@.........
    @@@@@@.........
    @@@@@@@........
    `,
  ),
  // A lift winch: a blue motor turning a drum of steel rope, a brass hook hanging from it.
  "motor:5": art(
    [MOTOR, STEEL, BRASS],
    `
    !!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&
    .&&.........&&.
    ^^^^^^.!!!!!!&&
    ^^^^^^^&&&&&&&&
    %R%R%R%αααααα&&
    %%%%%%%&&&&&&&&
    %R%R%R%αααααα&&
    %%%%%%%&&&&&&&&
    %%%%%%.&&&&&&&&
    .&&......5..&&.
    .........5.....
    ........@@@....
    ..........@@...
    .......@..@@...
    .......@@@@....
    `,
  ),
  // An electric tram: blue and cream, its windows lit, a pole up to the wire.
  "motor:6": glowing(
    art(
      [MOTOR, PAPER, STEEL],
      `
      0000000000000000
      ......22........
      .......22.......
      ..!!!!!!!!!!!!..
      .!!!!!!!!!!!!!!.
      RRRRRRRRRRRRRRRR
      RAAARAAARAAARAAR
      RABARABARABARABR
      RAAARAAARAAARAAR
      RRRRRRRRRRRRRRRR
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%BB
      zzzzzzzzzzzzzzzz
      %%%%%%%%%%%%%%%%
      .@@@@......@@@@.
      .@00@......@00@.
      `,
    ),
    "AB",
  ),

  // ---- Switches: a button and switch, a fuse box and key, then telephone, radio and switchboard. ----
  // A push button: brass, in a round bakelite foot.
  "switch:0": art(
    [BAKELITE, BRASS],
    `
    ...!!..
    ..!!!!.
    ^^&&&&^
    ^^^&&^^
    %%%%%%%
    .%%%%%.
    `,
  ),
  // A light switch: a brass toggle in a square bakelite plate.
  "switch:1": art(
    [BAKELITE, BRASS],
    `
    .^^^^^^^^^.
    ^^^^^^^^^^^
    ^^^!!!!^^^^
    ^^^!&&&^^^^
    ^^^!&&&^^^^
    %%%0000%%%%
    %%%&&&&%%%%
    %%%&&&&%%%%
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A fuse box: a marble board in a brown case, three glass fuses with copper caps.
  "switch:2": art(
    [BAKELITE, MARBLE, COPPER],
    `
    ^^^^^^^^^^^^
    ^&&&&&&&&&&%
    %&@@&@@&@@&%
    %&WW&WW&WW&%
    %&VV&VV&VV&%
    %&WW&WW&WW&%
    %&@@&@@&@@&%
    %&&&&&&&&&&%
    %&rr&&&&GG&%
    %&&&&&&&&&&%
    %%%%%%%%%%%%
    `,
  ),
  // A telegraph key: a brass arm on a post, a black knob, on a bakelite board.
  "switch:3": art(
    [BAKELITE, BRASS],
    `
    ...........000
    ..........0220
    .....&&...0000
    ....!!!!!!!00.
    .&&!!!!!!&&&..
    .&&&&&&&&&&...
    ..&..&&...&...
    ..&.&&&&..&...
    ^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%
    %%%%%%%%%%%%%%
    `,
  ),
  // A telephone: a tall brown stand with a brass mouthpiece, the receiver on its hook.
  "switch:4": art(
    [BAKELITE, BRASS, RUBBER],
    `
    @@..^^^^^^....
    @@@.^&&&&&&...
    @@@^^&0000&&..
    .@@&&&0000&&..
    .@@.^&0000&&..
    .@@.^%&&&&&...
    @@@..%%%%.....
    @@@...&&......
    @@....%%......
    .2....%%......
    .2....%%......
    ..2.^^^^^^....
    ..2^^^&&^^^...
    ...%%%%%%%%...
    ..%%%%%%%%%%..
    `,
  ),
  // A radio set: an arched brown case, a cloth speaker, a lit dial and two knobs.
  "switch:5": glowing(
    art(
      [WOOD, BAKELITE, BRASS],
      `
      .....^^^^^.....
      ...^^^^^^^^^...
      ..^^^&&&&&^^^..
      .^^%&z&z&z&%^^.
      .^%&z&z&z&z&%^.
      ^%%&&z&z&z&&%%^
      ^%%&z&z&z&z&%%%
      %%%%&z&z&z&%%%%
      %%%%%%%%%%%%%%%
      %%%AABBBBBAA%%%
      %%%AA0AAAAAA%%%
      %%%%%%%%%%%%%%%
      %%@@%%%%%%%@@%%
      %%@@%%%%%%%@@%%
      &&&&&&&&&&&&&&&
      `,
    ),
    "AB",
  ),
  // A switchboard: rows of brass sockets and lit lamps, cords plugged across, a desk below.
  "switch:6": glowing(
    art(
      [BAKELITE, BRASS, WOOD],
      `
      ????????????????
      ^^^^^^^^^^^^^^^^
      %B%s%B%B%s%B%B%%
      %%%%%%%%%%%%%%%%
      %&%&%&%&%&%&%&%%
      %%%%%r%%%%%%%%%%
      %&%&%r&%&%T%&%&%
      %%%%%r%%%%T%%%%%
      %%%A%%rr%T%%A%%%
      %%%A%%%%rT%%A%%%
      %%%%A%%%%%rA%%%%
      ????????????????
      @@&@@&@@&@@&@@&@
      @@@@@@@@@@@@@@@@
      %%%..........%%%
      %%%..........%%%
      `,
    ),
    "Bs",
  ),
};
