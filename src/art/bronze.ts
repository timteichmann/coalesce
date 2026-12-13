// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Bronze Age (and the Iron Age's bog ore), drawn like the
// eras before: masks in 3/4 view, shaded per material, top faces (^ ! ?)
// lit, details placed by hand. Each chain has its own material and shape
// language: warm copper with green patina, blue-grey tin from dark ore,
// dark oak with green leaves, brown-gold bronze with a teal rim, bronze
// blades on wooden hafts, pale limestone cut ever squarer, oak wheels with
// bronze tyres, and rust-red bog ore roasted and hammered into iron.

import { BRONZE, COPPER, IRON, LEAF, LIMESTONE, LINEN, OAK, RUST, TIN, TIN_ORE, WOOD } from "./materials.ts";
import { art, type ItemArt } from "./mask.ts";

export const BRONZE_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Copper: warm metal, beads to ingots, with green patina. ----
  "copper:0": art(
    [COPPER],
    `
    .^^^.
    ^^h^^
    ^^^^^
    %%%%%
    .%%%.
    `,
  ),
  "copper:1": art(
    [COPPER],
    `
    ..^^^..
    .^^^^^^
    ^^^^^^^
    ^^M^^^^
    ^^^^^^^
    %%%%%%%
    .%%%M%.
    `,
  ),
  "copper:2": art(
    [COPPER],
    `
    ..^^^^^..
    .^^^^^^^.
    ^^^^^^^^^
    ^^^^^^M^^
    ^^^^^^^^^
    %%^^^^^%%
    %%%%M%%%%
    .%%%%%%%.
    `,
  ),
  "copper:3": art(
    [COPPER],
    `
    .^^^^^^^^^^.
    ^^^^^^^^^^^^
    ^^^^^^^^^^^^
    ^^^^^^^^^^^^
    %%%%%%%%%%%%
    %%%%%%%%M%%%
    .%%%%%%%%%%.
    `,
  ),
  // An oxhide ingot: a slab with four corner lugs.
  "copper:4": art(
    [COPPER],
    `
    ^^^.......^^^
    ^^^^^^^^^^^^^
    .^^^^^^^^^^^.
    .^^^^^^^^^^^.
    .^^^^^^^^^^^.
    ^^^^^^^^^^^^^
    %%%%%%%%%%%%%
    %%%.......%%%
    `,
  ),
  // Three ingots stacked crosswise.
  "copper:5": art(
    [COPPER],
    `
    ...^^^^^^^^^..
    ..^^^^^^^^^^^.
    ..%%%%%%%%%%%.
    .^^^^^^^^^^^..
    ^^^^^^^^^^^^^.
    %%%%%%%M%%%%%.
    ..^^^^^^^^^^^^
    .^^^^^^^^^^^^^
    .%%%%%%%%%%%%%
    .%%%M%%%%%%%%.
    `,
  ),
  // A hoard: a heap of ingots and rings.
  "copper:6": art(
    [COPPER],
    `
    ......^^^^......
    ....^^^^^^^^....
    ...^^^0^^0^^^...
    ..^^^^^^^^^^^^..
    ..%%%%%%M%%%%%..
    .^^^^^^^^^^^^^^.
    ^^^^0^^^^^^0^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%%M%%%%%%%M%%%%
    .%%%%%%%%%%%%%%.
    ..%%%%%%%%%%%%..
    `,
  ),

  // ---- Tin: dark ore that turns into pale blue-grey metal. ----
  "tin:0": art(
    [TIN_ORE],
    `
    ..^^^..
    .^^^^^.
    ^^^^^^^
    %%%%%%%
    .%%%%%.
    `,
  ),
  "tin:1": art(
    [TIN_ORE],
    `
    ..^^^^..
    .^^^^^^.
    ^^^^^^^^
    ^^^^^^^^
    ^^^^^^^^
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  // Cassiterite: dark crystals in a cluster.
  "tin:2": art(
    [TIN_ORE],
    `
    ...^.^...
    ..^^^^^..
    .^^4^^^^.
    ^^^^^4^^^
    ^4^^^^^^^
    %%%%%%%%%
    %%%%%%%%%
    .%%%%%%%.
    `,
  ),
  "tin:3": art(
    [TIN],
    `
    ...^^^^...
    .^^^^^^^^.
    ^^^^^^^^^^
    ^^^^^^^^^^
    ^^^^^^^^^^
    %%^^^^^^%%
    %%%%%%%%%%
    %%%%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // A bar with rounded ends.
  "tin:4": art(
    [TIN],
    `
    ..^^^^^^^^^..
    .^^^^^^^^^^^.
    ^^^^^^^^^^^^^
    ^^^^^^^^^^^^^
    ^^^^^^^^^^^^^
    %%%%%%%%%%%%%
    %%%%%%%%%%%%%
    .%%%%%%%%%%%.
    `,
  ),
  // Bars stacked crosswise.
  "tin:5": art(
    [TIN],
    `
    ...^^^^^^^^^^.
    ..^^^^^^^^^^^^
    ..%%%%%%%%%%%%
    .^^^^^^^^^^^^.
    ^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^.
    %%%%%%%%%%%%%.
    ..^^^^^^^^^^^^
    .^^^^^^^^^^^^^
    .^^^^^^^^^^^^^
    .%%%%%%%%%%%%%
    .%%%%%%%%%%%%.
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
  // A plank, grain on its face.
  "oak:3": art(
    [OAK],
    `
    .^^^^^^^^^^^
    ^^^^i^^^^i^^
    ^^i^^^^i^^^^
    ^^^^^i^^^^i^
    ^^^i^^^^i^^^
    %%%%%%%%%%%%
    .%%%%%%%%%%%
    `,
  ),
  // A beam, its square end to the front.
  "oak:4": art(
    [OAK],
    `
    0000^^^^^^^^^^
    0jk0^^^^^^^^^^
    0kj0^^^^^^^^^^
    0jk0%%%%%%%%%%
    0kj0%%%%%i%%%%
    0jk0%%%%%%%%%%
    0000%%%%%%%%%%
    `,
  ),
  // Three beams stacked, ends to the front.
  "oak:5": art(
    [OAK],
    `
    ....0000^^^^^^^
    ....0jk0^^^^^^^
    ....0kj0%%%%%%%
    ....0000%%%i%%%
    0000^^^^0000^^^
    0jk0^^^^0jk0^^^
    0kj0^^^^0kj0^^^
    0jk0%%%%0jk0%%%
    0kj0%%%%0kj0%%%
    0000%%%%0000%%%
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
  // A bun ingot.
  "bronze:3": art(
    [BRONZE],
    `
    ...^^^^^...
    .^^^^^^^^^.
    ^^^^^^^^^^^
    ^^^^^^^^^^^
    ^^^^^^^^^^^
    %^^^^^^^^^%
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A hammered sheet, a spiral worked into it.
  "bronze:4": art(
    [BRONZE],
    `
    .^^^^^^^^^^^^
    ^^^^^^^^^^^^^
    ^^^^jjjjj^^^^
    ^^^j^^^^^j^^^
    ^^^j^^jj^j^^^
    ^^^^j^^^j^^^^
    ^^^^^jjj^^^^^
    %%%%%%%%%%%%%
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
  "cutstone:1": art(
    [LIMESTONE],
    `
    ..^^^^..
    .^^^^^^.
    ^^^^^^^^
    ^^^^^^^^
    ^^^^^^^^
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  // A sett: a small square-cut paving stone.
  "cutstone:2": art(
    [LIMESTONE],
    `
    .^^^^^^^.
    ^^^^^^^^^
    ^^^^^^^^^
    ^^^^^^^^^
    %%%%%%%%%
    %%%%%%%%%
    %%%%%%%%%
    .%%%%%%%.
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
  // An ashlar: a dressed block with a drafted margin.
  "cutstone:4": art(
    [LIMESTONE],
    `
    .^^^^^^^^^^^.
    ^^^^^^^^^^^^^
    ^^eeeeeeeee^^
    ^^e^^^^^^^e^^
    ^^e^^^^^^^e^^
    ^^eeeeeeeee^^
    %%%%%%%%%%%%%
    %eeeeeeeeeee%
    %e%%%%%%%%%e%
    %eeeeeeeeeee%
    .%%%%%%%%%%%.
    `,
  ),
  // The First Column: a fluted shaft with a capital and a base.
  "cutstone:5": art(
    [LIMESTONE],
    `
    .^^^^^^^^^^.
    ^^^^^^^^^^^^
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    ..%e%e%e%e..
    ..%e%e%e%e..
    ..%e%e%e%e..
    ..%e%e%e%e..
    ..%e%e%e%e..
    ..%e%e%e%e..
    ..%e%e%e%e..
    ..%e%e%e%e..
    .^^^^^^^^^^.
    ^^^^^^^^^^^^
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  // A statue: a robed figure on a plinth.
  "cutstone:6": art(
    [LIMESTONE],
    `
    ......^^^^......
    .....^^^^^^.....
    .....%%%%%%.....
    ......%%%%......
    ....^^^^^^^^....
    ...^^^^^^^^^^...
    ...%%%%%%%%%%...
    ...%%e%%%%e%%...
    ....%%e%%e%%....
    ....%%e%%e%%....
    ....%e%%%%e%....
    ...%%e%%%%e%%...
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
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
  "iron:1": art(
    [RUST],
    `
    ..^^^^..
    .^^^^^^.
    ^^^q^^^^
    ^^^^^^q^
    ^^q^^^^^
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  // Roasted ore: darker, still glowing in its cracks.
  "iron:2": art(
    [IRON],
    `
    ..^^^^^..
    .^^^^^^^.
    ^^^r^^^^^
    ^^^^^^r^^
    ^^^^^^^^^
    %%%%%%%%%
    %%r%%%%%%
    .%%%%%%%.
    `,
  ),
  // An ore cake: roasted ore pressed flat.
  "iron:3": art(
    [IRON],
    `
    ..^^^^^^^..
    .^^^r^^^^^.
    ^^^^^^^^r^^
    ^^r^^^^^^^^
    ^^^^^^r^^^^
    ^^^^^^^^^^^
    %%%%%%%%%%%
    .%%%%%%%%%.
    `,
  ),
  // A bloom: spongy iron, slag glowing in its pores.
  "iron:4": art(
    [IRON],
    `
    ...^^^^^^...
    .^^^^r^^^^^.
    ^^r^^^^^^r^^
    ^^^^^^r^^^^^
    ^r^^^^^^^^r^
    %%%%%%%%%%%%
    %%%r%%%%r%%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),
  // A wrought bloom: hammered square and clean.
  "iron:5": art(
    [IRON],
    `
    .^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%
    %%%%%%%%%%%%%%
    %%%%%%%%%%%%%%
    .%%%%%%%%%%%%.
    `,
  ),
  // An iron hoard: a bundle of iron bars tied with rope, a ring on top.
  "iron:6": art(
    [IRON, LINEN],
    `
    ......^^^^......
    .....^^..^^.....
    ......^^^^......
    .^^^^^^!^^^^^^^.
    ^^^^^^^!^^^^^^^^
    %%%%%%%&%%%%%%%%
    ^^^^^^^!^^^^^^^^
    ^^^^^^^!^^^^^^^^
    %%%%%%%&%%%%%%%%
    ^^^^^^^!^^^^^^^^
    ^^^^^^^!^^^^^^^^
    %%%%%%%&%%%%%%%%
    %%%%%%%&%%%%%%%%
    `,
  ),
};
