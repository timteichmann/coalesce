// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Item art for the Classical Age, drawn like the eras before: masks in 3/4
// view, shaded per material, top faces (^ ! ?) lit, details placed by
// hand. Each chain keeps its material from first level to last: white
// marble with grey veins, violet grapes turning to red wine in terracotta,
// dull blue-grey lead, warm bronze gears, sea-green glass, and automaton
// parts of bronze on wood.

import { BRONZE, CAST, CHARCOAL, COPPER, GALENA, GLASS, GRAPE, HIDE, LEAD, LEAF, MARBLE, OAK, POTTERY, WICKER, WINE, WOOD } from "./materials.ts";
import { art, type ItemArt } from "./mask.ts";

export const CLASSICAL_ART: Readonly<Record<string, ItemArt>> = {
  // ---- Marble: chips to blocks, column drums, a capital and a statue. ----
  // A marble chip: a sharp white flake.
  "marble:0": art(
    [MARBLE],
    `
    ..^^..
    .^^^^.
    ^^^^^%
    %%3%%.
    .%%%..
    `,
  ),
  // A marble slab: flat, grey veins running through it.
  "marble:1": art(
    [MARBLE],
    `
    .^^^^^^^^.
    ^^^3^^^^3^
    ^^^^^3^^^^
    %%%%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // A marble block: squared, veined all through.
  "marble:2": art(
    [MARBLE],
    `
    .^^^^^^^^.
    ^^^^3^^^^^
    ^^3^^^^^^^
    %%%%%%%%%%
    %%3%%%%%%%
    %%%3%%%%%%
    %%%%3%%%3%
    %%%%%%%%%%
    .%%%%%%%%.
    `,
  ),
  // A column drum: a round section of a column, the dowel hole in its top.
  "marble:3": art(
    [MARBLE],
    `
    ...^^^^^...
    .^^^^^^^^^.
    ^^^^^0^^^^^
    ^^^^^^^^^^^
    %^^^^^^^^^%
    %%%3%%%%%%%
    %%%%3%%%%%%
    %%%%%%%3%%%
    .%%%%%%%%%.
    ...%%%%%...
    `,
  ),
  // A fluted column, standing.
  "marble:4": art(
    [MARBLE],
    `
    ^^^^^^^^^^
    %%%%%%%%%%
    .%4%4%4%%.
    .%4%4%4%%.
    .%4%4%4%%.
    .%4%4%4%%.
    .%4%4%4%%.
    .%4%4%4%%.
    .%4%4%4%%.
    .%4%4%4%%.
    .%4%4%4%%.
    ^^^^^^^^^^
    %%%%%%%%%%
    `,
  ),
  // A capital: scrolls curling down at both ends of its top.
  "marble:5": art(
    [MARBLE],
    `
    ^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%
    ^^^%%%%%%%%^^^
    ^3^%%%%%%%%^3^
    ^^%%%%%%%%%%^^
    .%%%%%%%%%%%%.
    ...%%%%%%%%...
    ...%4%4%4%%...
    ...%4%4%4%%...
    ...%4%4%4%%...
    `,
  ),
  // A marble statue on its plinth.
  "marble:6": art(
    [MARBLE],
    `
    .....^^.....
    .....%%.....
    ......%.....
    ...^^^^^^...
    ..^%%%%%%%..
    ..%.%%%%.%..
    ..%.%%%%.%..
    ....%%%%....
    ....%%%%....
    ....%%.%%...
    ....%%.%%...
    ...%%%.%%%..
    ^^^^^^^^^^^^
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    `,
  ),

  // ---- Wine: grapes to a basket, then wine in cups, jugs and amphorae. ----
  // A grape with a scrap of stalk.
  "wine:0": art(
    [GRAPE, LEAF],
    `
    ...&..
    ..&...
    .^^^^.
    ^^^^%%
    %%%%%%
    .%%%%.
    `,
  ),
  // A bunch of grapes under a leaf.
  "wine:1": art(
    [GRAPE, LEAF],
    `
    ..!!&&&.
    .!&&&&..
    .^^%^^%.
    ^^%^^%^%
    %^^%^^%.
    .%^^%^%.
    ..%%^%..
    ...%%...
    `,
  ),
  // A wicker basket heaped with grapes.
  "wine:2": art(
    [GRAPE, WICKER],
    `
    ...^^%^^...
    ..^^%^^%^..
    .^^%^^%^^%.
    !!!!!!!!!!!
    &&x&&x&&x&&
    &x&&x&&x&&&
    &&x&&x&&x&&
    .&&&&&&&&&.
    `,
  ),
  // A shallow wine cup on a foot, red wine in it.
  "wine:3": art(
    [POTTERY, WINE],
    `
    ^^^^^^^^^^^^
    ^!!!!!!!!!!^
    %^!!!!!!!!^%
    %%%%%%%%%%%%
    .%%0%%%%0%%.
    ..%%%%%%%%..
    ....%%%%....
    .....%%.....
    ....%%%%....
    ...%%%%%%...
    `,
  ),
  // A wine jug: a round belly, a narrow neck, a handle.
  "wine:4": art(
    [POTTERY],
    `
    ....^^^^....
    ....%%%%....
    .....%%.%%..
    .....%%...%.
    ...%%%%%..%.
    ..%%%%%%%%%.
    .%%%%%%%%%..
    %%0%%%%%%%%.
    %%%000000%%.
    %%%%%%%%%%%.
    .%%%%%%%%%..
    ..%%%%%%%...
    ...%%%%%....
    `,
  ),
  // An amphora painted in black and terracotta, a frieze of figures round its belly.
  "wine:5": art(
    [CHARCOAL, POTTERY],
    `
    ....^^^^^....
    .....%%%.....
    ..%%.%%%.%%..
    .%..%%%%%..%.
    .%.%%%%%%%.%.
    ..%%%%%%%%%..
    .&&&&&&&&&&&.
    .&0&&0&&&0&&.
    .&00&00&000&.
    .&&&&&&&&&&&.
    ..%%%%%%%%%..
    ...%%%%%%%...
    ....%%%%%....
    .....%%%.....
    ....%%%%%....
    `,
  ),
  // An amphora rack: three amphorae leaning in a wooden frame.
  "wine:6": art(
    [POTTERY, WOOD],
    `
    ..^^...^^...^^..
    ..%%...%%...%%..
    .%%%%.%%%%.%%%%.
    !!!!!!!!!!!!!!!!
    &%%%%&%%%%&%%%%&
    &%00%&%00%&%00%&
    &%%%%&%%%%&%%%%&
    &%%%%&%%%%&%%%%&
    &.%%.&.%%.&.%%.&
    &..%.&..%.&..%.&
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &..............&
    `,
  ),

  // ---- Lead: grey galena to cast lead, sheets, pipes and a cistern. ----
  // Galena: a cubic ore crystal, its faces glinting.
  "lead:0": art(
    [GALENA],
    `
    .^^^^.
    ^^^^^%
    ^^^^%%
    %%%%%%
    %%%%%.
    `,
  ),
  // A lead bead: a dull, heavy drop.
  "lead:1": art(
    [LEAD],
    `
    ...^^...
    ..^^^^..
    .^^^^^^.
    ^^^^^^^^
    %%%%%%%%
    %%%%%%%%
    .%%%%%%.
    ..%%%%..
    `,
  ),
  // A lead ingot: a long trapezoid cast in a mould, its maker's stamp on top.
  "lead:2": art(
    [LEAD],
    `
    .^^^^^^^^^^^^.
    ^^^^^κκκκ^^^^^
    ^^^^^^^^^^^^^^
    .%%%%%%%%%%%%.
    ..%%%%%%%%%%..
    ..%%%%%%%%%%..
    `,
  ),
  // A lead sheet: beaten flat, one end rolled up.
  "lead:3": art(
    [LEAD],
    `
    ..........^^^^.
    .........^^^^^^
    .^^^^^^^^%%κκ%%
    ^^^^^^^^^%κκκ%%
    ^^^^^^^^^%%κκ%%
    ^^^^^^^^^^%%%%.
    %%%%%%%%%%%%%..
    .%%%%%%%%%%%...
    `,
  ),
  // A lead pipe: a long round pipe, its open end towards you.
  "lead:4": art(
    [LEAD],
    `
    ....^^^^^^^^^^^.
    ..^^^^^^^^^^^^^^
    .%%%^^^^^^^^^^^^
    %%00%%%%%%%%%%%%
    %0000%%%%%%%%%%%
    %%00%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    ..%%%%..........
    `,
  ),
  // A bundle of pipes: three stacked, their open ends towards you.
  "lead:5": art(
    [LEAD],
    `
    ....^^^^^^^^^^^.
    ...%%%^^^^^^^^^^
    ..%%00%%^^^^^^^^
    ..%0000%^^^^^^^^
    ..%%00%%^^^^^^^^
    ^^^%%%%^^^^^^^^^
    %%%%%^%%%%^^^^^^
    %%00%%%%00%%%%%%
    %0000%%0000%%%%%
    %%00%%%%00%%%%%%
    .%%%%%.%%%%%%%%.
    ..%%%...%%%%....
    `,
  ),
  // A lead cistern: a square tank with a rim, water in it.
  "lead:6": art(
    [LEAD],
    `
    .^^^^^^^^^^^^^^.
    ^^%%%%%%%%%%%%^^
    ^%TTTTTTTTTTTT%^
    ^%TUUTTTTTTUTT%^
    ^^%%%%%%%%%%%%^^
    %%%%%%%%%%%%%%%%
    %%%2%%%%%%%%2%%%
    %%%2%%%%%%%%2%%%
    %%%%%%%%%%%%%%%%
    %%%2%%%%%%%%2%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),

  // ---- Gears: bronze cogs to a gear train and a star clock. ----
  // A cog: a little toothed wheel.
  "gears:0": art(
    [CAST],
    `
    .^.^.
    ^^^^^
    .^0^.
    ^^^^^
    .^.^.
    `,
  ),
  // A gear: a bronze wheel, eight teeth round an axle hole.
  "gears:1": art(
    [CAST],
    `
    ....^^^....
    .^^.^^^.^^.
    .^^^^^^^^^.
    ..^^^^^^^..
    ^^^^%%%^^^^
    ^^^^%0%^^^^
    ^^^^%%%^^^^
    ..^^^^^^^..
    .^^^^^^^^^.
    .^^.^^^.^^.
    ....^^^....
    `,
  ),
  // A gear pair: a big bronze gear meshing with a small copper one.
  "gears:2": art(
    [CAST, COPPER],
    `
    ....^^^........
    .^^.^^^.^^.....
    .^^^^^^^^^.....
    ..^^^^^^^......
    ^^^^%%%^^^^!...
    ^^^^%0%^^!!!!!.
    ^^^^%%%^^!!&!!.
    ..^^^^^^!!&0&!!
    .^^^^^^^^!!&!!.
    .^^.^^^.^!!!!!.
    ....^^^....!...
    `,
  ),
  // A gear set: three gears meshing, pinned on a wooden board.
  "gears:3": art(
    [CAST, COPPER, WOOD],
    `
    ...........!...
    ...^^^...!!!!!.
    .^^^^^^^.!!&!!.
    .^^^^^^^!!&0&!!
    ^^^%%%^^^!!&!!.
    ^^^%0%^^^!!!!!.
    ^^^%%%^^^..^...
    .^^^^^^^.^^^^^.
    .^^^^^^^.^^%^^.
    ...^^^..^^%0%^^
    .........^^%^^.
    ???????????????
    @@@@@@@@@@@@@@@
    @@@@@@@@@@@@@@@
    `,
  ),
  // A gearbox: a wooden case, its gears showing through an opening in the front.
  "gears:4": art(
    [WOOD, CAST],
    `
    .^^^^^^^^^^^^^^.
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%000000000000%%
    %%0!!!0!0!!!!0%%
    %%0!0!00!0!0!0%%
    %%0!!!0!0!!!!0%%
    %%000000000000%%
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%..........%%.
    `,
  ),
  // A gear train: gears turning one another in a row on a wooden stand.
  "gears:5": art(
    [CAST, COPPER, WOOD],
    `
    ......^.^.......
    .....^^^^^......
    ...^^^^0^.!!!...
    .^^^^^^^^^!!!!!.
    .^^^^^^^^!!!!!!.
    ^^^%%%^!!!&&&!!!
    ^^^%0%^!!!&0&!!!
    ^^^%%%^!!!&&&!!!
    .^^^^^^^!!!!!!!.
    .^^^@^^^!!!@!!!.
    ...^@^....!@!...
    ????????????????
    @@@@@@@@@@@@@@@@
    @@@@@@@@@@@@@@@@
    `,
  ),
  // A star clock: a geared bronze dial in a wooden case, its pointer on the stars.
  "gears:6": art(
    [WOOD, BRONZE],
    `
    ^^^^^^^^^^^^^^^^
    ^^^^^^^^^^^^^^^^
    %%%%%%%%%%%%%%%%
    %%%!!!!!!!!!!%%%
    %%!&&&&*&&&&&!%%
    %!&&&&&&&&*&&&!%
    %!&*&&&0&&&&&&!%
    %!&&&&&00&&&*&!%
    %!&&&&&&00&&&&!%
    %!&&*&&&&&&&&&!%
    %%!&&&&&&&*&&!%%
    %%%!!!!!!!!!!%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),

  // ---- Glass: sea-green beads to cups, bottles, a vase and a cage cup. ----
  // A glass bead with a hole through it.
  "glass:0": art(
    [GLASS],
    `
    .^^^.
    ^^^^^
    ^^0^%
    %%%%%
    .%%%.
    `,
  ),
  // A drop of glass, still soft.
  "glass:1": art(
    [GLASS],
    `
    ...^^...
    ..^^^^..
    .^^^^^%.
    ^^^^^^%%
    ^^^^^%%%
    %%%%%%%%
    %%%%%%%%
    .%%%%%%.
    `,
  ),
  // A glass cup: wide and shallow on a short stem.
  "glass:2": art(
    [GLASS],
    `
    ^^^^^^^^^^
    ^LLLLLLLL^
    %%%%%%%%%%
    .%%%%%%%%.
    .%%%%%%%%.
    ..%%%%%%..
    ....%%....
    ...%%%%...
    `,
  ),
  // A beaker: tall and straight, a lip to pour from.
  "glass:3": art(
    [GLASS],
    `
    ^^^^^^^..
    ^LLLLL^^^
    .%%%%%%..
    .%%%%%%..
    .%%%%%%..
    .%%%%%%..
    .%%%%%%..
    .%%%%%%..
    .%%%%%%..
    .%%%%%%..
    ..%%%%...
    `,
  ),
  // A glass bottle, round-bellied, a long neck.
  "glass:4": art(
    [GLASS],
    `
    ....^^....
    ....%%....
    ....%%....
    ....%%....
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
  // A glass vase, two small handles at the neck.
  "glass:5": art(
    [GLASS],
    `
    ...^^^^^^...
    ...%LLLL%...
    .%%.%%%%.%%.
    %...%%%%...%
    .%%%%%%%%%%.
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    %%%%%%%%%%%%
    .%%%%%%%%%%.
    ..%%%%%%%%..
    ...%%%%%%...
    ..%%%%%%%%..
    `,
  ),
  // A cage cup: a cup inside a lattice of cut glass.
  "glass:6": art(
    [GLASS],
    `
    ^^^^^^^^^^^^^^
    ^LLLLLLLLLLLL^
    %%%%%%%%%%%%%%
    %.%%.%%.%%.%%%
    %%..%%..%%..%%
    %.%%.%%.%%.%%%
    %%..%%..%%..%%
    %.%%.%%.%%.%%%
    %%%%%%%%%%%%%%
    .%%%%%%%%%%%%.
    ..%%%%%%%%%%..
    .....%%%%.....
    .....%%%%.....
    ...%%%%%%%%...
    `,
  ),

  // ---- Automaton parts: a bronze pin to cams, levers, bellows and an automaton. ----
  // A pin with a round head.
  "automaton:0": art(
    [BRONZE],
    `
    .^^^.
    ^^^^%
    .%%%.
    ..%..
    ..%..
    ..%..
    `,
  ),
  // A cam: an egg-shaped wheel on a pin.
  "automaton:1": art(
    [BRONZE],
    `
    ...^^^..
    .^^^^^^.
    ^^^^^^^%
    ^^^0^^%%
    %%%%%%%%
    %%%%%%%.
    .%%%%%..
    `,
  ),
  // A lever arm on its pivot.
  "automaton:2": art(
    [BRONZE, OAK],
    `
    %%%.........
    %%%%%.......
    ..%%%%......
    ...&%%%%....
    ...&&%%%%...
    ..&&zz&%%%%.
    ..&&zz&&.%%%
    .&&&&&&&..%%
    .&&&&&&&&...
    `,
  ),
  // A cam wheel: a bronze disc with one lobe, on a wooden axle.
  "automaton:3": art(
    [CAST, OAK],
    `
    ....%%%%%....
    ..%%%%%%%%%..
    .%%%%%%%%%%%.
    .%%%0&&&0%%%%
    %%%0&&&&&0%%%
    %%%0&&h&&0%%%
    %%%0&&&&&0%%.
    .%%%0&&&0%%%.
    .%%%%%%%%%%..
    ..%%%%%%%....
    ....%%%......
    `,
  ),
  // Bellows: pleated hide between two boards, a bronze nozzle.
  "automaton:4": art(
    [HIDE, OAK, BRONZE],
    `
    .&&&&&&&&&&...
    &&&&&&&&&&&&..
    .%%a%%a%%a%%..
    .%%a%%a%%a%%@.
    .%%a%%a%%a%%@@
    .%%a%%a%%a%%@@
    .%%a%%a%%a%%@.
    .%%a%%a%%a%%..
    &&&&&&&&&&&&..
    .&&&&&&&&&&...
    `,
  ),
  // A water organ: bronze pipes over a wooden cistern.
  "automaton:5": art(
    [BRONZE, WOOD],
    `
    ^...........^.
    %.^.......^.%.
    %.%.^...^.%.%.
    %.%.%.^.%.%.%.
    %.%.%.%.%.%.%.
    %0%0%0%0%0%0%.
    %%%%%%%%%%%%%.
    !!!!!!!!!!!!!!
    &&&&&&&&&&&&&&
    &&TTTTTTTTT&&&
    &&TUUTTTTTT&&&
    &&&&&&&&&&&&&&
    .&&&&&&&&&&&&.
    `,
  ),
  // An automaton: a bronze figure on a geared wooden base.
  "automaton:6": art(
    [BRONZE, WOOD],
    `
    ......^^^.......
    ......%0%.......
    ......%%%.......
    ....^^^^^^^.....
    ...%%%%%%%%%....
    ..%.%%%%%%%.%...
    ..%.%%%%%%%.%...
    .%..%%%%%%%..%..
    ....%%%.%%%.....
    ....%%%.%%%.....
    ...%%%%.%%%%....
    !!!!!!!!!!!!!!!!
    &&&&&&&&&&&&&&&&
    &&0&&&&&&&&&0&&&
    &000&&&&&&&000&&
    .&0&&&&&&&&&0&&.
    `,
  ),
};
