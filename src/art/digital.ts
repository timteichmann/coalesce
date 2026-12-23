// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Digital Age, drawn like the eras before: masks in 3/4
// view, shaded per material, top faces (^ ! ?) lit, details placed by
// hand. Each chain keeps its material from first level to last: icy quartz
// and dark blue silicon, black casings with amber, green glowing uranium
// in yellow and steel, green boards with gold contacts, beige computers
// with lit screens, and white drones trimmed in teal.

import { AMBER, BOARD, CASING, COACHWORK, CONSOLE, HAZARD, MOTOR, OIL, PITCH, QUARTZ, SOLAR, STEEL, URANIUM } from "./materials.ts";
import { art, glowing, type ItemArt } from "./mask.ts";

export const DIGITAL_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Silicon: white sand and quartz, then dark blue and shining. ----
  // Silica sand: a small pale heap with a sparkle.
  "silicon:0": art(
    [QUARTZ],
    `
    ...^^...
    ..^^^^..
    .^^V^^^.
    ^^^^^V^^
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  // A quartz crystal: a tall point, two small ones at its foot.
  "silicon:1": art(
    [QUARTZ],
    `
    ....^.....
    ...^^%....
    ...^^%....
    ..^^^%%...
    ..^^^%%.^.
    ^.^^^%%^^%
    ^%^^^%%^^%
    ^%^^^%%^^%
    ^%^^^%%^^%
    %%%%%%%%%%
    `,
  ),
  // A silicon lump: dark, broken along flat, shining faces.
  "silicon:2": art(
    [SOLAR],
    `
    ...^^^^^...
    .^^^^V^^^^.
    ^^^^V^^^^^^
    ^^^V%^^^%%%
    %^^%%%^%%%%
    %%%%%%T%%%%
    %%T%%%%T%%%
    %T%%%%%%%%.
    .%%%%%%%%..
    `,
  ),
  // A silicon ingot: one grown crystal, round, drawn to a point on top.
  "silicon:3": art(
    [SOLAR],
    `
    ....^^....
    ...^^^^...
    ..^^^^^^..
    .^^^^^^^^.
    ^^^^^^^^^^
    ^^^^^^^^^^
    %%%%%%%%%%
    %%V%%%%%%%
    %%V%%%%%%%
    %%V%%%%%%%
    SSSSSSSSSS
    %%V%%%%%%%
    %%V%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // A silicon wafer: a round slice, its chips shining in every colour.
  "silicon:4": art(
    [SOLAR],
    `
    ....%%%%%%....
    ..%UU%88%NN%..
    .%%UU%88%NN%%.
    .%%%%%%%%%%%%.
    %88%NN%OO%VV%%
    %88%NN%OO%VV%%
    %%%%%%%%%%%%%%
    %NN%OO%VV%99%%
    %NN%OO%VV%99%%
    %%%%%%%%%%%%%%
    .%VV%99%UU%%%.
    .%VV%99%UU%%%.
    ..%%%%%%%%%%..
    ....%%%%%%....
    `,
  ),
  // A fibre lamp: a spray of glass threads, light at their ends, on a dark foot.
  "silicon:5": glowing(
    art(
      [QUARTZ, SOLAR],
      `
      ....9..#..9..9..
      .9..%..%..%.%...
      ..%.%%.%.%%%..9.
      9..%%%%%%%%%.%..
      .%%.%%%%%%%%%..#
      ..%%%%%%%%%%%%%.
      #%%%%%%%%%%%%%..
      .%%%%%%%%%%%%%%9
      9%.%%%%%%%%%%.%.
      .%.%%%%%%%%%%.%.
      9..%.%%%%%%.%..9
      ...9..%%%%..9...
      ......!!!!......
      .....!!!!!!.....
      .....&&&&&&.....
      ....&&&&&&&&....
      `,
    ),
    "9#",
  ),
  // A solar panel: rows of blue cells in a bright frame, tilted on two feet.
  "silicon:6": art(
    [SOLAR, STEEL],
    `
    ..ηηηηηηηηηηηη..
    ..η^^^η^^η^^^η..
    .ηη^V^η^^η^V^ηη.
    .η^^^^η^^η^^^^η.
    .ηηηηηηηηηηηηηη.
    .η^^^^η^^η^^^^η.
    .η%V%%η%%η%V%%η.
    ηη%%%%η%%η%%%%ηη
    ηηηηηηηηηηηηηηηη
    η%%%%%η%%η%%%%%η
    η%V%%%η%%η%V%%%η
    η%%%%%η%%η%%%%%η
    ηηηηηηηηηηηηηηηη
    ...&&......&&...
    ...&&......&&...
    ..&&&&....&&&&..
    `,
  ),

  // ---- Rare earths: amber crystals, then black casings with amber on them. ----
  // Monazite: a cluster of short amber crystals.
  "rareearth:0": art(
    [AMBER],
    `
    ....^..
    .^..^%.
    ^^%^^%.
    ^^%^^%^
    ^%%^%%%
    %%%%%%%
    %%.%%.%
    `,
  ),
  // A magnet: a horseshoe, its two ends bright steel.
  "rareearth:1": art(
    [AMBER, STEEL],
    `
    ..^^^^^^..
    .^^^^^^^^.
    ^^^%%%%^^^
    ^^%....%^^
    %%%....%%%
    %%%....%%%
    %%%....%%%
    &&&....&&&
    &&&....&&&
    `,
  ),
  // Headphones: a black band, amber cushions.
  "rareearth:2": art(
    [OIL, AMBER],
    `
    ...^^^^^^...
    .^^^^^^^^^^.
    .^^......^^.
    ^^........^^
    %%........%%
    %%........%%
    %&&......&&%
    %%&&....&&%%
    %%&&....&&%%
    %%&&....&&%%
    %&&......&&%
    `,
  ),
  // A loudspeaker: a small cone over a big one, amber rings round them.
  "rareearth:3": art(
    [OIL, AMBER],
    `
    .^^^^^^^^^.
    ^^^^^^^^^^^
    %%%%%%%%%%%
    %%%%&&&%%%%
    %%%&%%%&%%%
    %%%&%5%&%%%
    %%%&%%%&%%%
    %%%%&&&%%%%
    %%%&&&&&%%%
    %%&%%%%%&%%
    %%&%%5%%&%%
    %%&%555%&%%
    %%&%%5%%&%%
    %%%&&&&&%%%
    %%%%%%%%%%%
    `,
  ),
  // A camera: a big lens in an amber ring, a flash on top.
  "rareearth:4": art(
    [OIL, AMBER, STEEL],
    `
    ....??????.....
    ...??*WWV??.rr.
    .^^@@VVVV@@^^^.
    ^^^^^^^^^^^^^^^
    %%%%%&&&&&%%%%%
    %5%%&&000&&%%5%
    %%%&&01210&&%%%
    %%%&01VW210&%%%
    %%%&02V2T10&%%%
    %%%&&012T0&&%%%
    %5%%&&000&&%%5%
    %%%%%&&&&&%%%%%
    .%%%%%%%%%%%%%.
    `,
  ),
  // A laser cutter: a head under a bridge, its beam burning into a plate.
  "rareearth:5": glowing(
    art(
      [OIL, STEEL, AMBER],
      `
      .^^^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %%...@@@@@@...%%
      %%...@@@@@@...%%
      %%....&&&&....%%
      %%.....ss.....%%
      %%.....tt.....%%
      %%.....ss.....%%
      %%!!!!!tt!!!!!%%
      %%!!!!tuut!!!!%%
      !!!!!!!tt!!!!!!!
      &&&&&&&&&&&&&&&&
      %%%%%%%%%%%%%%%%
      %G%r%%%%%%@@@@%%
      %%%%%%%%%%%%%%%%
      `,
    ),
    "stuG",
  ),
  // A body scanner: a great ring, a couch sliding into it.
  "rareearth:6": art(
    [CASING, AMBER, OIL],
    `
    ....^^^^^^^^....
    ..^^^^^^^^^^^^..
    .^^^^^^^^^^^^^^.
    .%%%%&&&&&&%%%%.
    %%%&&@@@@@@&&%%%
    %%&&@@@@@@@@&&%%
    %%&@@@@@@@@@@&%%
    %%&@@@@@@@@@@&%%
    %%&@@^^^^^^@@&%%
    %%&@^^^^^^^^@&%%
    %%&&^^^^^^^^&&%%
    %%%&!!!!!!!!&%%%
    %GG%!!!!!!!!%AA%
    %%%%&&&&&&&&%%%%
    .%%%@@@@@@@@%%%.
    ....@@@@@@@@....
    `,
  ),

  // ---- Uranium: black ore, then green light in yellow and steel. ----
  // Pitchblende: a black lump, green showing in its cracks.
  "uranium:0": art(
    [PITCH],
    `
    ..^^^..
    .^^G^^^
    ^^^^^G^
    ^G^^^%%
    %%%G%%%
    .%%%%%.
    `,
  ),
  // Yellowcake: a heap of yellow powder in a steel dish.
  "uranium:1": art(
    [HAZARD, STEEL],
    `
    ....^^^....
    ...^^^^^...
    ..^^^^^^^..
    .^^^^^^^^^.
    !^^^^^^^^^!
    &&&&&&&&&&&
    .&&&&&&&&&.
    ...&&&&&...
    `,
  ),
  // Fuel pellets: three short green cylinders, one on the others.
  "uranium:2": glowing(
    art(
      [URANIUM],
      `
      ...^^^^^...
      ...^III^...
      ...%%%%%...
      ...%%%%%...
      .^^%%%%%^^.
      ^^^^^.^^^^^
      ^III^.^III^
      %%%%%.%%%%%
      %%%%%.%%%%%
      %%%%%.%%%%%
      .%%%...%%%.
      `,
    ),
    "I",
  ),
  // Fuel rods: four in a steel holder.
  "uranium:3": glowing(
    art(
      [URANIUM, STEEL],
      `
      &&.&&.&&.&&
      II.II.II.II
      %%.%%.%%.%%
      %%.%%.%%.%%
      !!!!!!!!!!!
      &&&&&&&&&&&
      %%.%%.%%.%%
      %%.%%.%%.%%
      %%.%%.%%.%%
      %%.%%.%%.%%
      !!!!!!!!!!!
      !!!!!!!!!!!
      &&&&&&&&&&&
      &&&&&&&&&&&
      `,
    ),
    "I",
  ),
  // A uranium drum: yellow, a black warning sign on it.
  "uranium:4": art(
    [HAZARD],
    `
    ...^^^^^^^...
    .^^^^^^^^^^^.
    ^^^^^^^^^^^^^
    %^^^^^^^^^^^%
    xxxxxxxxxxxxx
    %%%%%%0%%%%%%
    %%%%%000%%%%%
    %%%%00000%%%%
    %%%000B000%%%
    %%%%00000%%%%
    %%%%%000%%%%%
    %%%%%%0%%%%%%
    %%%%%%%%%%%%%
    xxxxxxxxxxxxx
    .%%%%%%%%%%%.
    `,
  ),
  // A fuel bundle: a tall square bunch of glowing rods between steel plates.
  "uranium:5": glowing(
    art(
      [URANIUM, STEEL],
      `
      .....!!!!.....
      .!!!!!!!!!!!!.
      !!!!!!!!!!!!!!
      &&&&&&&&&&&&&&
      .I0I0I00I0I0I.
      .%0%0%00%0%0%.
      .%0%0%00%0%0%.
      &&&&&&&&&&&&&&
      .%0%0%00%0%0%.
      .%0%0%00%0%0%.
      .%0%0%00%0%0%.
      &&&&&&&&&&&&&&
      .%0%0%00%0%0%.
      .%0%0%00%0%0%.
      !!!!!!!!!!!!!!
      &&&&&&&&&&&&&&
      `,
    ),
    "I",
  ),
  // A fuel cask: a thick white flask on a steel cradle, yellow ends, a green window.
  "uranium:6": glowing(
    art(
      [CASING, HAZARD, STEEL],
      `
      .!!!^^^^^^^^!!!.
      !!!!^^^^^^^^!!!!
      !!!!^^^^^^^^!!!!
      !!!!^^^^^^^^!!!!
      &&&&%%%%%%%%&&&&
      &&&&%%%00%%%&&&&
      &&&&%%0AA0%%&&&&
      &&&&%0AAAA0%&&&&
      &&&&%%0AA0%%&&&&
      &&&&%%%00%%%&&&&
      &&&&%%%%%%%%&&&&
      .&&&%HHHHHH%&&&.
      ..&&%%%%%%%%&&..
      ??????????????..
      @@@@@@@@@@@@@@@@
      @@@..........@@@
      `,
    ),
    "H",
  ),

  // ---- Circuits: black chips, then green boards with gold contacts. ----
  // A transistor: a black head on three legs.
  "circuit:0": art(
    [OIL, STEEL],
    `
    .^^^^^.
    ^^^^^^^
    %%%%%%%
    %%%%%%%
    .&.&.&.
    .&.&.&.
    .&.&.&.
    `,
  ),
  // A microchip: black, a dot at one corner, gold legs along two sides.
  "circuit:1": art(
    [OIL],
    `
    .A.A.A.A.A.
    ^^^^^^^^^^^
    ^A^^^^^^^^^
    ^^^555^^^^^
    ^^^^^^^^^^^
    %%%%%%%%%%%
    .A.A.A.A.A.
    .y.y.y.y.y.
    `,
  ),
  // A memory stick: black chips in a row on a green board.
  "circuit:2": art(
    [BOARD, OIL],
    `
    ^^^^^^^^^^^^^^
    %!!!%!!!%!!!%%
    %!!!%!!!%!!!%%
    %&&&%&&&%&&&%%
    %&&&%&&&%&&&%%
    %%%%%%%%%%%%%%
    AAAAAAA.AAAAAA
    y.y.y.y.y.y.y.
    `,
  ),
  // A circuit board: one big chip, gold traces out to its edges, lamps.
  "circuit:3": glowing(
    art(
      [BOARD, OIL],
      `
      ^^^^^^^^^^^^^^
      ^A^^A^^A^^A^^^
      ^A^^A^^A^^AAA^
      ^AA^!!!!!!^^^^
      ^^^^!!!!!!AAA^
      ^AAA!!55!!^^^^
      ^^^^!!!!!!AAA^
      ^AAA&&&&&&^^^^
      ^^^^^A^^A^^r^^
      ^^AAAA^^AA^r^^
      %%%%%%%%%%%%%%
      `,
    ),
    "r",
  ),
  // A graphics card: two fans side by side in a black shroud, gold contacts below.
  "circuit:4": art(
    [BOARD, OIL, STEEL],
    `
    @...............
    @^^^^^^^^^^^^^^^
    @!!!!!!!!!!!!!!!
    @!!555!!!!555!!!
    @&5&0&5&&5&0&5&&
    @&50A05&&50A05&&
    @&5&0&5&&5&0&5&&
    @&&555&&&&555&&&
    @&&&&&&&&&&&&&&&
    @%%%%%%%%%%%%%%%
    @%AAAAAAAAAA%%%%
    @.yyyyyyyyyy....
    `,
  ),
  // A mainboard: a chip under a silver cooler, slots, sockets, gold traces.
  "circuit:5": art(
    [BOARD, OIL, STEEL],
    `
    ^^^^^^^^^^^^^^^^
    ^!!^??????^r^U^^
    ^!!^?4?4?4^r^U^^
    ^!!^?4?4?4^r^U^^
    ^^^^?4?4?4^r^U^^
    ^A^^@@@@@@^r^U^^
    ^A^^^A^A^^^^^^^^
    ^AAA^A^AAAAAAAA^
    ^^^^^^^^^^^^^^^^
    ^ggggggggg^!!!!^
    ^^^^^^^^^^^!!!!^
    ^ggggggggg^&&&&^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    `,
  ),
  // A server rack: a tall black cupboard of drawers, rows of lamps.
  "circuit:6": glowing(
    art(
      [OIL, BOARD, STEEL],
      `
      .^^^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^^^
      %@@@@@@@@@@@@@@%
      %@GG@A@@555555@%
      %00000000000000%
      %@GG@G@@555555@%
      %00000000000000%
      %@GG@G@@555555@%
      %00000000000000%
      %@GA@G@@555555@%
      %00000000000000%
      %@GG@r@@555555@%
      %00000000000000%
      %@@@@@@@@@@@@@@%
      %%%%%%%%%%%%%%%%
      %%%..........%%%
      `,
    ),
    "GAr",
  ),

  // ---- Computers: a floppy disk, then beige cases with lit screens. ----
  // A floppy disk: blue, a steel shutter, a written label.
  "computer:0": art(
    [MOTOR, STEEL],
    `
    %%&&&&%.
    %%&&0&%%
    %%&&&&%%
    %%%%%%%%
    %gggggg%
    %g3g33g%
    %gggggg%
    `,
  ),
  // A pocket calculator: a green display over rows of keys.
  "computer:1": art(
    [CONSOLE],
    `
    ^^^^^^^^^
    %HHHHHHH%
    %HHHH2H2%
    %%%%%%%%%
    %1%1%1%r%
    %%%%%%%%%
    %1%1%1%1%
    %%%%%%%%%
    %1%1%1%1%
    %%%%%%%%%
    %1%111%y%
    .%%%%%%%.
    `,
  ),
  // A mobile phone: a stub of an aerial, a small lit screen, many keys.
  "computer:2": glowing(
    art(
      [CONSOLE, OIL],
      `
      .&.......
      .&.......
      .&^^^^^^.
      ^^^^^^^^^
      %%%%%%%%%
      %0000000%
      %0HHHHH0%
      %0HEEEH0%
      %0HHHHH0%
      %0HEEHH0%
      %0000000%
      %G%%1%%r%
      %1%%1%%1%
      %1%%1%%1%
      .%%%%%%%.
      `,
    ),
    "H",
  ),
  // A laptop: open, windows on its blue screen, keys and a touch pad.
  "computer:3": glowing(
    art(
      [CONSOLE, OIL],
      `
      .%%%%%%%%%%%%%.
      .%00000000000%.
      .%0UUUUUUUUU0%.
      .%0UWWWWUUUU0%.
      .%0UW00WUVV*0%.
      .%0UWWWWUUUU0%.
      .%0TTTTTTTTT0%.
      .%00000000000%.
      .0000000000000.
      .^3^3^3^3^3^3^.
      ^^^3^3^3^3^3^^^
      ^^^^^^ddd^^^^^^
      %%%%%%%%%%%%%%%
      `,
    ),
    "WUV",
  ),
  // A home computer: a deep screen on a case with a disk slot, a keyboard before it.
  "computer:4": glowing(
    art(
      [CONSOLE, OIL],
      `
      ..^^^^^^^^^^^..
      .^^^^^^^^^^^^^.
      .%%%%%%%%%%%%%.
      .%%000000000%%.
      .%%0EGGGEEE0%%.
      .%%0EEEEEEE0%%.
      .%%0EGGEGGE0%%.
      .%%0EEEEEEE0%%.
      .%%000000000%%.
      ..%%%%%%%%%%%..
      ^^^^^^^^^^^^^^^
      %%%%%%%%000000%
      %%r%%%%%%%%%%%%
      ^3^3^3^3^3^3^3^
      ^^3^33333^3^3^^
      %%%%%%%%%%%%%%%
      `,
    ),
    "Gr",
  ),
  // An arcade machine: a lit sign, a screen with a game on it, a stick and buttons.
  "computer:5": glowing(
    art(
      [CONSOLE, OIL, MOTOR],
      `
      .^^^^^^^^^^^^..
      ^^^^^^^^^^^^^^.
      @AAsAAsAAsAAA@.
      @AsAAsAAsAAAA@.
      @%%%%%%%%%%%%@.
      @%0000000000%@.
      @%0G0G0G0G00%@.
      @%00G0G0G000%@.
      @%0000W00000%@.
      @%0000000000%@.
      @%000WWW0000%@.
      ??r???????????^.
      ??0??A?G?r????^.
      @@@@@@@@@@@@@@..
      @%%%00%%00%%%@..
      @%%%%%%%%%%%%@..
      `,
    ),
    "AsGW",
  ),
  // A supercomputer: three tall cabinets side by side, light running through each.
  "computer:6": glowing(
    art(
      [CONSOLE, OIL],
      `
      .^^^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %0000%0000%0000%
      %0UU0%0UU0%0UU0%
      %0000%0000%0000%
      %0VG0%0GV0%0VA0%
      %0000%0000%0000%
      %0UU0%0UU0%0UU0%
      %0000%0000%0000%
      %0GV0%0VA0%0GV0%
      %0000%0000%0000%
      %0UU0%0UU0%0UU0%
      %0000%0000%0000%
      %%%%%%%%%%%%%%%%
      &&&&&&&&&&&&&&&&
      `,
    ),
    "UV",
  ),

  // ---- Drones: a blade, then white shells trimmed in teal. ----
  // A propeller blade: two blades on a steel hub.
  "drone:0": art(
    [COACHWORK, STEEL],
    `
    ^^^......
    ^^^^.....
    .%%%&....
    ...&&&...
    ....&^^^.
    .....^^^^
    ......%%%
    `,
  ),
  // A remote control: two sticks, two aerials, a lamp.
  "drone:1": glowing(
    art(
      [CASING, OIL, COACHWORK],
      `
      .&........&.
      .&........&.
      ..&......&..
      .^^^^^^^^^^.
      ^^&&^^^^&&^^
      ^^&&^GG^&&^^
      ^^00^^^^00^^
      %@@%%%%%%@@%
      %%%%....%%%%
      .%%......%%.
      `,
    ),
    "G",
  ),
  // A robot vacuum: a low round disc, a bumper, a button, a brush sticking out.
  "drone:2": glowing(
    art(
      [CASING, OIL, COACHWORK],
      `
      ....^^^^^.....
      ..^^^^^^^^^...
      .^^^^???^^^^..
      ^^^^?^^^?^^^^.
      ^^^^?^G^?^^^^.
      ^^^^?^^^?^^^^.
      %^^^^???^^^^%.
      %%^^^^^^^^^%%.
      @%%%%%%%%%%%@.
      .@@@@@@@@@@@..
      ..&&&&&&&&&...
      `,
    ),
    "G",
  ),
  // A camera drone: four rotors on arms, an eye beneath.
  "drone:3": art(
    [CASING, OIL, COACHWORK],
    `
    .&&&&.....&&&&.
    &&&&&&...&&&&&&
    ...@.......@...
    ...@@.^^^.@@...
    ....@^^^^^@....
    ...^^^^^^^^^...
    &&&&^^^^^^^&&&&
    &&&&%%%%%%%&&&&
    .@@@%%%%%%%@@@.
    ....%%000%%....
    .....00V00.....
    ....@.000.@....
    ...@@.....@@...
    `,
  ),
  // A delivery drone: a parcel hanging under its wide rotors.
  "drone:4": art(
    [CASING, OIL, COACHWORK],
    `
    &&&&&&....&&&&&&
    ..&&........&&..
    ..@@..^^^^..@@..
    ..@@^^^^^^^^@@..
    ..@@^^^^^^^^@@..
    ..%%%%%%%%%%%%..
    ....%%GWWr%%....
    ....@......@....
    ...llllAAllll...
    ...kkkkAAkkkk...
    ...kkkkAAkkkk...
    ...kkkkAAkkkk...
    ...kkkkAAkkkk...
    ...jjjjyyjjjj...
    `,
  ),
  // A delivery robot: a white box on six wheels, a lid, a flag on a wire.
  "drone:5": glowing(
    art(
      [CASING, OIL, COACHWORK],
      `
      .............ss.
      .............sss
      .............s..
      ..^^^^^^^^^^^2..
      .^^^^^^^^^^^^2^.
      ^^^^^^^^^^^^^^^^
      @@@@@@@@@@@@@@@@
      %%%%%%%%%%%%%%%%
      %AA%%000000%%AA%
      %AA%%0V00V0%%AA%
      %%%%%000000%%%%%
      %%%%%%%%%%%%%%%%
      @@@@@@@@@@@@@@@@
      .&&&..&&&&..&&&.
      &&4&&&&44&&&&4&&
      .&&&..&&&&..&&&.
      `,
    ),
    "A",
  ),
  // An air taxi: a glass cabin on skids, six rotors on a teal wing.
  "drone:6": art(
    [CASING, OIL, COACHWORK],
    `
    &&&&&&&&&&&&&&&&
    ..@....@@....@..
    ..@....@@....@..
    ????????????????
    @@@@@@@@@@@@@@@@
    ....^^^^^^^^....
    ..^^^^^^^^^^^^..
    .^^^VWWV0WWVV^^.
    ^^^VWWVV0WVVVV^^
    %%%WWVVV0VVVVU%%
    %%%VVVVU0VVVUU%%
    %%%%%%%%%%%%%%%%
    %%%%@@@@@@@@%%%%
    .%%%%%%%%%%%%%%.
    ...&&......&&...
    .&&&&&&&&&&&&&&.
    `,
  ),
};
