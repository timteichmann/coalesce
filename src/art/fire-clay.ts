// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for Fire & Clay, drawn like the Stone Age: masks in 3/4 view,
// shaded per material, with top faces (^ ! ?) lit and details placed by
// hand. Each chain has its own material and shape language: wet earthy
// clay, clear blue water held in ever finer vessels, grey ash turning to
// black charcoal with embers, golden grain, fired red pottery with dark
// openings, pale dough baking brown, and green malachite smelted into
// glowing copper.

import { CHARCOAL, CLAY, COPPER, DOUGH, GRAIN, HIDE, MALACHITE, POTTERY, STONE, STRAW, WATER, WOOD, WOOL, ASH } from "./materials.ts";
import { art, type ItemArt } from "./mask.ts";

export const FIRE_CLAY_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Clay: soft wet earth, worked into coils and slabs. ----
  "clay:0": art(
    [CLAY],
    `
    .^^^^^.
    ^^^^^^^
    ^^^^^^^
    %%%%%%%
    .%%%%%.
    `,
  ),
  "clay:1": art(
    [CLAY],
    `
    ..^^^^..
    .^^^^^^.
    ^^^c^^^^
    ^^^^^^^^
    %^^^^^^%
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  "clay:2": art(
    [CLAY],
    `
    ...^^^...
    .^^^^^^^.
    ^^^^^^^^^
    %^^^^^^^%
    %%%%%%%%%
    %%%%%%%%%
    .%%%%%%%.
    ..%%%%%..
    `,
  ),
  // A coil, seen from above: a groove spirals in.
  "clay:3": art(
    [CLAY],
    `
    ...^^^^...
    .^^^^^^^^.
    ^^^aaaa^^^
    ^^a^^^^a^^
    ^^a^^a^a^^
    ^^^a^^a^^^
    %^^^aa^^^%
    %%%%%%%%%%
    %%%%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // A slab with a stamped mark.
  "clay:4": art(
    [CLAY],
    `
    .^^^^^^^^^^.
    ^^^^^^^^^^^^
    ^^^^aaa^^^^^
    ^^^^a^a^^^^^
    ^^^^aaa^^^^^
    ^^^^^^^^^^^^
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    `,
  ),
  // A heap, cut with a spade.
  "clay:5": art(
    [CLAY],
    `
    .....^^^^.....
    ...^^^^^^^^...
    ..^^^^^^^^^^..
    .^^^aa^^^^^^^.
    ^^^^^aa^^^^^^^
    ^^^^^^^^^aa^^^
    %%^^^^^^^^aa%%
    %%%%%%%%%%%%%%
    %%%%%%%%%%%%%%
    %%%c%%%%%%%%%%
    .%%%%%%%%%%%%.
    `,
  ),
  // A plank trough of smooth worked clay, a wooden trowel in it.
  "clay:6": art(
    [CLAY, WOOD],
    `
    .........mm.....
    ........ml......
    .!!!!!!kl!!!!!!.
    !!^^^^kl^^^^^^!!
    !!^^^^^^^^^^^^!!
    !!^^^^^^^^^^^^!!
    &&&&&&&&&&&&&&&&
    &&&&&&&&&&&&&&&&
    iiiiiiiiiiiiiiii
    &&&&&&&&&&&&&&&&
    &&&&&&&&&&&&&&&&
    .&&&........&&&.
    .&&&........&&&.
    `,
  ),

  // ---- Water: clear blue, from a drop to a holy basin. ----
  "water:0": art(
    [WATER],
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
  "water:1": art(
    [WATER],
    `
    .V..V..V.
    ..U.U.U..
    V.U%%%U.V
    .%%%%%%%.
    ^^^^^^^^^
    ^^^^^^^^^
    .%%%%%%%.
    `,
  ),
  "water:2": art(
    [WATER],
    `
    ..^^^^^^^^..
    .^^^^^^^^^^.
    ^^^^^^^^^^^^
    ^^^^^^^^^^^^
    .^^^^^^^^^^.
    ..%%%%%%%%..
    `,
  ),
  // A water skin, full and stoppered, a drop at its neck.
  "water:3": art(
    [WATER, HIDE],
    `
    .....!!.....
    .....&&.%...
    ....!!!!%%..
    ...!!!!!!%..
    ..&&&&&&&&&.
    .&&&&&&&&&&&
    &&&&&&&&&&&&
    &&&&d&&&&&&&
    &&&&&&&&&&&&
    .&&&&&&&&&&&
    ..&&&&&&&&&.
    `,
  ),
  // A hollowed log brimming with water.
  "water:4": art(
    [WATER, WOOD],
    `
    .!!!!!!!!!!!!.
    !!^^^^^^^^^^!!
    !^^^^^^^^^^^^!
    !^^^^^^^^^^^^!
    &!!!!!!!!!!!!&
    &&&&&&&&&&&&&&
    &&&i&&&&&&i&&&
    .&&&&&&&&&&&&.
    ..&&&&&&&&&&..
    `,
  ),
  // A round stone basin on a low foot.
  "water:5": art(
    [WATER, STONE],
    `
    ...!!!!!!!!!...
    .!!!^^^^^^^!!!.
    !!^^^^^^^^^^^!!
    !!^^^^^^^^^^^!!
    !!^^^^^^^^^^^!!
    .!!!^^^^^^^!!!.
    &&&!!!!!!!!!&&&
    &&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&.
    ...&&&&&&&&&...
    ....&&&&&&&....
    `,
  ),
  // The sacred basin: carved with glowing signs, the water shining.
  "water:6": art(
    [WATER, STONE],
    `
    ...!!!!!!!!!!...
    .!!!^^^^^^^^!!!.
    !!^^^^^^W^^^^^!!
    !!^^^^^WVW^^^^!!
    !!^^^^^^W^^^^^!!
    .!!!^^^^^^^^!!!.
    &&&!!!!!!!!!!&&&
    &&N&&&O&&&N&&&O&
    .&&&O&&&N&&&O&&.
    ...&&&&&&&&&&...
    .....&&&&&&.....
    .....&&&&&&.....
    ...!!!!!!!!!!...
    ...&&&&&&&&&&...
    `,
  ),

  // ---- Ash: pale grey ash, then black charcoal with ember glints. ----
  "ash:0": art(
    [ASH],
    `
    ..^^^..
    .^^^^^.
    ^^^^^^^
    %%%%%%%
    .%%%%%.
    `,
  ),
  "ash:1": art(
    [CHARCOAL],
    `
    ..^^^^..
    .^^^^^^^
    ^^^r^^^^
    ^^^^^^^^
    %%%%%%%%
    %%%r%%%%
    .%%%%%%.
    `,
  ),
  // A stick of charcoal, its cracked end to the front.
  "ash:2": art(
    [CHARCOAL],
    `
    .0220^^^^^.
    02312^^^^^^
    03r13%%%%%%
    02312%%%%%%
    03213%%%%%%
    .0220%%%%%.
    `,
  ),
  "ash:3": art(
    [CHARCOAL],
    `
    ....^^^....
    ...^^^^^^..
    ..^^^^r^^^.
    .^^^^^^^^^^
    ^^^r^^^^^^^
    %%%%%%%%%%%
    %%%%%%r%%%%
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A dark burlap sack, open, charcoal on top.
  "ash:4": art(
    [CHARCOAL, HIDE],
    `
    ...^^^^^^...
    ..^^r^^^^^..
    ..!!!!!!!!..
    .!!!!!!!!!!.
    .&&&&&&&&&&.
    &&&&&&&&&&&&
    &&a&&&&a&&&&
    &&&&&&&&&&&&
    &&&&&a&&&&a&
    &&&&&&&&&&&&
    .&&&&&&&&&&.
    ..&&&&&&&&..
    `,
  ),
  // A woven basket heaped with charcoal, embers glowing.
  "ash:5": art(
    [CHARCOAL, STRAW],
    `
    ...^^^^^^^^...
    ..^^^r^^^^^^..
    .^^^^^^^r^^^^.
    .^r^^^^^^^^r^.
    !!!!!!!!!!!!!!
    !!!!!!!!!!!!!!
    &x&x&x&x&x&x&x
    &&&&&&&&&&&&&&
    x&x&x&x&x&x&x&
    &&&&&&&&&&&&&&
    .&x&x&x&x&x&x.
    ..&&&&&&&&&&..
    `,
  ),
  // The ever-ember: a glowing coal that never dies, carried in a clay fire pot.
  "ash:6": art(
    [CHARCOAL, POTTERY],
    `
    .......B........
    ....B..A..B.....
    .....zAAAz......
    ...!!zABAz!!....
    .!!!szABAzs!!!..
    .!!!!rsAsr!!!!..
    .&&!!!!!!!!!!&&.
    .&&&&&&&&&&&&&&.
    &&&r&&&&&&&r&&&&
    &&&&r&&&&&r&&&&&
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    ..&&&&&&&&&&&&..
    ...&&&&&&&&&&...
    `,
  ),

  // ---- Grain: golden seeds, ears and sheaves, stored and crowned. ----
  "grain:0": art(
    [GRAIN],
    `
    ..^^..
    .^^^^.
    ^^^^^^
    %%y%%%
    .%y%%.
    ..%%..
    `,
  ),
  "grain:1": art(
    [GRAIN],
    `
    ...^...
    ..^%^..
    .^%^%^.
    ..^%^..
    .^%^%^.
    ..^%^..
    .^%^%^.
    ..^%^..
    ...%...
    .G.y...
    .GGy...
    ...yGG.
    ...y...
    `,
  ),
  // A sheaf: stalks tied with a band, ears fanned out.
  "grain:2": art(
    [GRAIN],
    `
    .^..^..^.
    ^%^^%^^%^
    .^%^%^%^.
    ^%^^%^^%^
    .^%^%^%^.
    ..^%^%^..
    ..yyyyy..
    ..yxyxy..
    ..kkkkk..
    ..yxyxy..
    ..yxyxy..
    .yxyxyxy.
    .xyxyxyx.
    `,
  ),
  // A stook: sheaves leant together to dry.
  "grain:3": art(
    [GRAIN],
    `
    ....^..^....
    ...^%^^%^...
    ..^%^%%^%^..
    ...^%^^%^...
    ...^^%%^^...
    ...yyxxyy...
    ..yyxkkxyy..
    ..yx.yy.xy..
    .yx.yxxy.xy.
    .yx.yxxy.xy.
    yx..yxxy..xy
    yx..yxxy..xy
    xx..xxxx..xx
    `,
  ),
  // A linen sack of grain, tied, an ear tucked in, grains spilled.
  "grain:4": art(
    [GRAIN, WOOL],
    `
    .......^....
    ......^%^...
    .....!!^!...
    .....&k&....
    ....!!!!!...
    ...!!!!!!!..
    ..&&&&&&&&&.
    .&&&&&&&&&&&
    .&&&&&&&&&&&
    .&&&&&&&&&&&
    .&&&&&&&&&&&
    ..&&&&&&&&&.
    ^.^..^^.^..^
    `,
  ),
  // A clay bin full to the brim, with lugs.
  "grain:5": art(
    [GRAIN, CLAY],
    `
    ...!!!!!!!!...
    .!!!^^^^^^!!!.
    !!^^^^^^^^^^!!
    !!^^^^^^^^^^!!
    .!!!^^^^^^!!!.
    &&&!!!!!!!!&&&
    &&&&&&&&&&&&&&
    &a&&&&&&&&&&a&
    &&&&&&&&&&&&&&
    &&&aaaaaaaa&&&
    &&&&&&&&&&&&&&
    .&&&&&&&&&&&&.
    ..&&&&&&&&&&..
    `,
  ),
  // The golden sheaf: a great shining sheaf bound in red.
  "grain:6": art(
    [GRAIN],
    `
    ..^...^..^...^..
    .^%^.^%^^%^.^%^.
    ^%^%^%^%%^%^%^%^
    .^%^%^%^^%^%^%^.
    ^%^%^%^%%^%^%^%^
    .^%^%^%^^%^%^%^.
    ^%^%^%^%%^%^%^%^
    ...^%^%^^%^%^...
    .....yyyyyy.....
    ....rrrrrrrr....
    ....qsrqqrsq....
    .....yxyyxy.....
    ....yxyxyxyxy...
    ...yxyxyxyxyxy..
    ..yxyxyxyxyxyxy.
    .yxxxxxxxxxxxxxy
    `,
  ),

  // ---- Pottery: fired red-orange, dark mouths, growing taller and finer. ----
  "pottery:0": art(
    [POTTERY],
    `
    .^^^^.
    ^hiih^
    ^^^^^^
    %%%%%%
    .%%%%.
    `,
  ),
  "pottery:1": art(
    [POTTERY],
    `
    ..^^^^^..
    ^^hhiih^^
    ^^^^^^^^^
    %%%%%%%%%
    .%%%%%%%.
    ..%%%%%..
    `,
  ),
  // A jug with a handle.
  "pottery:2": art(
    [POTTERY],
    `
    ..^^^^^..
    ..^hih^..
    ...%%%...
    ..%%%%%%.
    .%%%%%%.%
    %%%%%%%.%
    %%%%%%%%.
    %%%%%%%..
    .%%%%%%..
    ..%%%%...
    `,
  ),
  // A jar with a painted band.
  "pottery:3": art(
    [POTTERY],
    `
    ...^^^^...
    ..^^hh^^..
    ...%%%%...
    ..%%%%%%..
    .%%%%%%%%.
    %%%%%%%%%%
    %%0%%0%%0%
    %%%%%%%%%%
    %%%%%%%%%%
    .%%%%%%%%.
    ..%%%%%%..
    `,
  ),
  // An amphora: two handles, a pointed foot on a ring.
  "pottery:4": art(
    [POTTERY],
    `
    ...^^^^^^...
    ...^hhhh^...
    ....%%%%....
    .%%..%%..%%.
    .%.%%%%%%.%.
    .%%%%%%%%%%.
    ..%%%%%%%%..
    .%%%%%%%%%%.
    .%%000000%%.
    .%%%%%%%%%%.
    ..%%%%%%%%..
    ...%%%%%%...
    ....%%%%....
    ...%%%%%%...
    `,
  ),
  // A wooden rack with three jars on it.
  "pottery:5": art(
    [POTTERY, WOOD],
    `
    .^^^..^^^..^^^..
    .^h^..^h^..^h^..
    ..%....%....%...
    .%%%..%%%..%%%..
    %%%%%%%%%%%%%%%.
    %0%%%0%%%%0%%%%.
    %%%%%%%%%%%%%%%.
    .%%%..%%%..%%%..
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&............&&
    &&............&&
    &&............&&
    `,
  ),
  // The great urn: lidded, painted, with handles.
  "pottery:6": art(
    [POTTERY],
    `
    .......^^.......
    ......^^^^......
    ....^^^^^^^^....
    ....%%%%%%%%....
    ..%%.%%%%%%.%%..
    .%%.%%%%%%%%.%%.
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    .%%0%t%0%t%0%%%.
    .%%%0%0%0%0%0%%.
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    ...%%%%%%%%%%...
    .....%%%%%%.....
    ....^^^^^^^^....
    ....%%%%%%%%....
    `,
  ),

  // ---- Bread: pale flour and dough, baked golden brown. ----
  "bread:0": art(
    [DOUGH],
    `
    ..^^^..
    .^^^^^.
    ^^^^^^^
    ^^^^^^^
    %%%%%%%
    `,
  ),
  "bread:1": art(
    [DOUGH],
    `
    ..^^^^..
    .^^^^^^.
    ^^^^^^^^
    ^^l^^^^^
    ^^^^^^^^
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  "bread:2": art(
    [DOUGH],
    `
    ..^^^^^^^..
    .^^k^^^^^^.
    ^^^^^^k^^^^
    ^k^^^^^^^^^
    ^^^^^k^^^^^
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A loaf with scored top.
  "bread:3": art(
    [DOUGH],
    `
    ...^^^^^...
    .^^^^^^^^^.
    ^^^k^^^k^^^
    ^^^^k^^^k^^
    ^^^^^^^^^^^
    %%%%%%%%%%%
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A basket of loaves.
  "bread:4": art(
    [DOUGH, STRAW],
    `
    ..^^^^...^^^..
    .^^^^^^.^^^^^.
    ^^k^^^^^^^k^^^
    ^^^k^^^^^^^k^^
    !!!!!!!!!!!!!!
    &x&x&x&x&x&x&x
    &&&&&&&&&&&&&&
    x&x&x&x&x&x&x&
    .&&&&&&&&&&&&.
    ..&x&x&x&x&x..
    `,
  ),
  // A wooden board with three loaves, fresh from the oven.
  "bread:5": art(
    [DOUGH, WOOD],
    `
    .^^^^^.^^^^^.^^^
    ^^k^^^^^k^^^^^k^
    ^^^k^^^^^k^^^^^k
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    !!!!!!!!!!!!!!!!
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&&&&&&&&&&&&&&&
    .......&&.......
    .......&&.......
    `,
  ),
  // Feast bread: a braided ring, glazed and seeded, seen from above.
  "bread:6": art(
    [DOUGH],
    `
    .....^^^^^^.....
    ...^^^k^^^k^^...
    ..^^k^^^^k^^^^..
    .^^^^^yy^yy^k^^.
    ^^k^^y.....y^^^^
    ^^^^^.......^k^^
    ^k^^y.......y^^^
    ^^^^^.......^^k^
    ^^^k^y.....y^^^^
    %^^^^^yy^yy^^k^%
    %%^^k^^^^^^^^^%%
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    ....%%%%%%%%....
    `,
  ),

  // ---- Ore: green malachite, crushed and smelted into glowing copper. ----
  "ore:0": art(
    [MALACHITE],
    `
    .^^^^.
    ^^K^^^
    ^K^^K^
    %%%K%%
    .%%%%.
    `,
  ),
  // A grey stone veined with malachite.
  "ore:1": art(
    [STONE, MALACHITE],
    `
    ..^^^^^..
    .^^!!^^^.
    ^^!!^^!!^
    ^^^^^!!^^
    %%&&%%%%%
    %%%%&&%%%
    .%%%%%%%.
    `,
  ),
  // Crushed ore: a heap of green grit.
  "ore:2": art(
    [MALACHITE],
    `
    .....^^^...
    ...^^^K^^..
    ..^K^^^^K^.
    .^^^^K^^^^^
    ^^K^^^^^K^^
    %%%%%K%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A basket of ore.
  "ore:3": art(
    [MALACHITE, STRAW],
    `
    ...^^^^^...
    .^^K^^^K^^.
    ^^^^^K^^^^^
    !!!!!!!!!!!
    &x&x&x&x&x&
    &&&&&&&&&&&
    x&x&x&x&x&x
    .&&&&&&&&&.
    ..&x&x&x&..
    `,
  ),
  // A smelt charge: ore and charcoal layered in a clay bowl.
  "ore:4": art(
    [MALACHITE, CHARCOAL, CLAY],
    `
    ....^^^^^...
    ..^^^K^^^^..
    .!!!!!!!!!!.
    .^^^^K^^^K^.
    ?!!!!!!!!!!?
    ????????????
    @@@@@@@@@@@@
    @@@@@@@@@@@@
    .@@@@@@@@@@.
    ..@@@@@@@@..
    `,
  ),
  // A crucible of molten copper on glowing coals.
  "ore:5": art(
    [CLAY, CHARCOAL],
    `
    ......*.......
    .....AB.B.....
    ....^^^^^^....
    ..^^zAAABz^^..
    ..^zABBAAz^^..
    ..^^zAAAz^^^..
    ..%%%%%%%%%%..
    ...%%%%%%%%...
    ...%%%%%%%%...
    ....%%%%%%....
    .!r!!!r!!r!!!.
    !!!!r!!!!!r!!!
    &&&&&&&&&&&&&&
    `,
  ),
  // The First Copper: a shining copper bun on a stone.
  "ore:6": art(
    [COPPER, STONE],
    `
    .......*........
    ...B...*...B....
    .....^^^^^^.....
    ...^^^^^^^^^^...
    ..^^^^^^^^^^^^..
    .^^^^^^^^^^^^^^.
    .%^^^^^^^^^^^^%.
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&&.
    `,
  ),
};
