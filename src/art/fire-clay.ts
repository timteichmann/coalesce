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
import { art, glowing, type ItemArt } from "./mask.ts";

export const FIRE_CLAY_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Clay: soft wet earth, worked into coils and slabs. ----
  // Mud: a wet splat on the ground.
  "clay:0": art(
    [CLAY],
    `
    ..^^.....
    .^^^^.^^.
    ^^^^^^^^^
    %%%%%%%%%
    .%%%.%%%.
    `,
  ),
  // A clay lump: rough, pressed by fingers.
  "clay:1": art(
    [CLAY],
    `
    ..^^^^...
    .^^^^^^^.
    ^^^a^^^^^
    ^^^^^^a^^
    %%%%%%%%%
    .%%%%%%%.
    `,
  ),
  // A clay ball: rolled smooth and round.
  "clay:2": art(
    [CLAY],
    `
    ...%%%%...
    ..%%%%%%..
    .%%%%%%%%.
    %%%%%%%%%%
    %%%%%%%%%%
    %%%%%%%%%%
    .%%%%%%%%.
    ..%%%%%%..
    `,
  ),
  // A pot built up from coils of clay, still open at the top.
  "clay:3": art(
    [CLAY],
    `
    ...^^^^^^...
    .^^^bbbb^^^.
    .^^^bbbb^^^.
    ..%^^^^^^%..
    .cccccccccc.
    .%%%%%%%%%%.
    .cccccccccc.
    .%%%%%%%%%%.
    ..cccccccc..
    ..%%%%%%%%..
    `,
  ),
  // A clay slab: rolled flat into a wide tile, a maker's mark pressed in its top.
  "clay:4": art(
    [CLAY],
    `
    ...^^^^^^^^^^^
    ..^^^^^^^^^^^^
    .^^^^^aaa^^^^^
    ^^^^^^a^a^^^^.
    ^^^^^^aaa^^^^.
    ^^^^^^^^^^^^..
    %%%%%%%%%%%%..
    .%%%%%%%%%%...
    `,
  ),
  // A clay heap: dug clay piled high, a wooden paddle stuck in it.
  "clay:5": art(
    [CLAY, WOOD],
    `
    ......&.......
    .....&&.......
    ...^^&^^..^^..
    ..^^^&^^^^^^^.
    .^^^^&^^^^^^^^
    ^^^^^^^^a^^^^^
    ^^a^^^^^^^^^^^
    %%%%%%%%%%%%%%
    %%%%%%%a%%%%%%
    %%%%%%%%%%%%%%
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
  // A water skin: a full hide bag with a bound neck and a strap, dripping.
  "water:3": art(
    [HIDE],
    `
    .........jk.
    ..kk.....%%k
    .k..k..l%%%.
    .k...%%%%l%.
    .k.%%%%%%%..
    ..%%%%%%%%..
    .%%%b%%%%%..
    %%%%%b%%%%..
    %%%%%%%%%%..
    .%%%%%%%%.U.
    ...%%%%%..V.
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
  // A cinder: a porous black lump still glowing inside.
  "ash:1": glowing(
    art(
      [CHARCOAL],
      `
      ..^^^^..
      .^^s^^^^
      ^^^^^z^^
      ^s^^^^^^
      %%%%%s%%
      %%z%%%%%
      .%%%%%%.
      `,
    ),
    "sz",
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
  // A charcoal heap: broken black chunks piled up, glinting.
  "ash:3": art(
    [CHARCOAL],
    `
    ......^^......
    ...^^.^^^.^^..
    ..^^^^^0^^^^^.
    .^^0^^^^^^0^^^
    ^^^^^^0^^^^^^^
    %%%%0%%%%%%0%%
    %0%%%%%0%%%%%%
    %%%%%%%%%%%%%%
    .%%%%%%%%%%%%.
    `,
  ),
  // A charcoal sack: a full leather sack, black lumps heaped at its open top.
  "ash:4": art(
    [CHARCOAL, HIDE],
    `
    ....^^^^^^^...
    ...^^^r^^^^^..
    ...!!!!!!!!!..
    ..!!!!!!!!!!!.
    ..&&&&&&&&&&&.
    .&&&&&&&&&&&&&
    .&&a&&&&&a&&&&
    &&&&&&&&&&&&&&
    &&&&&&a&&&&&a&
    &&&&&&&&&&&&&&
    .&&&&&&&&&&&&.
    ..&&&&&&&&&&..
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

  // ---- Grain: golden seeds, ears and sheaves, then bread. ----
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
  // A linen sack of grain, tied, an ear tucked in, grains spilled.
  "grain:3": art(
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
  // A storage jar: squat and wide, a lid on top, black bands painted round it.
  "pottery:3": art(
    [POTTERY],
    `
    ....^^^....
    ...%%%%%...
    .^^^^^^^^^.
    ^^^^^^^^^^^
    %%%%%%%%%%%
    %000000000%
    %%%%%%%%%%%
    %%0%0%0%0%%
    %%%%%%%%%%%
    .%%%%%%%%%.
    ..%%%%%%%..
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

  // A basket of loaves.
  "grain:4": art(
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
  // A scored loaf on a board, a knife's cut slice beside it.
  "grain:5": art(
    [DOUGH, WOOD],
    `
    .....%%%%%%.....
    ...%%%n%%n%%%...
    ..%%n%%n%%n%%%..
    .%%%n%%n%%n%%%%.
    .%%%%%%%%%%%%%%.
    .%%%%%%%%%%%%%%.
    !!%%%%%%%%%%%%!!
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&..........&&.
    `,
  ),
  // Feast bread: a braided ring, glazed and seeded, seen from above.
  "grain:6": art(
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
  // The First Copper: a gleaming ingot on the coals it was poured over.
  "ore:6": glowing(
    art(
      [COPPER, CHARCOAL],
      `
      ...B............
      ..BBB......B....
      ...B............
      ....^^^^^^^^....
      ...^^^^^^^^^^...
      ..^^^^^^^^^^^^..
      ..%%%%%%%%%%%%..
      .%%%%%%%%%%%%%%.
      .%%%%%%%%%%%%%%.
      %%%%%%%%%%%%%%%%
      &&&&&&&&&&&&&&&&
      &&s&&z&&&s&&z&&&
      .&&&&s&&&&&z&&&.
      `,
    ),
    "szB",
  ),
};
