// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Bronze Age (and the Iron Age's bog ore), drawn like the
// eras before: masks in 3/4 view, shaded per material, top faces (^ ! ?)
// lit, details placed by hand. Each chain has its own material and shape
// language: blue-grey tin from dark ore, dark oak with green leaves,
// brown-gold bronze with a teal rim, bronze blades on wooden hafts, pale
// limestone cut ever squarer, oak wheels with bronze tyres, and rust-red
// bog ore roasted and hammered into iron.

import { BRONZE, CHARCOAL, CLOTH, WROUGHT, LEAF, LIMESTONE, LINEN, OAK, RUST, TIN, TIN_ORE, WOOD } from "./materials.ts";
import { art, glowing, type ItemArt } from "./mask.ts";

export const BRONZE_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Tin: dark ore that turns into pale blue-grey metal. ----
  // Tin sand: a little heap of dark grains, a few glinting.
  "tin:0": art(
    [TIN_ORE],
    `
    ...^^...
    ..^^4^^.
    .^^^^^^^
    ^4^^^^4^
    %%%%%%%%
    `,
  ),
  // A tin pebble: a dark, heavy stone with silver flecks.
  "tin:1": art(
    [TIN_ORE],
    `
    ..^^^^...
    .^^^^^^^.
    ^^^ε^^^^^
    ^^^^^^ε^^
    %%%%%%%%%
    .%%%%%%%.
    `,
  ),
  // Cassiterite: a cluster of dark crystals, their points bright.
  "tin:2": art(
    [TIN_ORE],
    `
    ...^......^...
    ..^^^..^.^^^..
    .^^^%..^^^^%..
    .^^^%%^^^%%%%.
    ^^^%%%^^^%%%%%
    %%%%%%%%%%%%%%
    .%%%%%%%%%%%%.
    `,
  ),
  // A tin lump: freshly smelted, soft and bright, poured into a round puddle.
  "tin:3": art(
    [TIN],
    `
    .....^^^^^.....
    ...^^^^^^^^^...
    .^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^
    .%%%%%%%%%%%%%.
    ..%%%%%%%%%%%..
    `,
  ),
  // A tin bar: a bright bar with rounded ends, the mould's lines on its top.
  "tin:4": art(
    [TIN],
    `
    ..^^^^^^^^^^^..
    .^^^^^^^^^^^^^.
    ^^^δδδδδδδδδ^^^
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%.
    `,
  ),
  // Tin ingots: three bars stacked crosswise.
  "tin:5": art(
    [TIN],
    `
    ....^^^^^^^....
    ...^^^^^^^^^...
    ...%%%%%%%%%...
    ...%%%%%%%%%...
    ^^^^^^^0^^^^^^^
    ^^^^^^^0^^^^^^^
    %%%%%%%0%%%%%%%
    %%%%%%%0%%%%%%%
    %%%%%%%0%%%%%%%
    .%%%%%%0%%%%%%.
    `,
  ),
  // A trove: an open slatted crate full of tin bars.
  "tin:6": art(
    [TIN, WOOD],
    `
    ..^^^^..^^^^....
    .^^^^^^^^^^^^^..
    .^^^^^^^^^^^^^^.
    !!!!!!!!!!!!!!!!
    !!^^^^^^^^^^^^!!
    !!%%%%%%%%%%%%!!
    &&&&&&&&&&&&&&&&
    &&&&&&&&&&&&&&&&
    iiiiiiiiiiiiiiii
    &&&&&&&&&&&&&&&&
    &&&&&&&&&&&&&&&&
    .&&..........&&.
    `,
  ),

  // ---- Oak: dark wood and green leaves, from an acorn to a chest. ----
  "oak:0": art(
    [OAK, WOOD],
    `
    ..k..
    .^^^.
    ^^^^^
    %%%%%
    .!!!.
    .&&&.
    ..&..
    `,
  ),
  "oak:1": art(
    [OAK, LEAF],
    `
    ....!!!!.
    ...!!!&&&
    ...^!&&&.
    ..^%.&&..
    .^%!!!...
    ^%!!&&&..
    %%.&&&...
    %..&&....
    `,
  ),
  // A bough: leaves and an acorn on a forked branch.
  "oak:2": art(
    [OAK, LEAF],
    `
    .....!!..!!
    ....!!&&!!&
    ...!!&&.&&.
    ...^&&.^%..
    ..^%..^%...
    ..^%.^%....
    .^%%^%.....
    .^%%%......
    ^%%%..k....
    %%..kjk....
    ....jjj....
    `,
  ),
  // An oak plank: a long flat board, its grain running along it.
  "oak:3": art(
    [OAK],
    `
    ...^^^^^^^^^^^
    ..^^i^^^^^i^^^
    .^^^^^^i^^^^^.
    ^^^i^^^^^^^i^.
    ^^^^^^^^^^^^..
    %%%%%%%%%%%%..
    .%%%%%%%%%%...
    `,
  ),
  // An oak beam: heavy and square, lying across, its end grain towards you.
  "oak:4": art(
    [OAK, OAK],
    `
    ........^^^^^^^
    .......^^^^^^^%
    ......^^^^^^^%%
    .....^^^^^^^%%%
    !!!!!^^^^^^%%%.
    !jjj!^^^^^%%%..
    !j!j!^^^^%%%...
    !jjj!^^^%%%....
    !!!!!^^%%%.....
    !!!!!%%%.......
    .!!!.%%........
    `,
  ),
  // An oak beam stack: three beams piled, their end grain towards you.
  "oak:5": art(
    [OAK, OAK],
    `
    ......^^^^^^^..
    .....!!!!!!^^^.
    .....!jjjj!^^^.
    .....!j!!j!%%%.
    .....!jjjj!%%..
    .^^^^!!!!!!^^^^
    !!!!!!^!!!!!!^^
    !jjjj!^!jjjj!%%
    !j!!j!%!j!!j!%%
    !jjjj!%!jjjj!%.
    !!!!!!%!!!!!!%.
    .%%%%%.%%%%%%..
    `,
  ),
  // An oak chest with bronze bands and a lock.
  "oak:6": art(
    [OAK, BRONZE],
    `
    ..^^^^^^^^^^^^..
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    ^!!^^^^^^^^^^!!^
    %&&%%%%%%%%%%&&%
    0000000000000000
    %&&%%%%!!%%%%&&%
    %&&%%%%&&%%%%&&%
    %&&%%%%%%%%%%&&%
    %&&%%%%%%%%%%&&%
    %&&%%%%%%%%%%&&%
    .&&%%%%%%%%%%&&.
    `,
  ),

  // ---- Bronze: brown-gold alloy with a teal rim, cast and hammered. ----
  "bronze:0": art(
    [BRONZE],
    `
    ..^..
    .^^^.
    ^^^^^
    ^^^^^
    %%%%%
    .%%%.
    `,
  ),
  // A bead, its hole on top.
  "bronze:1": art(
    [BRONZE],
    `
    ..^^^^..
    .^^^^^^.
    ^^^00^^^
    ^^^^^^^^
    ^^^^^^^^
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  "bronze:2": art(
    [BRONZE],
    `
    .^^^^^^^^^^
    ^^^^^^^^^^^
    ^^^^^^^^^^^
    ^^^^^^^^^^^
    %%%%%%%%%%%
    .%%%%%%%%%%
    `,
  ),
  // A bronze ingot: cast in the shape of a stretched ox hide, its corners drawn out to carry it by.
  "bronze:3": art(
    [BRONZE],
    `
    ^^.......^^
    ^^^^^^^^^^^
    .^^^^^^^^^.
    ..^^^^^^^..
    .^^^^^^^^^.
    ^^^^^^^^^^^
    %%%%%%%%%%%
    %%.......%%
    `,
  ),
  // A bronze sheet: a round disc hammered thin, tipped back, rings of hammer marks on it.
  "bronze:4": art(
    [BRONZE],
    `
    ....^^^^^....
    ..^^^^^^^^^..
    .^^^jjjjj^^^.
    .^^j^^^^^j^^.
    ^^j^^jjj^^j^^
    ^^j^j^^^j^j^^
    ^^j^^jjj^^j^^
    .^^j^^^^^j^^.
    .%%%jjjjj%%%.
    ..%%%%%%%%%..
    ....%%%%%....
    `,
  ),
  // A bell, its loop on top and its mouth showing.
  "bronze:5": art(
    [BRONZE],
    `
    .....^^.....
    ....^..^....
    ....^^^^....
    ...^^^^^^...
    ...%%%%%%...
    ..%%%%%%%%..
    ..%%%%%%%%..
    ..%%jjjj%%..
    ..%%%%%%%%..
    .%%%%%%%%%%.
    .%%%%%%%%%%.
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    ^^^iiiiii^^^
    .^^^^^^^^^^.
    `,
  ),
  // The great bell, hung in an oak frame.
  "bronze:6": art(
    [BRONZE, OAK],
    `
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&.....00.....&&
    &&.....^^.....&&
    &&....^^^^....&&
    &&...^^^^^^...&&
    &&...%%%%%%...&&
    &&..%%%%%%%%..&&
    &&..%%jjjj%%..&&
    &&..%%%%%%%%..&&
    &&.%%%%%%%%%%.&&
    &&%%%%%%%%%%%%&&
    &&^^iiiiiiii^^&&
    &&.^^^^^^^^^^.&&
    !!!..........!!!
    &&&..........&&&
    `,
  ),

  // ---- Arms: bronze blades on wooden hafts. ----
  "arms:0": art(
    [BRONZE, WOOD],
    `
    .....^
    ....^%
    ...^%.
    ..!&..
    .!&&..
    !&&...
    &&....
    `,
  ),
  // A sickle: a curved blade on a short handle.
  "arms:1": art(
    [BRONZE, WOOD],
    `
    ...^^^^^...
    ..^^%%%^^..
    .^^%...^^%.
    ^^%.....^%.
    ^%.......%.
    ^%.........
    ^^%........
    .^^%%!!!!!!
    ..^^%&&&&&&
    ...%%&&&&&.
    `,
  ),
  // A hammer: a bronze head on a haft, lying.
  "arms:2": art(
    [BRONZE, WOOD],
    `
    ..^^^^^^^^.
    ..^^^^^^^^.
    ..^^^^^^^^.
    ..%%%%%%%%.
    ..%%%%%%%%.
    .....!&&...
    ....!&&....
    ...!&&.....
    ..!&&......
    .!&&.......
    !&&........
    &&.........
    `,
  ),
  // An axe: a flared blade bound to a haft.
  "arms:3": art(
    [BRONZE, WOOD],
    `
    ......^^^^..
    .....^^^^^^.
    ....^^^^^^^^
    ...i^^^^^^^^
    ..!i^^^^^^^^
    .!&i%%%%%%%%
    .!&..%%%%%%.
    !&....%%%%..
    !&..........
    &...........
    `,
  ),
  // A sword with a ridged blade and a bronze guard.
  "arms:4": art(
    [BRONZE, WOOD],
    `
    ...........^^^
    ..........^^^%
    .........^^^%%
    ........^^^%%.
    .......^^^%%..
    ......^^^%%...
    .....^^^%%....
    ....^^^%%.....
    .^^^^^^%......
    ..^^^^%%%.....
    ...!%%..%%....
    ..!&&.........
    .!&&..........
    ^^&...........
    %%............
    `,
  ),
  // A round shield with a raised boss.
  "arms:5": art(
    [BRONZE, WOOD],
    `
    .....^^^^^.....
    ...^^^^^^^^^...
    ..^^^^^^^^^^^..
    .^^^%%%%%%%^^^.
    .^^%%%%%%%%%^^.
    ^^%%%%^^^%%%%^^
    ^^%%%^^^^^%%%^^
    ^^%%%^^^^^%%%^^
    ^^%%%%%%%%%%%^^
    .^%%%%%%%%%%%^.
    .^^%%%%%%%%%^^.
    ..%%%%%%%%%%%..
    ...%%%%%%%%%...
    .....%%%%%.....
    `,
  ),
  // A panoply: helmet, breastplate and shield on a wooden stand.
  "arms:6": art(
    [BRONZE, WOOD],
    `
    .....rrrr.......
    ....rrsrr.......
    ....^^^^^.......
    ...^^^^^^^......
    ...%%%%%%%......
    ...%0%%%0%......
    ...%%.%.%%......
    .^^^^^^^^^^^....
    ^^^^^^^^^^^^^...
    .%%%%%%%%%%%....
    .%%%j%%%j%%%.^^.
    ..%%%%%%%%%.^^^^
    ..%%%%%%%%%^%%M%
    ...%%%%%%%.^%MM%
    .....&&....^%%%.
    ...!!&&!!...^%..
    `,
  ),

  // ---- Cut stone: pale limestone, cut ever squarer, raised into a column. ----
  "cutstone:0": art(
    [LIMESTONE],
    `
    ...^^.
    .^^^^^
    ^^^^^%
    %%%%%%
    .%%%%.
    `,
  ),
  // A rough block: hewn from the quarry face, chisel marks still on it.
  "cutstone:1": art(
    [LIMESTONE],
    `
    ..^^^^^..
    .^^^^^^^.
    ^^^^^^^^%
    %%%%1%%%%
    %%%%%%%1%
    %1%%%%%%%
    .%%%%%%%.
    `,
  ),
  // Setts: small square paving stones, one resting on two.
  "cutstone:2": art(
    [LIMESTONE],
    `
    ...^^^^^...
    ...^^^^^...
    ...%%%%%...
    ...%%%%%...
    ^^^^^.^^^^^
    ^^^^^.^^^^^
    %%%%%.%%%%%
    %%%%%.%%%%%
    %%%%%.%%%%%
    `,
  ),
  // A cut block, the chisel marks still on it.
  "cutstone:3": art(
    [LIMESTONE],
    `
    .^^^^^^^^^.
    ^^^^^^^^^^^
    ^^e^^e^^e^^
    ^^^^^^^^^^^
    ^e^^e^^e^^^
    %%%%%%%%%%%
    %%%%%%%%%%%
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // Ashlar: two dressed blocks laid one on the other, a drafted margin round their top.
  "cutstone:4": art(
    [LIMESTONE],
    `
    .^^^^^^^^^^.
    ^^cccccccc^^
    ^^c^^^^^^c^^
    ^^cccccccc^^
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    000000000000
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  // The First Column: a tall red shaft, narrowing a little towards its foot, under a dark cushion capital.
  "cutstone:6": art(
    [CLOTH, LIMESTONE, CHARCOAL],
    `
    ..!!!!!!!!!!!!..
    ..&&&&&&&&&&&&..
    ...@@@@@@@@@@...
    ..@@@@@@@@@@@@..
    ...@@@@@@@@@@...
    .....%%%%%%.....
    .....%%%%%%.....
    .....%%%%%%.....
    .....%%%%%%.....
    .....%%%%%%.....
    ......%%%%%.....
    ......%%%%%.....
    ......%%%%%.....
    ...!!!!!!!!!!...
    ..!!!!!!!!!!!!..
    ..&&&&&&&&&&&&..
    `,
  ),
  // A sphinx: a lion of limestone lying on its plinth, head raised.
  "cutstone:5": art(
    [LIMESTONE, LIMESTONE],
    `
    ..^^^...........
    .^^^^%..........
    .%1^%%..........
    .%%%%%^^^^^^^...
    ..%%%^^^^^^^^^^.
    ..%%%%%%%%%%%%%^
    .%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%.
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&&&&&&&&&&&&&&&
    `,
  ),

  // ---- Wheel: oak wheels with bronze tyres, then carts and a chariot. ----
  // A solid wheel: a disc of oak, its tread to the right.
  "wheel:0": art(
    [OAK],
    `
    ..^^^..
    .%%%%%%
    %%%k%%%
    %%kjk%%
    %%%k%%%
    .%%%%%%
    ..%%%..
    `,
  ),
  // A spoked wheel with a bronze tyre.
  "wheel:1": art(
    [OAK, BRONZE],
    `
    ...!!!!...
    .!&&&&&&!.
    !&..%%..&&
    &.%.%%.%.&
    &..%%%%..&
    &%%%jj%%%&
    &..%%%%..&
    &.%.%%.%.&
    !&..%%..&&
    .&&&&&&&&.
    ...&&&&...
    `,
  ),
  // An axle: two wheels on a shaft, the far one smaller.
  "wheel:2": art(
    [OAK, BRONZE],
    `
    .........!!!.
    ........!&&&&
    ...!!!!.&.%.&
    .!&&&&&&!%%%&
    !&..%%..&&%.&
    &.%.%%.%.&&&.
    &..%%%%..&...
    &%%%jj^^^^...
    &..%%%%..&...
    &.%.%%.%.&...
    !&..%%..&&...
    .&&&&&&&&....
    ...&&&&......
    `,
  ),
  // A handcart: a box on one pair of wheels, with handles.
  "wheel:3": art(
    [OAK, BRONZE],
    `
    ..^^^^^^^^^^..
    .^^^^^^^^^^^^^
    .%%%%%%%%%%%%%
    .%%i%%%%%%i%%%
    .%%%%%%%%%%%%^
    ...!!!!...^%%%
    .!&&&&&&!.%%..
    !&..%%..&&....
    &.%%jj%%.&....
    &..%%%%..&....
    !&..%%..&&....
    .&&&&&&&&.....
    `,
  ),
  // A cart: a bigger box, two wheels, a shaft to the front.
  "wheel:4": art(
    [OAK, BRONZE],
    `
    ..^^^^^^^^^^^^..
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%i%%%%%i%%%%%i%
    %%%%%%%%%%%%%%%%
    ...!!!!!...^^^^^
    .!&&&&&&&!.%%%%%
    !&..%%%..&&.....
    &.%.%%%.%.&.....
    &%%%%jj%%%&.....
    &.%.%%%.%.&.....
    !&..%%%..&&.....
    .&&&&&&&&&......
    `,
  ),
  // A wagon: four wheels under a covered bed.
  "wheel:5": art(
    [OAK, BRONZE, LINEN],
    `
    ...??????????...
    ..????????????..
    .@@@@@@@@@@@@@@.
    .@@@@@@@@@@@@@@.
    .@@4@@@@4@@@@4@.
    .^^^^^^^^^^^^^^.
    .%%%%%%%%%%%%%%.
    .%iii%%iii%%ii%.
    %%%%%%%%%%%%%%%%
    ..!!!!....!!!!..
    .!&%%&!..!&%%&!.
    .&%jj%&..&%jj%&.
    .&&%%&&..&&%%&&.
    ..&&&&....&&&&..
    `,
  ),
  // A chariot: a light car with a curved bronze front on two spoked wheels.
  "wheel:6": art(
    [OAK, BRONZE],
    `
    ..!!!!!!........
    .!!^^^^!!.......
    .&&^^^^&&.......
    .&MjjjjM&.!!!!..
    .&MjjjjM&!&&&&!.
    .&&&&&&&&^^^^^^^
    ..%%%%%%%%%%%%%%
    ..!!!!!!!!.&%%&.
    .!&&&&&&&&!%%&..
    !&%.%%%%.%&!&...
    &%..%%%%..%&....
    &%%%%%jj%%%&....
    &%..%%%%..%&....
    !&%.%%%%.%&!....
    .!&&&&&&&&!.....
    ..&&&&&&&&......
    `,
  ),

  // ---- Iron: rust-red bog ore, roasted and hammered into iron. ----
  "iron:0": art(
    [RUST],
    `
    .^^^^.
    ^^^^^^
    ^q^^^^
    %%%%%%
    .%%%%.
    `,
  ),
  // Rust lumps: three nodules of bog ore, pitted.
  "iron:1": art(
    [RUST],
    `
    ....^^^.....
    ..^^^^^^.^^.
    .^^q^^^%^^^^
    ^^^^^%%^^q^%
    %%q%%%%%%%%%
    .%%%%%.%%%%.
    `,
  ),
  // Roasted ore: dark lumps, embers glowing in their cracks.
  "iron:2": glowing(
    art(
      [WROUGHT],
      `
      .....^^^.....
      ..^^^^^^^^^..
      .^^^^%sz%^^^.
      ^^s^^%^^%^^^^
      ^^z%%%^^^%s^^
      %%%%%%%%%%%%%
      .%%s%%%%%z%%.
      ..%%%..%%%%..
      `,
    ),
    "sz",
  ),
  // An ore cake: roasted ore pressed into a flat round cake, rust in its crust.
  "iron:3": art(
    [WROUGHT, RUST],
    `
    ....^^^^^^^....
    ..^^^^!^^^^^^..
    .^^^^^^^^^!^^^.
    ^^!^^^^^^^^^^^^
    .^^^^^!^^^^^!^.
    %%^^^^^^^^^^^%%
    %%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%.
    `,
  ),
  // A bloom: a spongy ball of fresh iron, still glowing through its pores.
  "iron:4": glowing(
    art(
      [WROUGHT],
      `
      .....^^^^^.....
      ...^^^^s^^^^...
      ..^^s^^^^zs^^..
      .^^^^^zA^^^^^^.
      .^zs^^^^^^s^^^.
      ^^^^^szAs^^^^^^
      %%%%%%%%%%%s%%%
      %%%s%%%zA%%%%%%
      %z%%%%%%%%%%s%%
      .%%%%s%%%%%%%%.
      ..%%%%%%%%%%%..
      ....%%%%%%%....
      `,
    ),
    "szAB",
  ),
  // A wrought bloom: hammered square, dented by the hammer, cooled.
  "iron:5": art(
    [WROUGHT],
    `
    ..^^^^^^^^^^^..
    .^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%
    %%2%%%%%%%%2%%%
    %%%%%%%3%%%%%%%
    %%%%%2%%%%%%%%%
    %%%%%%%%%%%%%2%
    %%3%%%%%%%%%%%%
    .%%%%%%%%%%%%%.
    `,
  ),
  // An iron hoard: flat currency bars fanned out in a bundle, bound twice with rope.
  "iron:6": art(
    [WROUGHT, LINEN],
    `
    ^^^.^^^..^^^.^^^
    .^^^.^^^^^^.^^^.
    .%%%.%%%%%%.%%%.
    ..%%%1%%%%1%%%..
    ..%%%1%%%%1%%%..
    ..&&&&&&&&&&&&..
    ..%%%1%%%%1%%%..
    ...%%1%%q%1%%...
    ...%%1%%%%1%%...
    ...&&&&&&&&&&...
    ...%%1%%%%1%%...
    ...%%1%q%%1%%...
    ...%%1%%%%1%%...
    ...%%1%%%%1%%...
    ....%%%..%%%....
    `,
  ),
};
