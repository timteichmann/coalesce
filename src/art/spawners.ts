// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawner art, drawn like items (masks in 3/4 view, shaded per material,
// top faces lit, plus hand-placed pixels), each showing the place it yields
// from: a patch of ground filling its tile, things rising from it, the
// tallest reaching up to OVERHANG pixels into the tile behind. Every
// spawner stands on SPAWNER_BASE, a plot of dug earth in a ring of stones,
// so all sources read as one family of things set on your land, never as
// the wild around it. Spawners without their own art use PLATFORM with
// the item they spawn drawn on top (see art/index.ts).

import { FIRE_CLAY_SPAWNER_ART } from "./fire-clay-structures.ts";
import { CLASSICAL_SPAWNER_ART } from "./classical-structures.ts";
import { IRON_SPAWNER_ART } from "./iron-structures.ts";
import { MEDIEVAL_SPAWNER_ART } from "./medieval-structures.ts";
import { STEAM_SPAWNER_ART } from "./steam-structures.ts";
import { ELECTRIC_SPAWNER_ART } from "./electric-structures.ts";
import { DIGITAL_SPAWNER_ART } from "./digital-structures.ts";
import { INDUSTRIAL_SPAWNER_ART } from "./industrial-structures.ts";
import { TREE_SPAWNER_ART } from "./grown.ts";
import { tall, type ItemArt } from "./mask.ts";
import { FIBRE, SOIL, STONE, WOOD } from "./materials.ts";

export const SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  ...FIRE_CLAY_SPAWNER_ART,
  ...IRON_SPAWNER_ART,
  ...CLASSICAL_SPAWNER_ART,
  ...MEDIEVAL_SPAWNER_ART,
  ...STEAM_SPAWNER_ART,
  ...ELECTRIC_SPAWNER_ART,
  ...INDUSTRIAL_SPAWNER_ART,
  ...DIGITAL_SPAWNER_ART,
  ...TREE_SPAWNER_ART,
  // A scree slope: loose grey stones heaped high.
  scree: tall(
    [STONE],
    `
    .......^^.......
    ......^^^^......
    .....^^%%%%.....
    ....^^%%0%%%....
    ....%%%%%%%%%...
    ...^^%%%%%%%%...
    ..^^^%%%%0%%%%..
    ..%%%%%%%%%%^^..
    .^^0%%%%%%%^^%%.
    .%%%%^^^%%%%%%%.
    ^^^%%%%%%%0%%%%%
    %%%%%0%%%^^%%%%%
    %%%%%%%%%%%%%%%%
    %%%0%%%%%%%0%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A quarry: a stepped stone face with a pick leant on it.
  quarry: tall(
    [STONE, WOOD],
    `
    ....^^^^^^^.....
    ...^^%%%%%%%....
    ...%%%%%%%%%..2.
    ..^^^^^^^^^^^2V.
    ..%%%%%%%%%%&%..
    .^^^^^^^^^^&^^..
    .%%%%%%%%%%&%%..
    ^^^^^^^^^^&^^^^.
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    %%%1%%%%%%%1%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
  // A meadow: tall grass in flower.
  meadow: tall(
    [FIBRE],
    `
    ...s...A...6....
    ..sus.AzA.6*6...
    ...s.G.A.G.6..G.
    .G.G.G.G.G.G.GH.
    .GHG.GHGHG.GHG..
    ..^^^^^^^^^^^^..
    .^^%%%%%%%%%%^^.
    %%%%%%%%%%%%%%%%
    %%%%%%%%%%%%%%%%
    .%%%%%%%%%%%%%%.
    `,
  ),
};

/** The plot every spawner stands on, drawn under its own art. */
export const SPAWNER_BASE: ItemArt = tall(
  [SOIL, STONE],
  `
  ...^^^^^^^^^^...
  .^^^^^^^^^^^^^^.
  ^^^^^^^^^^^^^^^^
  &^^^^^^^^^^^^^^&
  .&&1&&1&&1&&1&&.
  `,
);

/** The stand for a spawner or machine without its own art; what it yields is drawn on top. */
export const PLATFORM: ItemArt = tall(
  [STONE],
  `
  ..^^^^^^^^^^^^..
  .^^^^^^^^^^^^^^.
  ^^^^^^^^^^^^^^^^
  ^^^^^^^^^^^^^^^^
  %%%%%%%%%%%%%%%%
  .%%%%%%%%%%%%%%.
  `,
);
