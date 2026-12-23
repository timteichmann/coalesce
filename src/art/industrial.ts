// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Industrial Age, drawn like the eras before: masks in 3/4
// view, shaded per material, top faces (^ ! ?) lit, details placed by
// hand. Each chain keeps its material from first level to last: black oil
// in red lacquered tins, bright aluminium, grey concrete, violet plastic
// with yellow, teal coachwork on black tyres, and beige consoles with lamps.

import { ALUMINIUM, BAUXITE, COACHWORK, CONCRETE, CONSOLE, LACQUER, OIL, PAPER, PLASTIC, RUBBER, STEEL, SUNNY } from "./materials.ts";
import { art, glowing, type ItemArt } from "./mask.ts";

export const INDUSTRIAL_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Oil: a drop, then red tins, drums and tanks of it. ----
  // An oil drop, a splash of it below.
  "oil:0": art(
    [OIL],
    `
    ...^...
    ..^^^..
    .^^5^^.
    .^5^^^.
    .%%%%%.
    ..%%%..
    %%.%.%%
    `,
  ),
  // A petrol can: a red tin with a handle and a steel spout.
  "oil:1": art(
    [LACQUER, STEEL],
    `
    .^^^^..&&
    .^..^.&&.
    ^^^^^^&..
    ^^^^^^^^.
    %%%%%%%%.
    %%*BB*%%.
    %%*BB*%%.
    %%%%%%%%.
    %%%%%%%%.
    `,
  ),
  // An oil drum: two ribs round it, a bung in its lid, a black dribble.
  "oil:2": art(
    [LACQUER, OIL],
    `
    ..^^^^^^..
    .^^^^^^&^.
    ^^^^^^^^^^
    %^^^^^^^^%
    pppppppppp
    %%%%%%%%%%
    %%%&&%%%%%
    %%%%&%%%%%
    pppp&ppppp
    %%%%&%%%%%
    %%%%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // A petrol pump: a white globe on top, a dial, a black hose at its side.
  "oil:3": art(
    [LACQUER, PAPER, OIL],
    `
    ...!!!....
    ..!!!!!...
    ..&&&&&...
    ...&&&....
    .^^^^^^^..
    .%%%%%%%@.
    .%&&&&&%.@
    .%&0&&&%.@
    .%&&0&&%.@
    .%&&&&&%.@
    .%%%%%%%.@
    .%%BBB%%.@
    .%%%%%%%@.
    .%%%%%%%..
    ^^^^^^^^^.
    `,
  ),
  // Gas cylinders: a pair, brass valves on top, a chain round them.
  "oil:4": art(
    [LACQUER, STEEL],
    `
    ...A......A..
    ..!!!....!!!.
    ...&......&..
    ..^^^....^^^.
    .^^^^^..^^^^^
    .^^^^^..^^^^^
    .%%%%%..%%%%%
    .%%%%%..%%%%%
    .%***%..%***%
    .%%%%%..%%%%%
    5454545454545
    .%%%%%..%%%%%
    .%%%%%..%%%%%
    .%%%%%..%%%%%
    .%%%%%..%%%%%
    .&&&&&..&&&&&
    `,
  ),
  // An oil tank: a wide round tank with a stair up its side and a white band.
  "oil:5": art(
    [LACQUER, STEEL],
    `
    ......^^^^......
    ...^^^^^^^^^^...
    .^^^^^^^&&^^^^^.
    ^^^^^^^^^^^^^^^^
    %^^^^^^^^^^^^^^%
    %%%^^^^^^^^^^%%%
    %%%%%%%%%%%%%%66
    %%%%%%%%%%%%66%%
    gggggggggg66gggg
    ffffffff66ffffff
    %%%%%%66%%%%%%%%
    %%%%66%%%%%%%%%%
    %%66%%%%%%%%%%%%
    66%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A tank wagon: a red tank on a steel frame, spoked wheels on a rail.
  "oil:6": art(
    [LACQUER, STEEL, OIL],
    `
    .....!!!!!!.....
    .....&&&&&&.....
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    gggggggggggggggg
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    !!!!!!!!!!!!!!!!
    @@@@@@@@@@@@@@@@
    @&&&@@@@@@@@&&&@
    &&0&&@....@&&0&&
    &&&&&......&&&&&
    .&&&........&&&.
    `,
  ),

  // ---- Aluminium: red ore, then everything light and bright. ----
  // Bauxite: a rusty lump with pale specks.
  "aluminium:0": art(
    [BAUXITE],
    `
    ..^^^..
    .^^e^^^
    ^^^^^e^
    ^e^^^^%
    %%%%e%%
    .%%%%%.
    `,
  ),
  // An aluminium sheet, a corner bent up.
  "aluminium:1": art(
    [ALUMINIUM],
    `
    ...^^^^^^%
    ..^^^^^^%%
    .^^^^^^^^%
    ^^^^^^^^^.
    ^^^^^^^^..
    %%%%%%%...
    `,
  ),
  // A drink can: a ring pull on its lid, a teal band and a white wave.
  "aluminium:2": art(
    [ALUMINIUM, COACHWORK],
    `
    ..^^^^..
    .^3333^.
    %^^^^^^%
    &&&&&&&&
    &&&&&&**
    &&&&&***
    &&&&***&
    &&****&&
    ****&&&&
    **&&&&&&
    &&&&&&&&
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  // A saucepan: a black handle, a lid with a knob.
  "aluminium:3": art(
    [ALUMINIUM, OIL],
    `
    ....&&......
    ....&&......
    ..^^^^^^....
    ^^^^^^^^^^..
    ^^^^^^^^^^..
    %%%%%%%%%%&&&&
    %%%%%%%%%%&&&&
    %%%%%%%%%%..
    %%%%%%%%%%..
    %%%%%%%%%%..
    .%%%%%%%%...
    `,
  ),
  // A milk churn: a wide body, a narrow neck, two handles.
  "aluminium:4": art(
    [ALUMINIUM],
    `
    ...^^^^^^...
    ..^^^^^^^^..
    ..%%%%%%%%..
    ...%%%%%%...
    3..%%%%%%..3
    33^^^^^^^^33
    3^^^^^^^^^^3
    .^^^^^^^^^^.
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    444444444444
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  // A propeller: three blades with yellow tips round a dark hub.
  "aluminium:5": art(
    [ALUMINIUM, STEEL],
    `
    ......AAA.......
    .....^^^^^......
    .....^^^^^......
    .....^^^^^......
    .....^^^^^......
    ......^^^^......
    ......^^!!......
    ....%&!!!!&%%%..
    ..%%%&!00!&%%%%.
    .%%%%&!00!&%%%%A
    %%%%%&&&&&&%%%%A
    %%%%%%.&&.%%%%%A
    A%%%%......%%%..
    AA%%%...........
    .AA%............
    `,
  ),
  // An aeroplane from above: silver wings, two engines, a red tail and a row of windows.
  "aluminium:6": art(
    [ALUMINIUM, LACQUER, STEEL],
    `
    .......^^.......
    ......^VV^......
    ......^UU^......
    ......^^^^......
    ...@..^^^^..@...
    ..@@@.^^^^.@@@..
    ^^^@^^^^^^^^@^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%^^^^%%%%%%
    ......^^^^......
    ......%^^%......
    ......%^^%......
    .......^^.......
    ....!!!!!!!!....
    ....&&&!!&&&....
    .......&&.......
    `,
  ),

  // ---- Concrete: gravel, then ever bigger things cast of it. ----
  // Gravel: a small heap of grey stones.
  "concrete:0": art(
    [CONCRETE],
    `
    ...^^...
    ..^^μ^^.
    .^μ^^^^.
    ^^^^^μ^^
    %%μ%%%%%
    `,
  ),
  // A kerbstone, one edge rounded, a yellow line painted on it.
  "concrete:1": art(
    [CONCRETE],
    `
    .^^^^^^^^^^
    ^^^^^^^^^^^
    ^^^^^^^^^^%
    %%%%%%%%%%%
    AAAAAAAAAA%
    %%%%%%%%%%.
    `,
  ),
  // A concrete pipe, lying, its dark mouth to the front.
  "concrete:2": art(
    [CONCRETE],
    `
    ...^^^^^^^^
    ..^^^^^^^^^
    .^^^^^^^^^^
    ^^000^^^^^^
    ^00000^%%%%
    %00000%%%%%
    %00000%%%%%
    %%000%%%%%.
    .%%%%%%%%..
    `,
  ),
  // Concrete stairs: four steps up.
  "concrete:3": art(
    [CONCRETE],
    `
    ........^^^^
    ........^^^^
    ........%%%%
    .....^^^%%%%
    .....^^^%%%%
    .....%%%%%%%
    ..^^^%%%%%%%
    ..^^^%%%%%%%
    ..%%%%%%%%%%
    ^^%%%%%%%%%%
    %%%%%%%%%%%%
    `,
  ),
  // A road bridge: a dark road with a white line over two arches.
  "concrete:4": art(
    [CONCRETE, OIL],
    `
    ^^^^^^^^^^^^^^^
    !!!!!!!!!!!!!!!
    !66!!66!!66!!66
    !!!!!!!!!!!!!!!
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    %%%...%%%...%%%
    %%.....%.....%%
    %%.....%.....%%
    %%.....%.....%%
    %%.....%.....%%
    `,
  ),
  // A cooling tower: narrow at the waist, steam over its rim.
  "concrete:5": art(
    [CONCRETE, PAPER],
    `
    ....!!..!!!.....
    ...!!!!!!!!!....
    ....&!!!!!&.....
    ...^^^^^^^^^....
    ...%^00000^%....
    ....%%%%%%%.....
    ....%%%%%%%.....
    ....%%%%%%%.....
    ...%%%%%%%%%....
    ...%%%%%%%%%....
    ..%%%%%%%%%%%...
    ..%%%%%%%%%%%...
    .%%%%%%%%%%%%%..
    .%%%%%%%%%%%%%..
    ^^0^0^0^0^0^0^^.
    `,
  ),
  // A tower block: rows of windows, some lit, balconies down one side.
  "concrete:6": glowing(
    art(
      [CONCRETE],
      `
      ......^^........
      ..^^^^^^^^^^^^..
      .^^^^^^^^^^^^^^.
      .%%%%%%%%%%%%%%.
      .%TT%AA%TT%μμμ%.
      .%TT%AA%TT%%%%%.
      .%%%%%%%%%%μμμ%.
      .%AA%TT%TT%%%%%.
      .%AA%TT%TT%μμμ%.
      .%%%%%%%%%%%%%%.
      .%TT%TT%AA%μμμ%.
      .%TT%TT%AA%%%%%.
      .%%%%%%%%%%μμμ%.
      .%TT%00%TT%%%%%.
      .%TT%00%TT%%%%%.
      ^^^^^^^^^^^^^^^^
      `,
    ),
    "A",
  ),

  // ---- Plastic: pellets, then violet and yellow things for the house and the beach. ----
  // Plastic pellets: a handful of violet and yellow beads.
  "plastic:0": art(
    [PLASTIC, SUNNY],
    `
    ..^^....
    ..%%.!!.
    !!...&&.
    &&.^^...
    ...%%.^^
    .!!...%%
    .&&.....
    `,
  ),
  // A comb, teeth down.
  "plastic:1": art(
    [PLASTIC],
    `
    .^^^^^^^^^.
    ^^^^^^^^^^^
    %%%%%%%%%%%
    %.%.%.%.%.%
    %.%.%.%.%.%
    %.%.%.%.%.%
    %.%.%.%.%.%
    `,
  ),
  // A plastic bottle: a yellow cap and label.
  "plastic:2": art(
    [PLASTIC, SUNNY],
    `
    ..!!!..
    ..&&&..
    ..^^^..
    .^^^^^.
    ^^^^^^^
    %%%%%%%
    &&&&&&&
    &&Z7Z&&
    &&&&&&&
    %%%%%%%
    %%%%%%%
    .%%%%%.
    `,
  ),
  // A bucket: a yellow handle standing over it.
  "plastic:3": art(
    [PLASTIC, SUNNY],
    `
    ...&&&&&&...
    ..&......&..
    .&........&.
    .&^^^^^^^^&.
    ^^^ZZZZZZ^^^
    ^ZZZZZZZZZZ^
    %^^ZZZZZZ^^%
    %%%^^^^^^%%%
    .%%%%%%%%%%.
    .%%%%%%%%%%.
    .%%%%%%%%%%.
    ..%%%%%%%%..
    ..%%%%%%%%..
    `,
  ),
  // A garden chair: slatted back, arms, four legs.
  "plastic:4": art(
    [PLASTIC],
    `
    ...^^^^^^^^..
    ..^%%%%%%%%^.
    ..%%.%%.%%.%%
    ..%%.%%.%%.%%
    ..%%.%%.%%.%%
    ^^%%.%%.%%.%%^^
    ^^%%%%%%%%%%%^^
    %%^^^^^^^^^^^%%
    %%^^^^^^^^^^^%%
    %%%%%%%%%%%%%%%
    %%.%%.....%%.%%
    %%.%%.....%%.%%
    %%...........%%
    %%...........%%
    `,
  ),
  // A toy duck: yellow, an orange beak, a violet swimming ring round it.
  "plastic:5": art(
    [PLASTIC, SUNNY],
    `
    ....!!!!!.......
    ...!!!!!!!......
    ...!!00!!!......
    .ss!!00!!!......
    sss!!!!!!&......
    ..r&&&&&&&......
    ....&&&&&.....!.
    ...!!!!!!!!!.!!.
    ..!!!!!!!!!!!!!.
    ^^^!!!!!!!!!!&^^
    ^^^^^^^^^^^^^^^^
    %%BB%%%%BB%%%BB%
    %%BB%%%%BB%%%BB%
    .%%%%%%%%%%%%%%.
    ...%%%%%%%%%%...
    `,
  ),
  // A beach umbrella: violet and yellow stripes, its pole in the sand.
  "plastic:6": art(
    [PLASTIC, SUNNY, STEEL],
    `
    .......@@.......
    .....^!!!!^.....
    ...^^^!!!!^^^...
    ..^^^!!!!!!^^^..
    .!^^^!!!!!!^^^!.
    !!^^^!!!!!!^^^!!
    !^^^^!!!!!!^^^^!
    &%%%%&&&&&&%%%%&
    &%%.%&&&&&&%.%%&
    &....&&@@&&....&
    .......@@.......
    .......@@.......
    .......@@.......
    ...!!!!@@!!!!...
    .!!!!!!!!!!!!!!.
    .&&&&&&&&&&&&&&.
    `,
  ),

  // ---- Cars: a hub and a wheel, then teal coachwork on black tyres. ----
  // A wheel hub: a steel disc with a teal cap and bolts.
  "car:0": art(
    [STEEL, COACHWORK],
    `
    ..^^^^..
    .^^0^^^.
    ^^!!!!0^
    ^0!!!!^^
    %%&&&&%%
    .%%%0%%.
    ..%%%%..
    `,
  ),
  // A car wheel: a black tyre on a bright rim.
  "car:1": art(
    [RUBBER, ALUMINIUM, COACHWORK],
    `
    ...^^^^^...
    .^^^^^^^^^.
    ^^^&&&&&^^^
    ^^&&0&0&&^^
    ^^&&@@@&&^^
    %%&0@@@0&%%
    %%&&@@@&&%%
    %%&&0&0&&%%
    %%%&&&&&%%%
    .%%%%%%%%%.
    ...%%%%%...
    `,
  ),
  // A car engine: a teal block, four plugs, a fan and its belt.
  "car:2": art(
    [COACHWORK, STEEL, RUBBER],
    `
    ..*..*..*..*.
    ..0..0..0..0.
    .!!!!!!!!!!!!
    .&&&&&&&&&&&&
    ^^^^^^^^^^^^^
    ^^^^^^^^^^^^^
    %@@@%%%%%%%%%
    @@&@@%&&&&&&%
    @&A&@%%%%%%%%
    @@&@@%&&&&&&%
    %@@@%%%%%%%%%
    .&&&&&&&&&&&.
    `,
  ),
  // A scooter: a teal shield and seat, a round lamp, small wheels.
  "car:3": art(
    [COACHWORK, RUBBER, ALUMINIUM],
    `
    ..!!!!........
    ...^^.........
    .AA^^.........
    .AA%^^...!!!!!
    ...%%^...!!!!!
    ...%%^..^^^^^.
    ...%%%.^^^^^^^
    ...%%%.^^^^^^^
    ..%%%%^%%%%%%%
    .^^%%%%%%%%%%%
    ^^^^%%%%%&&&%%
    .&&&.....&@@&.
    &&@&&....&@@&.
    &&@&&....&&&&.
    .&&&......&&..
    `,
  ),
  // A small car: a round roof, big windows, a bumper of bright metal.
  "car:4": art(
    [COACHWORK, RUBBER, ALUMINIUM],
    `
    ....^^^^^^^.....
    ...^^^^^^^^^....
    ..^^^^^^^^^^^...
    ..%WWWV%WWWV%...
    .%%WWVV%WWVV%%..
    ^^^VVVV%VVVV%^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%0%%%%%AA
    %%%%%%%%%%%%%%AA
    %%&&&%%%%%&&&%%%
    @&&&&&@@@&&&&&@@
    .&&@&&...&&@&&..
    .&&&&&...&&&&&..
    ..&&&.....&&&...
    `,
  ),
  // A van: a tall white and teal box, a sliding door, a round badge.
  "car:5": art(
    [COACHWORK, RUBBER, PAPER],
    `
    ..??????????....
    .????????????...
    ??????????????..
    @@@@@@@@@@WWWV..
    @WWW@WWW@@WWVV..
    @VVV@VVV@@VVVV@.
    @@@@@@@@@@@@@@@.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%0%%%%%AA
    %%%%%%%%0%%%%%AA
    %%%%%%%%%%%%%%%%
    %%&&&%%%%%%&&&%%
    5&&&&&55555&&&&&
    .&&5&&.....&&5&&
    .&&&&&.....&&&&&
    ..&&&.......&&&.
    `,
  ),
  // A lorry: a teal cab, a long load bed under canvas, six wheels.
  "car:6": art(
    [COACHWORK, RUBBER, CONSOLE],
    `
    ??????????......
    ???????????.....
    ???????????.....
    @@d@@@d@@@@.^^^.
    @@d@@@d@@@@^^^^^
    @@d@@@d@@@@%WWWV
    @@d@@@d@@@@%WWVV
    @@d@@@d@@@@%VVVV
    @@d@@@d@@@@%%%%%
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%0AA
    %%%%%%%%%%%%%%AA
    &&&&%&&&&%%&&&&%
    &&5&&&5&&55&5&&5
    &&&&&&&&&..&&&&.
    .&&..&&.....&&..
    `,
  ),

  // ---- Controls: a punched card, then beige consoles with reels and lamps. ----
  // A punch card: a corner cut off, rows of holes.
  "control:0": art(
    [PAPER],
    `
    .^^^^^^
    ^^2^2^^
    ^2^^2^^
    ^^2^^2^
    ^2^2^^^
    %%%%%%%
    `,
  ),
  // A plugboard: rows of sockets, three coloured leads across.
  "control:1": art(
    [CONSOLE],
    `
    ^^^^^^^^^^
    %0%0%0%0%%
    %rr%%0%0%%
    %0%rr%UU%%
    %0%0%rU%0%
    %%AAAUA%%%
    %0%0UU%AA%
    %%%%%%%%%%
    `,
  ),
  // A tape reel: brown tape on a bright spool with three holes.
  "control:2": art(
    [CONSOLE, OIL, ALUMINIUM],
    `
    ....???....
    ..???????..
    .??!!!!!??.
    ??!!!??!!??
    ??!??0??!??
    @@&?000?&@@
    @@&@@0@@&@@
    @@&&@@@&&@@
    .@@&&&&&@@.
    ..@@@@@@@&&
    ....@@@..&&
    `,
  ),
  // A typewriter: a sheet in its roller, rows of round keys.
  "control:3": art(
    [CONSOLE, PAPER, OIL],
    `
    ...!!!!!!!...
    ...!11!1!!...
    ...!1!11!!...
    @@@@@@@@@@@@@
    @@@@@@@@@@@@@
    .^^^^^^^^^^^.
    .%%0000000%%.
    ^^^^^^^^^^^^^
    ^0^0^0^0^0^0^
    ^^0^0^0^0^0^^
    ^0^00000^0^^^
    %%%%%%%%%%%%%
    `,
  ),
  // A control panel: a gauge and a green screen over a sloping desk of lamps and levers.
  "control:4": glowing(
    art(
      [CONSOLE, STEEL],
      `
      ^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%
      %*****%&&&&&&%
      %**0**%&EEEE&%
      %**0**%&EGEE&%
      %**0**%&GEGG&%
      %*****%&&&&&&%
      %%%%%%%%%%%%%%
      ^r^A^G^r^A^G^^
      ^^^^^^^^^^^^^^
      ^^0^^0^^0^^0^^
      ^^4^^4^^4^^4^^
      %%%%%%%%%%%%%%
      %%%%%%%%%%%%%%
      `,
    ),
    "rAG",
  ),
  // A tape cabinet: two reels one over the other behind glass, lamps down its side.
  "control:5": glowing(
    art(
      [CONSOLE, STEEL],
      `
      .^^^^^^^^^^^^.
      ^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%
      %000000000%rA%
      %000666000%%%%
      %006000600%GG%
      %006060600%%%%
      %000666000%AG%
      %000000000%%%%
      %000666000%0%%
      %006000600%0%%
      %006060600%0%%
      %000666000%0%%
      %000000000%%%%
      %%%%%%%%%%%%%%
      &&&&&&&&&&&&&&
      `,
    ),
    "rAG",
  ),
  // A control desk: three screens over a wide desk of lamps and switches.
  "control:6": glowing(
    art(
      [CONSOLE, STEEL],
      `
      .^^^^^^^^^^^^^^.
      .%%%%%%%%%%%%%%.
      .%EEE%WWVV%EEE%.
      .%EGE%WVVV%GEG%.
      .%GEG%VVVV%EGE%.
      .%%%%%%%%%%%%%%.
      ^^^^^^^^^^^^^^^^
      ^r^A^^G^^A^^G^r^
      ^^^^^^^^^^^^^^^^
      ^^0^0^^000^^0^0^
      ^^^^^^^^^^^^^^^^
      %%%%%%%%%%%%%%%%
      %%%%%%%%%%%%%%%%
      %%00%%%%%%%%00%%
      %%%%%%%%%%%%%%%%
      &&&&&&&&&&&&&&&&
      `,
    ),
    "rAG",
  ),
};
