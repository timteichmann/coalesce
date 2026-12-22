// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Steam Age, drawn like the eras before: masks in 3/4
// view, shaded per material, top faces (^ ! ?) lit, details placed by
// hand. Each chain keeps its material from first level to last: glossy
// black coal, white cotton turning to teal calico, warm grey cement, bright
// steel with brass fittings, rails on wooden sleepers and green enamelled
// stock, and glass set in brass.

import { BRASS, CALICO, CEMENT, CLOTH, COAL, COTTON, ENAMEL, FIRE, SACK, STEEL, WIN_GLASS, WOOD } from "./materials.ts";
import { art, glowing, type ItemArt } from "./mask.ts";

export const STEAM_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Coal: dust and lumps, then what it is carried in: bucket, sack, crate and mine cart. ----
  // Coal dust: a small black heap.
  "coal:0": art(
    [COAL],
    `
    ...^..
    .^^^^.
    ^^%^%^
    %%%%%%
    .%.%%.
    `,
  ),
  // A coal lump: one glossy piece, broken in facets.
  "coal:1": art(
    [COAL],
    `
    ...^^^...
    .^^^^4^^.
    ^^^^4%%%.
    ^^^4%%%%%
    %%3%%%%%%
    .%%3%%%%.
    ...%%%%..
    `,
  ),
  // Coal chunks: three big pieces heaped up.
  "coal:2": art(
    [COAL],
    `
    ....^^^^...
    ...^^^4^^..
    ...^^4%%%..
    .^^^4%%%%..
    ^^^40%^^^^.
    ^^4%0^^^4^^
    %4%%0^^4%%%
    %%%%0%4%%%%
    .%%%0%%%%%.
    `,
  ),
  // A coal bucket: a steel scuttle with its handle up, heaped with coal.
  "coal:3": art(
    [STEEL, COAL],
    `
    ...22222....
    ..2.....2...
    .2..&&&..2..
    .2&&&&&&&2..
    %&&&4&&&4&%%
    %%%%%%%%%%%.
    .%%%%%%%%%..
    .%%%%%%%%%..
    .%%%%%%%%%..
    ..%%%%%%%...
    ..%%%%%%%...
    `,
  ),
  // A coal sack: open at the top, black lumps showing, one fallen out.
  "coal:4": art(
    [SACK, COAL],
    `
    ...&&&&&&....
    ..&&4&&&4&...
    .%&&&4&&&&%..
    .%%%%%%%%%%..
    ..%%%%%%%%...
    .%%%%%%%%%%..
    %%%%%%%%%%%%.
    %%%000000%%%.
    %%%0cccc0%%%.
    %%%000000%&&.
    %%%%%%%%%&&4&
    .%%%%%%%%&&&&
    `,
  ),
  // A coal crate: a slatted wooden crate heaped over its rim.
  "coal:5": art(
    [WOOD, COAL],
    `
    ....&&&&.&&....
    ..&&&4&&&&&&&..
    .&&4&&&&&4&&&&.
    &&&&&&&4&&&&4&&
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    %h00000000000h%
    %%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%
    %h00000000000h%
    %%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%.
    `,
  ),
  // A mine cart: a riveted steel tub on two wheels, piled high with coal.
  "coal:6": art(
    [STEEL, COAL, BRASS],
    `
    .....&&&&&......
    ...&&&4&&&&&....
    ..&&4&&&&4&&&&..
    .&&&&&&&&&&&4&&.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%0%%%%%%%%%%0%%
    .%%%%%%%%%%%%%%.
    .%%0%%%%%%%%0%%.
    ..%%%%%%%%%%%%..
    ..&&&&....&&&&..
    ..&@@&....&@@&..
    ..&@@&....&@@&..
    ...&&......&&...
    `,
  ),

  // ---- Cotton: fluff and boll to bale and thread, then cloth: calico, a sail and a quilt. ----
  // Cotton fluff: a white puff with a seed in it.
  "cotton:0": art(
    [COTTON],
    `
    ..^^..
    .^^^^^
    ^^^^^^
    %%i%%%
    .%%%%.
    `,
  ),
  // A cotton boll: three white puffs burst out of a brown husk.
  "cotton:1": art(
    [COTTON, WOOD],
    `
    ...^^^...
    ..^^^^^..
    ^^^^%^^^^
    ^^^^%^^^^
    %%%&%&%%%
    .%&&&&&%.
    ...&&&...
    ....&....
    `,
  ),
  // A cotton bale: pressed square, bound with two cords.
  "cotton:2": art(
    [COTTON],
    `
    .^^^j^^^j^^.
    ^^^j^^^j^^^^
    %%%j%%%j%%%%
    %%%j%%%j%%%%
    %%%j%%%j%%%%
    %%%j%%%j%%%%
    .%%j%%%j%%%.
    `,
  ),
  // A spool of teal thread, its end hanging loose.
  "cotton:3": art(
    [CALICO, WOOD],
    `
    .!!!!!!!!!..
    !!!!!!!!!!!.
    &&&&&&&&&&&.
    ..%%%%%%%...
    ..%J%%%J%...
    ..%%%J%%%...
    ..%J%%%J%N..
    ..%%%J%%%.N.
    !!!!!!!!!!!N
    &&&&&&&&&&&.
    .&&&&&&&&&..
    `,
  ),
  // A roll of printed calico, white sprigs on teal, its end unrolled.
  "cotton:4": art(
    [CALICO],
    `
    ...^^^^^^^^^^.
    ..^^*^^^*^^^^^
    .^^^^^^^^^^*^^
    %%%^^*^^^*^^^^
    %J%%%%%%%%%%%%
    %%J%%*%%%*%%%.
    .%%%%%%%%%%%..
    %%*%%%*%%.....
    %%%%%%%%......
    .%%*%%%.......
    `,
  ),
  // A sail: white canvas bellied out from its mast, on a boom.
  "cotton:5": art(
    [COTTON, WOOD],
    `
    ......&........
    ......&%.......
    ......&%%......
    ......&%%%.....
    ...%..&%%%%....
    ..%%..&%%%%%...
    ..%%..&%%5%%%..
    .%%%..&%%%%%%..
    .%%%..&%%%%%%%.
    %%%%..&%%%5%%%.
    %%%%..&%%%%%%%%
    !!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&
    `,
  ),
  // A patchwork quilt: squares of teal, white and red, stitched together.
  "cotton:6": art(
    [CALICO, COTTON, CLOTH],
    `
    .%%%&&&&@@@@%%%.
    %%%%&&&&@@@@%%%%
    %%*%&&q&@@*@%%*%
    %%%%&&&&@@@@%%%%
    &&&&@@@@%%%%&&&&
    &&q&@@*@%%*%&&q&
    &&&&@@@@%%%%&&&&
    @@@@%%%%&&&&@@@@
    @@*@%%*%&&q&@@*@
    @@@@%%%%&&&&@@@@
    %%%%&&&&@@@@%%%%
    %%*%&&q&@@*@%%*%
    .%%%&&&&@@@@%%%.
    `,
  ),

  // ---- Cement: dust and clinker to a bag and a block, then a pipe, stairs and an arch. ----
  // Cement dust: a fine grey heap.
  "cement:0": art(
    [CEMENT],
    `
    ...^...
    ..^^^..
    .^^^^^.
    ^%^%^%^
    %%%%%%%
    `,
  ),
  // Clinker: round grey nodules, burnt hard.
  "cement:1": art(
    [CEMENT],
    `
    ...^^^...
    ..^^^^^..
    .^^^%%%..
    ^^^%%^^^.
    ^^^%^^^^^
    %%%%^^^%%
    .%%.%%%%.
    `,
  ),
  // A cement bag: a paper bag lying full, a red band printed across it.
  "cement:2": art(
    [SACK, CLOTH],
    `
    .^^^^^^^^^^.
    ^^^^^^^^^^^^
    ^^!!!!!!!!^^
    %%&&&&&&&&%%
    %%&&&&&&&&%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  // A cement block: cast with two hollows through it.
  "cement:3": art(
    [CEMENT],
    `
    ..^^^^^^^^^^
    .^^^^^^^^^^^
    ^^^^^^^^^^^%
    %%%%%%%%%%%%
    %%κκ%%κκ%%%%
    %%κκ%%κκ%%%%
    %%κκ%%κκ%%%%
    %%κκ%%κκ%%%.
    %%%%%%%%%%..
    `,
  ),
  // A cement pipe: a wide ring standing, its dark mouth towards you.
  "cement:4": art(
    [CEMENT],
    `
    ...^^^^^^^....
    ..^^^^^^^^^^..
    .^^%%%%%^^^^^.
    ^%%κκκκκ%%^^^^
    %%κκκκκκκ%%^^^
    %κκκκκκκκκ%%^%
    %κκκκκκκκκ%%%%
    %κκκκκκκκκ%%%%
    %%κκκκκκκ%%%%.
    .%%κκκκκ%%%%..
    ..%%%%%%%%%...
    ....%%%%%.....
    `,
  ),
  // Cement stairs: four steps cast in one, a steel rail up the side.
  "cement:5": art(
    [CEMENT, STEEL],
    `
    ...........&&..
    .........&&.&..
    .......&&^^^^^^
    .....&&.&%%%%%%
    ...&&...&%%%%%%
    .&&.&^^^^^^%%%%
    .&..&%%%%%%%%%%
    .&^^^^^^%%%%%%%
    .&%%%%%%%%%%%%%
    ^^^^^%%%%%%%%%%
    %%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%
    `,
  ),
  // A cement arch: a bridge span on two piers, a brass plate at its crown.
  "cement:6": art(
    [CEMENT, BRASS],
    `
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%%%%%&&&&%%%%%%
    %λ%%%%&&&&%%%%λ%
    %%%%%%%%%%%%%%%%
    %%%%%......%%%%%
    %%%%........%%%%
    %λ%..........%λ%
    %%%..........%%%
    %%%..........%%%
    %λ%..........%λ%
    ^^^^........^^^^
    %%%%........%%%%
    `,
  ),

  // ---- Pistons: a steel ring to piston and rod, a brass cylinder, a flywheel, a pump and an engine. ----
  // A piston ring: a split steel ring.
  "piston:0": art(
    [STEEL],
    `
    .^^^^.
    ^....^
    %.....
    %....%
    .%%%%.
    `,
  ),
  // A piston: a steel plug with two grooves round it.
  "piston:1": art(
    [STEEL],
    `
    .^^^^^^^.
    ^^^^^^^^^
    ααααααααα
    %%%%%%%%%
    ααααααααα
    %%%%%%%%%
    .%%%%%%%.
    `,
  ),
  // A piston on its rod, an eye at the far end.
  "piston:2": art(
    [STEEL, BRASS],
    `
    .%%%%%%%...
    %%%%%%%%%..
    ααααααααα..
    %%%%%%%%%..
    .%%%%%%%...
    ....&&.....
    ....&&.....
    ....&&.....
    ...&&&&....
    ...&..&....
    ...&&&&....
    `,
  ),
  // A steam cylinder: brass bands round a steel barrel lying down, its rod drawn out.
  "piston:3": art(
    [STEEL, BRASS],
    `
    ...!!..........
    .^^&&^^^^!!....
    !!^^^^^^^!!!...
    !!^^^^^^^!!!...
    &&%%%%%%%&&&%%%
    &&%%%%%%%&&&%%%
    &&%%%%%%%&&&...
    .&%%%%%%%&&....
    `,
  ),
  // A flywheel: a heavy steel rim on six spokes, a brass hub.
  "piston:4": art(
    [STEEL, BRASS],
    `
    ....^^^^^^^....
    ..^^^^%%%^^^^..
    .^^%...%...%^^.
    .^%.%..%..%.%^.
    ^^...%.%.%...^^
    ^%....&&&....%^
    ^%%%%%&0&%%%%%%
    %%....&&&....%%
    %%...%.%.%...%%
    .%%.%..%..%.%%.
    .%%%...%...%%%.
    ..%%%%%%%%%%%..
    ....%%%%%%%....
    `,
  ),
  // A steam pump: an upright cylinder and a brass air dome on one bed, a pipe between.
  "piston:5": art(
    [STEEL, BRASS],
    `
    ..........!!!..
    ...%%....&&&&&.
    .^^^^^^..&&&&&.
    ^^^^^^^^.&&&&&.
    %%%%%%%%&&&&&&&
    %%%%%%%%&&&&&&&
    &&&&&&&&&&&&&&&
    %%%%%%%%.&&&&&.
    %%%%%%%%.&&&&&.
    &&&&&&&&.&&&&&.
    %%%%%%%%&&&&&&&
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    `,
  ),
  // A steam engine: a cylinder drives a beam rocking on a column, which turns a flywheel.
  "piston:6": art(
    [STEEL, BRASS, ENAMEL],
    `
    !!!.............
    &&&!!!!.........
    .&&&&&&&!!!!....
    .%..&&&&&&&&!!!!
    .%.....@@..&&&&&
    .%.....@@....%..
    !!!!...@@..^^^^.
    &&&&..@@@@^%.%^^
    %%%%..@@@@^.%.%^
    %%%%..@@@@%%&%%%
    &&&&.@@@@@%.%.%%
    %%%%.@@@@@%%.%%.
    ????????????????
    @@@@@@@@@@@@@@@@
    `,
  ),

  // ---- Rails: spike, plate and rail to track, then what runs on it: handcar, coach and locomotive. ----
  // A rail spike: a square iron nail with a hooked head.
  "rail:0": art(
    [STEEL],
    `
    .^^^^.
    ^^^^^^
    ..%%..
    ..%%..
    ..%%..
    ..%%..
    ...%..
    `,
  ),
  // A rail plate: a flat bar with four bolts.
  "rail:1": art(
    [STEEL, BRASS],
    `
    .^^^^^^^^^.
    ^^^^^^^^^^^
    %&%&%%%&%&%
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A rail: one length seen from its end, foot, web and head.
  "rail:2": art(
    [STEEL],
    `
    ......^^^^^^
    ....^^^^^^^^
    ..^^^^^^^^%%
    ^^^^^^^^%%%.
    %%%%^^%%%...
    .%%%%%%%....
    ..%%%%......
    ..%%%.......
    ^%%%%%^.....
    %%%%%%%.....
    `,
  ),
  // A track piece: two rails spiked across three sleepers.
  "rail:3": art(
    [WOOD, STEEL],
    `
    ..^^.^^..^^..
    !!!!!!!!!!!!!
    &&&&&&&&&&&&&
    ..%%.%%..%%..
    ..%%.%%..%%..
    ..%%.%%..%%..
    !!!!!!!!!!!!!
    &&&&&&&&&&&&&
    ..%%.%%..%%..
    ..%%.%%..%%..
    `,
  ),
  // A handcar: a plank deck on four wheels, a pump bar rocking on its post.
  "rail:4": art(
    [WOOD, STEEL],
    `
    &.............
    &&&&..........
    ...&&&&&......
    .......&&&&&..
    .....&&...&&&&
    .....&&......&
    ....&&&&......
    ....&&&&......
    ^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%
    .&&&&....&&&&.
    .&00&....&00&.
    .&&&&....&&&&.
    `,
  ),
  // A rail coach: a green coach with three lit windows, on two wheels.
  "rail:5": art(
    [ENAMEL, STEEL],
    `
    ..^^^^^^^^^^^..
    .^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    %AAA%AAA%AAA%%%
    %AzA%AzA%AzA%%%
    %AAA%AAA%AAA%%%
    %%%%%%%%%%%%%%%
    %zzzzzzzzzzzzz%
    %%%%%%%%%%%%%%%
    .&&&&.....&&&&.
    .&00&.....&00&.
    .&&&&.....&&&&.
    `,
  ),
  // A locomotive: a green boiler and cab, a tall chimney, a brass dome, red wheels.
  "rail:6": art(
    [ENAMEL, STEEL, BRASS],
    `
    ...........!!!..
    ^^^^^^.....&&&..
    ^^^^^^..??..&...
    %%%%%%..@@..&...
    %AAA%%^^^^^^^^^.
    %AzA%%^^^^^^^^^^
    %AAA%%%%@%%%@%%&
    %%%%%%%%@%%%@%%&
    %%%%%%%%@%%%@%%&
    zzzzzzzzzzzzzzz.
    &rrr&.rrr.rrr.&.
    rr0rrr00rr00r&&.
    rrrrrr00rr00r&&&
    .rrr..rrr.rrr.&&
    `,
  ),

  // ---- Gauges: a glass tube, then dials and lamps of glass set in brass. ----
  // A glass tube: short, open, a glint down its side.
  "gauge:0": art(
    [WIN_GLASS],
    `
    .^^^.
    ^^^^^
    %*%%%
    %*%%%
    %%%%%
    %%%%%
    .%%%.
    `,
  ),
  // A water gauge: a glass tube between two brass cocks, half full.
  "gauge:1": art(
    [BRASS, WIN_GLASS],
    `
    %%%%%%.
    .%%%%%%
    ..WWW..
    ..W*W..
    ..&&&..
    ..&*&..
    ..&&&..
    .%%%%%%
    %%%%%%.
    `,
  ),
  // A thermometer: a red column on a white scale in a brass case.
  "gauge:2": art(
    [BRASS, COTTON],
    `
    ...^^^...
    ..^^^^^..
    .^&&&&&%.
    .%&2&&&%.
    .%&&r22%.
    .%&2r&&%.
    .%&&r22%.
    .%&2r&&%.
    .%&rrr&%.
    .%&rrr&%.
    ..%%%%%..
    `,
  ),
  // A pressure gauge: a white dial in a brass rim, its needle in the red, on a stem.
  "gauge:3": art(
    [BRASS, COTTON],
    `
    ...^^^^^^...
    .^^^&&&&^^^.
    .^&&2&&2&&%.
    ^^&&&&&&r&%%
    ^&2&&&&r&r&%
    %&&&&0r&&r&%
    %&2&&00&&r&%
    %%&&&&&&&&%%
    .%&&&&&&&&%.
    .%%%&&&&%%%.
    ...%%%%%%...
    ....%%%%....
    `,
  ),
  // A signal lamp: a black steel lantern with a red glass and a ring to hang it by.
  "gauge:4": glowing(
    art(
      [STEEL, CLOTH, BRASS],
      `
      .....00.....
      ....0..0....
      ...^^^^^^...
      ..^^^^^^^^..
      .^^^^^^^^^^.
      .%%@@@@@@%%.
      %%@@rssr@@%%
      %%@rsttsr@%%
      %%@rsttsr@%%
      %%@@rssr@@%%
      .%%@@@@@@%%.
      .%%%%%%%%%%.
      ^^^^^^^^^^^^
      %%%%%%%%%%%%
      `,
    ),
    "st",
  ),
  // A gauge board: one big dial and three water glasses filled to different heights, a brass wheel below.
  "gauge:5": art(
    [WOOD, BRASS, COTTON],
    `
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    %%&&&&%%W%W%W%%
    %&@@@@&%W%W%W%%
    &@@@r@@&W%T%W%%
    &@@r@@@&T%T%W%%
    &@0@@@@&T%T%T%%
    %&@@@@&%T%T%T%%
    %%&&&&%%T%T%T%%
    %%%%%%%%%%%%%%%
    %&%&%&%%00000%%
    %%&&&%%%0AAA0%%
    %&%&%&%%00000%%
    `,
  ),
  // A lighthouse lamp: tall ribbed glass round a flame, in a brass cage on a steel foot.
  "gauge:6": glowing(
    art(
      [BRASS, WIN_GLASS, STEEL, FIRE],
      `
      ......^^^^......
      ....^^^^^^^^....
      ..^^^^^^^^^^^^..
      ..%%%%%%%%%%%%..
      .%&&W&&BB&&W&&%.
      .%&W&&zBBz&&W&%.
      %&&W&zBBBBz&W&&%
      %&&W&zB**Bz&W&&%
      %&&W&zBBBBz&W&&%
      .%&W&&zBBz&&W&%.
      .%&&W&&BB&&W&&%.
      ..%%%%%%%%%%%%..
      ..^^^^^^^^^^^^..
      ????????????????
      @@@@@@@@@@@@@@@@
      `,
    ),
    "zB*",
  ),
};
