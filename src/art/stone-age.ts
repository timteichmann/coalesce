// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Stone Age, drawn by hand as masks in 3/4 view: material
// symbols (% & @, their top faces ^ ! ?) shaded by engine/shade.ts, and
// palette keys placed by hand (cracks, moss, leaves, glyphs, flames). Each
// chain keeps its own shape language and materials so its items read as
// one family; every level is bigger or finer than the one before, and each
// is something that could lie on one tile.

import { BERRY, FIBRE, FLINT, HIDE, LIMESTONE, OBSIDIAN, STONE, STRAW, WOOD } from "./materials.ts";
import { art, glowing, type ItemArt } from "./mask.ts";

export const STONE_AGE_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Stone: grey and rounded, mossy when big, carved at the top. ----
  "stone:0": art(
    [STONE],
    `
    .^^^^.
    ^^^^^^
    %^^^^%
    %%%%%%
    .%%%%.
    `,
  ),
  // A stone: flat and angular, broken from a bigger one.
  "stone:1": art(
    [STONE],
    `
    ..^^^^^^..
    .^^^^^^^^^
    ^^^^^^^^^%
    %%%%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // Cobbles: three round stones, one resting on two.
  "stone:2": art(
    [STONE],
    `
    ....^^^^....
    ...^^^^^^...
    ...%%%%%%%..
    .^^^^%%%^^^.
    ^^^^^^0^^^^^
    %%%%%%0%%%%%
    %%%%%%0%%%%%
    .%%%%%.%%%%.
    `,
  ),
  // A rock: tall and angular, cracked, a little lichen on its top.
  "stone:3": art(
    [STONE],
    `
    .....^^^....
    ....^^^^^...
    ...^^^H^^%..
    ..^^^^G^^%%.
    .^^^^^^^%%%%
    ^^^^^^^%%%%%
    ^^^^^^%%1%%%
    %%%^^%%%1%%%
    %%%%%%%1%%%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  "stone:4": art(
    [STONE],
    `
    ....^^^^^....
    ..^^^^GH^^^..
    .^^^FGGHG^^^.
    ^^^^^FG^^^^^^
    ^^^^^^^^^^^^^
    %%^^^^^^^^^%%
    %%%%%%%%%%%%%
    %%%%%%1%%%%%%
    %%%%%1%%%%%%%
    .%%%%%%%%%%%.
    ..%%%%%%%%%..
    `,
  ),
  // A cairn: three stones stacked, moss on the top one.
  "stone:5": art(
    [STONE],
    `
    .....^^^^.....
    ....^^GH^^....
    ....%%FG%%....
    ....%%%%%%....
    ...^^^^^^^^...
    ..^^^^^^^^^^..
    ..%%%%%%%%%%..
    ..%%%%1%%%%%..
    .^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%
    %%%%%%%%1%%%%%
    %%%%%%%%%%%%%%
    .%%%%%%%%%%%%.
    `,
  ),
  // A carved stone: a standing stone with a glowing spiral, on a slab.
  "stone:6": art(
    [STONE],
    `
    .....^^^^^^.....
    ....^^^^^^^^....
    ...^^^^^^^^^^...
    ...%%%%%%%%%%...
    ...%%%NOON%%%...
    ...%%NO%%ON%%...
    ...%%O%NO%O%%...
    ...%%O%O%%O%%...
    ...%%NO%NO%%%...
    ...%%%NO%%%%%...
    ...%%%%%%%%%%...
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%%%FG%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),

  // ---- Wood: diagonal sticks, then logs with ringed ends. ----
  "wood:0": art(
    [WOOD],
    `
    ....GH
    ...^^G
    ..^^%.
    .^^%..
    ^^%...
    .%....
    `,
  ),
  "wood:1": art(
    [WOOD],
    `
    .......^^
    ......^^%
    .....^^%%
    ....^^%%.
    ...^^%%..
    ..^^%%...
    .^^%%....
    ^^%%.....
    .%%......
    `,
  ),
  "wood:2": art(
    [WOOD],
    `
    ........GHG
    ....^...HGH
    ....^^.^^G.
    .....^^^%%.
    ....^^^%%..
    ...^^^%%...
    ..^^^%%....
    .^^^%%.....
    ^^^%%......
    .%%%.......
    `,
  ),
  // A pole: a long straight shaft, forked at one end, its other end cut to a point.
  "wood:3": art(
    [WOOD],
    `
    ^^............
    ^^^...........
    .^^^^^^^^^^^^.
    ..^^^^j^^^^^^^
    ..%%%%%%%%j%%.
    .%%%%%%%%%%%..
    %%%...........
    %%............
    `,
  ),
  "wood:4": art(
    [WOOD],
    `
    ..0mm0^^^^^^^.
    .0mllm^^^^^^^^
    0mlkklm%%%%%%%
    0lkjjkl%%i%%%%
    0lkjjkl%%%%%i%
    0mlkklm%%%%%%%
    .0mllm%%%%%%%.
    ..0mm0%%%%%%..
    `,
  ),
  // Three logs stacked, ends to the front.
  "wood:5": art(
    [WOOD],
    `
    ....0mmm0^^^^^^
    ....mlklm%%%%%%
    ....mlklm%%i%%%
    ....0mmm0%%%%%%
    ..0mmm0^^^^^^^^
    ..mlklm%%%%%%%%
    ..mlklm%%%%i%%%
    ..0mmm0%%%%%%%%
    0mmm0^^^^^^^^^^
    mlklm%%%%%%%%%%
    mlklm%%i%%%%%%%
    0mmm0%%%%%%%%%%
    `,
  ),
  // A heartwood log: a great round of trunk standing on end, rings round its dark heart.
  "wood:6": art(
    [WOOD],
    `
    .....^^^^^.....
    ...^^^^^^^^^...
    ..^^^jjjjj^^^..
    .^^jj^^^^^jj^^.
    .^^j^^hhh^^j^^.
    ^^^j^^hhh^^j^^^
    %^^jj^^^^^jj^^%
    %%^^^jjjjj^^^%%
    %%%%^^^^^^^%%%%
    %%%%%%%%%%%%%%%
    %%%%%i%%%%%%i%%
    %i%%%%%%%i%%%%%
    %%%%%%i%%%%%%%%
    %%%%%%%%%%%%i%%
    .%%%%%%%%%%%%%.
    ...%%%%%%%%%...
    `,
  ),

  // ---- Flint: dark blue and sharp, knapped into facets and blades. ----
  "flint:0": art(
    [FLINT],
    `
    ...^..
    ..^^^.
    .^^^^^
    ^^^%%%
    %%%%%.
    `,
  ),
  "flint:1": art(
    [FLINT],
    `
    .....^^..
    ....^V^^.
    ...^V^^^^
    ..^V^^^^^
    .^V^^^%%%
    %%%%%%%%.
    .%%%%%%..
    `,
  ),
  // A flint nodule: knobbly white chalk crust, broken open on the front to the dark flint inside.
  "flint:2": art(
    [FLINT, LIMESTONE],
    `
    ..!!!!!..
    .!!!!!!!!
    !!!!!!!!!
    &&&^^^^&&
    &&^V^^^^&
    &&%%%%%%&
    .&&%%%&&.
    ..&&&&&..
    `,
  ),
  // A flint core: a squat dark lump, flake scars struck all over it.
  "flint:3": art(
    [FLINT],
    `
    ...^^^^^....
    .^^^V^^^^^..
    ^^^^^V^^V^^.
    ^^V^^^^^^^^^
    %%%%%V%%%%%%
    %%%%%%%%1%%%
    .%%%1%%%%%%.
    ..%%%%%%%%..
    `,
  ),
  // A blade core: a prism with long blade scars down its sides.
  "flint:4": art(
    [FLINT],
    `
    .....^^.....
    ....^^^^....
    ...^^^^^^...
    ...^^^^^^^..
    ..%V%V%1%%..
    ..%V%V%1%%%.
    .%%V%V%%1%%.
    .%%V%V%%1%%%
    .%%V%%V%1%%%
    ..%V%%V%%1%.
    ..%%%%%%%%%.
    ...%%%%%%%..
    `,
  ),
  // A hoard: blades standing in a hide pouch.
  "flint:5": art(
    [FLINT, HIDE],
    `
    ...^.^..^.^....
    ..^V^V^^V^V^...
    ..^V^V^^V^V^...
    ..%V%V%%V%V%...
    .!!!!!!!!!!!!!.
    !!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&
    &&&&&a&&&&a&&&&
    &&&&&&&&&&&&&&&
    .&&&&&&&&&&&&&.
    ..&&&&&&&&&&&..
    `,
  ),
  // The obsidian heart: a cut black gem with a violet glow inside.
  "flint:6": art(
    [OBSIDIAN],
    `
    ....^^^^^^^^....
    ..^^^^^^^^^^^^..
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%9%%%%%%9%%%%
    %%%%%9%%%%9%%%%%
    .%%%%%9##9%%%%%.
    ..%%%%%##%%%%%..
    ...%%%%99%%%%...
    ....%%%%%%%%....
    .....%%%%%%.....
    ......%%%%......
    .......%%.......
    `,
  ),

  // ---- Fibre: green blades, then twisted cord coiled and knotted into nets. ----
  "fibre:0": art(
    [FIBRE],
    `
    ....^
    ...^^
    ...^%
    ..^^%
    ..^%.
    .^^%.
    .^%..
    ^^%..
    %%...
    `,
  ),
  "fibre:1": art(
    [FIBRE],
    `
    .^...^..
    .^^.^^.^
    ..^^^.^^
    ..^^%^^.
    ...^%%..
    ..^^%%%.
    .^^%%%%.
    .%%%%%%.
    ..%%%%..
    `,
  ),
  // A bundle tied with a straw band.
  "fibre:2": art(
    [FIBRE, STRAW],
    `
    .^.^.^.^.
    .^^^^^^^.
    .^^^^^^^.
    .%%%%%%%.
    .!!!!!!!.
    .&&&&&&&.
    .%%%%%%%.
    .%%%%%%%.
    .%%%%%%%.
    ..%%%%%..
    `,
  ),
  // Cord: twisted fibre wound round a stick.
  "fibre:3": art(
    [FIBRE, WOOD],
    `
    ...^^^^^^^...
    ..^^E^^E^^E..
    ..^E^^E^^E^..
    &^^^E^^E^^E^&
    &%%E%%E%%E%%&
    ..%E%%E%%E%..
    ..%%E%%E%%%..
    ...%%%%%%%...
    `,
  ),
  "fibre:4": art(
    [FIBRE],
    `
    ....^^^^^....
    ..^^^^^^^^^..
    .^^^^000^^^^.
    ^^^00^^^00^^^
    ^^0^^^^^^^0^^
    ^^0^^000^^0^^
    ^^^0^^^^^0^^^
    %^^^00000^^^%
    %%^^^^^^^^^%%
    .%%%%%%%%%%%G
    ..%%%%%%%%%FG
    `,
  ),
  // A net: knotted cord heaped up, cork floats caught in it.
  "fibre:5": art(
    [FIBRE],
    `
    .....%%%k%%.....
    ....%.%.%.%.....
    ...%%%%%%%%%k...
    ..%k%.%.%.%.%...
    .%%%%%%%%%%%%%%.
    ..%.%.%.%.%.%.%.
    %%%%%%%%%%%%%%%%
    %.%.%.%.%.%.%.%.
    %%%%%%%%%%%%%%%%
    %.%.%.%.%.%.%.%.
    %%%%%%%%%%%%%%%%
    `,
  ),
  // A great net: hung between two posts to dry, cork floats along its top, stones weighting its foot.
  "fibre:6": art(
    [FIBRE, WOOD],
    `
    !!!!!!!!!!!!!!!!
    &&%k%%%k%%%k%%&&
    &&%.%.%.%.%.%.&&
    &&%%%%%%%%%%%%&&
    &&%.%.%.%.%.%.&&
    &&%%%%%%%%%%%%&&
    &&%.%.%.%.%.%.&&
    &&%%%%%%%%%%%%&&
    &&%.%.%.%.%.%.&&
    &&%%%%%%%%%%%%&&
    &&%.%.%.%.%.%.&&
    &&3%%%3%%%3%%3&&
    &&............&&
    &..............&
    `,
  ),

  // ---- Berries: red and round, then heaped in a leaf, a pouch, baskets. ----
  "berries:0": art(
    [BERRY],
    `
    ..GH..
    .%%G%.
    %%%%%%
    %%%%%%
    %%%%%%
    .%%%%.
    `,
  ),
  "berries:1": art(
    [BERRY],
    `
    ....GH..
    ..%%G%%.
    .%%%%%%%
    .%%%0%%%
    %%%0%%%%
    %%%0%%%%
    .%%%%%%.
    ..%%%%..
    `,
  ),
  // A handful on a leaf.
  "berries:2": art(
    [BERRY, FIBRE],
    `
    ..GH..GH..
    .%%%0%%%..
    %%%%0%%%%.
    %%0%%%%0%%
    !!%%%%%%!!
    !!!!!!!!!!
    .&&&&&&&&.
    ..&&&&&&..
    `,
  ),
  "berries:3": art(
    [BERRY],
    `
    ....%%%....
    ...%%0%%%..
    ..%0%%%0%%.
    .%%%%0%%%%.
    %%0%%%%%0%%
    %%%%%0%%%%%
    %0%%%%%%0%%
    .%%%%0%%%%.
    ..%%%%%%%..
    `,
  ),
  // A hide pouch, open and full.
  "berries:4": art(
    [BERRY, HIDE],
    `
    ...%%%%%%...
    ..%0%%%0%%..
    .%%%%0%%%%%.
    .!!!!!!!!!!.
    !!!!!!!!!!!!
    &&&&&&&&&&&&
    &&&&&a&&&&&&
    &&&&&&&&&&&&
    &&&&&&&&&&&&
    .&&&&&&&&&&.
    ..&&&&&&&&..
    `,
  ),
  // A woven basket heaped with berries.
  "berries:5": art(
    [BERRY, STRAW],
    `
    .GH..%%%%..HG.
    ..%%%0%%%0%%..
    .%%0%%%%0%%%%.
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
  // An offering: a carved wooden bowl on a foot, heaped high.
  "berries:6": art(
    [BERRY, WOOD],
    `
    ...GH..%%%..HG..
    ....G.%%0%%.G...
    ....%%%0%%%%%...
    ...%0%%%%0%%%%..
    ..%%%%0%%%%0%%%.
    .%%0%%%%%0%%%%%.
    !!!!!!!!!!!!!!!!
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    .&&&k&&&&&&k&&&.
    ..&&&&&&&&&&&&..
    ....&&&&&&&&....
    .....&&&&&&.....
    ...!!!!!!!!!!...
    ...&&&&&&&&&&...
    `,
  ),

  // ---- Fire: from a spark to the First Flame, each fire bigger and hotter. ----
  "fire:0": art(
    [],
    `
    ...0...
    ..0B0..
    ..0B0..
    00B*B00
    AB***BA
    00B*B00
    ..0B0..
    ..0A0..
    ...0...
    `,
  ),
  // Tinder: a nest of dry straw with a first flame.
  "fire:1": art(
    [STRAW],
    `
    ....B....
    ...BAB...
    ..^^B^^..
    .^^x^^x^.
    ^^^^^^^^^
    %%x%%%x%%
    .%%%%%%%.
    `,
  ),
  // Kindling: a tied bundle of split sticks, just catching.
  "fire:2": art(
    [WOOD, FIBRE],
    `
    .....B.....
    ....zAB....
    .0m0rz!^^^.
    0mlm%%&%%%%
    .0m0^^!^^^^
    .0m0%%&%%%%
    0mlm%%&%%%%
    .0m0%%&%%%.
    `,
  ),
  // Embers glowing in a ring of small stones.
  "fire:3": art(
    [STONE],
    `
    ....000000....
    ..00szs0zs00..
    .0zA1zs1zAsz0.
    0s1Azs1zAs1zs0
    0zs121szs1zA10
    ^^s1zAs12szs^^
    %%^^zs1zs1^^%%
    .%%%^^^^^^%%%.
    ..%%%%%%%%%%..
    `,
  ),
  // A campfire: crossed logs in a ring of stones.
  "fire:4": art(
    [WOOD, STONE],
    `
    .......B.......
    ......BA..B....
    .....zAB.BA....
    .....zAAzAz....
    ....zAABAAzs...
    ....szABABzs...
    ...rszAAAzsr...
    ..^^rszAzsr^^..
    .^^%%%%%%%%%^^.
    !!!%%!!!!!%%!!!
    &&&!!&&&&&!!&&&
    &&&&&&&&&&&&&&&
    .&&&&.&&&&.&&&.
    `,
  ),
  // A bonfire: logs leaned into a tall cone, flames roaring up out of it.
  "fire:5": glowing(
    art(
      [WOOD, STONE],
      `
      .......B........
      ......BAB.......
      .....zAAAz......
      .....zABAz..B...
      ....zAABAAz.A...
      ....zABBBAz.....
      ...szAABAAzs....
      ...s%AAAAA%s....
      ..rs%%zAz%%sr...
      ..r%%.%z%.%%r...
      ..%%..%%%..%%...
      .%%..%%.%%..%%..
      %%..%%...%%..%%.
      &&&&&&&&&&&&&&&.
      .&&&&&&&&&&&&&..
      `,
    ),
    "rszAB*",
  ),
  // The First Flame: a white-hot flame on a stone altar.
  "fire:6": art(
    [STONE],
    `
    .......*........
    ......B*B.......
    .....BA*AB......
    ....zBA*ABz.....
    ...zBAB*BABz....
    ..szAB***BAzs...
    ..rszAB*BAzsr...
    .^rsszABAzssr^..
    ^^^rszAAAzsr^^^.
    ^^^^rsszssr^^^^.
    %5%5%5%5%5%5%5%.
    .%%%%%%%%%%%%%..
    ..%%%%%%%%%%%...
    .^^^^^^^^^^^^^^.
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
};

// Flames and embers give light.
for (const key of Object.keys(STONE_AGE_ART)) {
  if (key.startsWith("fire:")) (STONE_AGE_ART as Record<string, ItemArt>)[key] = glowing(STONE_AGE_ART[key]!, "rszAB*");
}
