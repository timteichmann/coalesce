// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Iron Age, drawn like the eras before: masks in 3/4 view,
// shaded per material, top faces (^ ! ?) lit, details placed by hand. Each
// chain keeps its material from first level to last: pale pine timber in
// dark bark, butter-yellow cheese from white milk, dark steel with a cold
// blue rim, iron tools on wooden hafts, and wooden rollers bound in iron.

import { BARK, CHEESE, IRON, MILK, PINE, RIND, STEEL, WOOD } from "./materials.ts";
import { art, type ItemArt } from "./mask.ts";

export const IRON_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Timber: pine chips to squared beams and a roof truss; pale cut wood, dark bark. ----
  "timber:0": art(
    [PINE],
    `
    .^^..^.
    ^^%.^^%
    .^^^^%.
    ^^%^^^%
    %%.%%%.
    `,
  ),
  // A split log: the pale split face up, bark below.
  "timber:1": art(
    [PINE, BARK],
    `
    .^^^^^^^.
    ^^^^^^^^^
    ^^^k^^^^^
    ^^^^^^k^^
    &&&&&&&&&
    .&&&&&&&.
    `,
  ),
  // A pine log, its pale end to the front, a drop of resin on the bark.
  "timber:2": art(
    [PINE, BARK],
    `
    ..0zz0!!!!!
    .0zAAz!!!!!!
    0zAkkAz&&y&&
    0zAkkAz&&&&&
    0zAkkAz&&&&&
    .0zAAz&&&&&&
    ..0zz0&&&&&.
    `,
  ),
  // A squared log: hewn flat on four sides and stood on end, bark left on its corners.
  "timber:3": art(
    [PINE, BARK],
    `
    .^^^^^^^.
    ^^lllll^^
    ^^l^^^l^^
    ^^lllll^^
    &%%%%%%%&
    &%%k%%%%&
    &%%%%%k%&
    &%%%%%%%&
    &%k%%%%%&
    &%%%%%%%&
    &%%%%k%%&
    .%%%%%%%.
    `,
  ),
  // A timber beam: long and clean, a mortise cut in its top for a joint.
  "timber:4": art(
    [PINE],
    `
    ..^^^^^^^^^^^^.
    .^^^^00^^^^^^^^
    ^^^^^00^^^^^^^^
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    %%%%%k%%%%%%k%%
    %%k%%%%%%%%%%%%
    .%%%%%%%%%%%%%.
    `,
  ),
  // A timber beam stack: beams stacked crosswise, an iron band round them.
  "timber:5": art(
    [PINE],
    `
    ....0000^^^^^^^
    ....0zA0^^^1^^^
    ....0Az0%%%1%%%
    ....0000%%%1%%%
    0000^^^^0000^^^
    0zA0^^^^0zA0^^^
    0Az0^^^^0Az0^^^
    0zA0%%%%0zA0%%%
    0Az0%%1%0Az0%1%
    0000%%1%0000%1%
    `,
  ),
  // A roof truss: two rafters on a tie beam, a king post, iron straps.
  "timber:6": art(
    [PINE],
    `
    .......^^.......
    ......^11%......
    .....^^%%%%.....
    ....^^%^%.%%....
    ...^^%.^%..%%...
    ..^^%..^%...%%..
    .^^%...^%....%%.
    ^^%....^%.....%%
    ^%.....^%......%
    ^^^^^^^11^^^^^^^
    1^^^^^^11^^^^^^1
    1%%%%%%%%%%%%%%1
    %%%%%%%%%%%%%%%%
    `,
  ),

  // ---- Cheese: white milk, set into curds and pressed into yellow wheels. ----
  "cheese:0": art(
    [MILK],
    `
    ..%..
    ..%..
    .%%%.
    %%%%%
    %%%%%
    %%%%%
    .%%%.
    `,
  ),
  // A milk pail: a staved wooden pail, full.
  "cheese:1": art(
    [MILK, WOOD],
    `
    ..&&&&&..
    .&.....&.
    !!!!!!!!!
    !^^^^^^^!
    !^^^^^^^!
    &&&&&&&&&
    &&1&&&1&&
    &&&&&&&&&
    &&1&&&1&&
    .&&&&&&&.
    `,
  ),
  // Curds in a wooden bowl.
  "cheese:2": art(
    [MILK, WOOD],
    `
    ...^^^^^...
    .^^^^^^^^^.
    ^^^0^^^0^^^
    ^^^^^0^^^^^
    !^^0^^^^0^!
    !!!!!!!!!!!
    &&&&&&&&&&&
    .&&&&&&&&&.
    ..&&&&&&&..
    `,
  ),
  // A soft cheese: a pale round, still damp.
  "cheese:3": art(
    [MILK],
    `
    ...^^^^^^...
    .^^^^A^^^^^.
    ^^^^^^^^A^^^
    ^^A^^^^^^^^^
    ^^^^^^A^^^A^
    %^^^^^^^^^^%
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  // A cheese wheel: yellow top, waxed rind round the side.
  "cheese:4": art(
    [CHEESE, RIND],
    `
    ...^^^^^^^...
    .^^^^^^^^^^^.
    ^^^^^^^^^^^^^
    ^^^^^^^^^^^^^
    !^^^^^^^^^^^!
    &!!!!!!!!!!!&
    &&&&&&&&&&&&&
    &&&&&&&&&&&&&
    .&&&&&&&&&&&.
    `,
  ),
  // Three wheels stacked.
  "cheese:5": art(
    [CHEESE, RIND],
    `
    ....^^^^^^....
    ...^^^^^^^^...
    ...^^^^^^^^...
    ...!!!!!!!!...
    .^^&&&&&&&&^^.
    ^^^&&&&&&&&^^^
    ^^^^^^^^^^^^^^
    !!!!!!!!!!!!!!
    &&&&&&&&&&&&&&
    &&&&&&&&&&&&&&
    !!!!!!!!!!!!!!
    &&&&&&&&&&&&&&
    &&&&&&&&&&&&&&
    .&&&&&&&&&&&&.
    `,
  ),
  // A cheese rack: a wooden shelf with wheels on two boards.
  "cheese:6": art(
    [CHEESE, RIND, WOOD],
    `
    ?..............?
    @.^^^^^..^^^^^.@
    @^^^^^^^^^^^^^^@
    @&&&&&&&&&&&&&&@
    @&&&&&&&&&&&&&&@
    ????????????????
    @@@@@@@@@@@@@@@@
    @.^^^^^..^^^^^.@
    @^^^^^^^^^^^^^^@
    @&&&&&&&&&&&&&&@
    @&&&&&&&&&&&&&&@
    ????????????????
    @@@@@@@@@@@@@@@@
    @@............@@
    @@............@@
    `,
  ),

  // ---- Steel: grey iron drawn into bars, steel with a cold blue rim. ----
  // Iron filings: a little heap of grey grains.
  "steel:0": art(
    [IRON],
    `
    ...^^...
    ..^^5^..
    .^^^^^^.
    ^5^^^^5^
    %%%%%%%%
    `,
  ),
  // An iron rod.
  "steel:1": art(
    [IRON],
    `
    ......^^^
    .....^^^%
    ....^^^%.
    ...^^^%..
    ..^^^%...
    .^^^%....
    ^^^%.....
    ^^%......
    `,
  ),
  // An iron bar: long, flat and dark, its ends hammered thick.
  "steel:2": art(
    [IRON],
    `
    .^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%
    %%%%%%%%%%%%%%
    `,
  ),
  // A steel bar: thick, cold blue, lying across the tile.
  "steel:3": art(
    [STEEL],
    `
    ..........^^^^
    ........^^^^^^
    ......^^^^^^%%
    ....^^^^^^%%%%
    ..^^^^^^%%%%%.
    ^^^^^^%%%%%...
    ^^^^%%%%%.....
    %%%%%%%.......
    .%%%%.........
    `,
  ),
  // A steel billet: a heavy block standing on end, its edges bevelled bright.
  "steel:4": art(
    [STEEL],
    `
    .^^^^^^^^^.
    ^^^^^^^^^^^
    ^^^^^^^^^^^
    %%%%%%%%%%%
    %ζ%%%%%%%%%
    %ζ%%%%%%%%%
    %ζ%%%%%%%%%
    %ζ%%%%%%%%%
    %ζ%%%%%%%%%
    %ζ%%%%%%%%%
    %ζ%%%%%%%%%
    %%%%%%%%%%%
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A stack of billets: two below, one across them on top.
  "steel:5": art(
    [STEEL],
    `
    ...^^^^^^^^^...
    ...^^^^^^^^^...
    ...%%%%%%%%%...
    ...%%%%%%%%%...
    ...%%%%%%%%%...
    ^^^^^^^0^^^^^^^
    ^^^^^^^0^^^^^^^
    %%%%%%%0%%%%%%%
    %%%%%%%0%%%%%%%
    %%%%%%%0%%%%%%%
    %%%%%%%0%%%%%%%
    .%%%%%%0%%%%%%.
    `,
  ),
  // Pattern steel: a broad sword blade, folded layers rippling along it, on a wooden grip.
  "steel:6": art(
    [STEEL, WOOD],
    `
    ...........^^^..
    ..........^^^^^.
    .........^^^γ^^%
    ........^^^γ^^%%
    .......^^γ^^^%%%
    ......^^^γ^^%%%.
    .....^^γ^^^%%%..
    ....^^^γ^^%%%...
    ...^^γ^^^%%%....
    .0.^^^γ^%%%.....
    .00^^^^%%%......
    ..00%%%%%0......
    ..&000.0000.....
    .&&&&&...00.....
    &&&&&...........
    &&&.............
    `,
  ),

  // ---- Ironware: iron tools, some on wooden hafts, up to an anvil. ----
  // A nail: a round head on a shank.
  "ironware:0": art(
    [IRON],
    `
    .^^^.
    ^^^^^
    %%%%%
    ..%..
    ..%..
    ..%..
    ..%..
    `,
  ),
  // A chisel: an iron blade in a wooden handle.
  "ironware:1": art(
    [IRON, WOOD],
    `
    .......^^
    ......^^%
    .....^^%.
    ....^^%..
    ...!!&...
    ..!!&&...
    .!!&&....
    !!&&.....
    &&&......
    `,
  ),
  // A knife: a pointed blade and a wooden grip with rivets.
  "ironware:2": art(
    [IRON, WOOD],
    `
    ..........^
    .........^%
    ........^^%
    .......^^%.
    ......^^%..
    .....^^%...
    ....^^%%...
    ...!!&.....
    ..!1&&.....
    .!!&1......
    !!&&.......
    &&&........
    `,
  ),
  // An axe head: a heavy wedge with an eye for the haft.
  "ironware:3": art(
    [IRON],
    `
    ...........^^
    .^^^^^....^^^
    ^^^^^^^^^^^^^
    ^^0^^^^^^^^^^
    ^^0^^^^^^^^^^
    %%%%%%%%%%%%%
    .%%%%%....%%%
    ...........%%
    `,
  ),
  // A saw: a toothed blade with a wooden handle.
  "ironware:4": art(
    [IRON, WOOD],
    `
    ..........!!!!.
    ^^^^^^^^^^!!&&!
    ^^^^^^^^^^!&..&
    ^^^^^^^^^^!&..&
    %%%%%%%%%%!&..&
    %%%%%%%%%%&&&&&
    %%%%%%%%%%.&&&.
    %.%.%.%.%......
    `,
  ),
  // A plough: an iron share on a wooden beam, with handles.
  "ironware:5": art(
    [IRON, WOOD],
    `
    ............!!.
    ...........!&&.
    ..........!&&..
    ...!!!!!!!&&!!.
    ..!&&&&&&&&&&&&
    ....!&.....!&..
    ....!&.....!&..
    ...^^^^....!&..
    ..^^^^^^...!&..
    .^^^^^^^^..!&..
    ^^^^^^^^^..!&..
    %%%%%%%%%%.!&..
    ..%%%%%%%%%!&..
    `,
  ),
  // An anvil on a wooden stump.
  "ironware:6": art(
    [IRON, WOOD],
    `
    ^^^^^^^^^^^^^^..
    .^^^^^^^^^^^^^^^
    ..^^^^^^^^^^^^^.
    ...%%%%%%%%%%%..
    .....%%%%%%%....
    .....%%%%%%%....
    ....%%%%%%%%%...
    ...%%%%%%%%%%%..
    ...!!!!!!!!!!!..
    ..!!!!!!!!!!!!!.
    ..&&&&&&&&&&&&&.
    ..&&i&&&&&i&&&&.
    ..&&&&&&&&&&&&&.
    ...&&&&&&&&&&&..
    `,
  ),

  // ---- Rollers: light wood bound in iron, from a peg to a geared hoist. ----
  "rollers:0": art(
    [WOOD, IRON],
    `
    .!!!.
    !!!!!
    &&&&&
    .%%%.
    .%%%.
    .%%%.
    ..%..
    `,
  ),
  // A roller: a short log, iron-banded, lying.
  "rollers:1": art(
    [WOOD, IRON],
    `
    .0mm0^^&^^
    0mllm^^&^^
    0lkkl%%&%%
    0mllm%%&%%
    .0mm0%%&%.
    `,
  ),
  // A pulley: a grooved wheel in an iron fork, a hook below.
  "rollers:2": art(
    [WOOD, IRON],
    `
    ....!!!....
    ...!&.&!...
    ..!&...&!..
    ..&%%%%%&..
    .&%%%%%%%&.
    .&%%%1%%%&.
    .&%%%%%%%&.
    ..&%%%%%&..
    ...&&&&&...
    .....&.....
    ....&&.....
    `,
  ),
  // A pulley block: a wooden block with two wheels, rope through it.
  "rollers:3": art(
    [WOOD, IRON],
    `
    .....!!.....
    ....!..!....
    .....&&.....
    ..^^^^^^^^..
    .^^^^^^^^^^.
    .%%%%%%%%%%.
    .%1%%%%%%1%.
    .%%%%%%%%%%.
    .%%%%%%%%%%.
    .%1%%%%%%1%.
    .%%%%%%%%%%.
    ..%%%%%%%%..
    ..x......x..
    ..x......x..
    `,
  ),
  // A windlass: a drum on two posts, a crank, rope wound on it.
  "rollers:4": art(
    [WOOD, IRON],
    `
    ^^..........^^.
    %%..........%%.
    %%0mm0^^^^^^%%.
    %%mllmxxxxxx%%!
    %%mllmxxxxxx%%&
    %%0mm0%%%%%%%%&
    %%..........%%&
    %%..........%%.
    ^^^^^^^^^^^^^^.
    %%%%%%%%%%%%%%.
    `,
  ),
  // A capstan: an upright drum with bars to push.
  "rollers:5": art(
    [WOOD, IRON],
    `
    ......^^^^.....
    ....^^^^^^^^...
    ^^^^^^^^^^^^^^^
    %%%%%^^^^^%%%%%
    ....%%%%%%%....
    .....&&&&&.....
    .....%%%%%.....
    .....xxxxx.....
    .....xxxxx.....
    .....%%%%%.....
    .....&&&&&.....
    ...!!!!!!!!!...
    ..!!!!!!!!!!!..
    ..&&&&&&&&&&&..
    `,
  ),
  // A geared hoist: a frame with a big gear driving a rope drum, a hook hanging.
  "rollers:6": art(
    [WOOD, IRON],
    `
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%..&&&&......%%
    %%.&!&!&&.....%%
    %%&&%%%&&&..x.%%
    %%!&%1%&!&..x.%%
    %%&&%%%&&&..x.%%
    %%.&!&!&&0mm0.%%
    %%..&&&&.mxxm.%%
    %%.......0mm0.%%
    %%...........x%%
    %%...........&%%
    %%..........&&%%
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    `,
  ),

};
