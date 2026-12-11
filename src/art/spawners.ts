// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Spawner art, drawn like items (masks shaded per material plus hand-placed
// pixels). Spawners without their own art yet use PLATFORM with the item
// they spawn drawn on top (see art/index.ts).

import type { ItemArt } from "./stone-age.ts";
import { FIBRE, STONE, WOOD } from "./materials.ts";

export const SPAWNER_ART: Readonly<Record<string, ItemArt>> = {
  scree: {
    mats: [STONE],
    rows: [
      "................",
      "................",
      ".......%%.......",
      "......%%%%......",
      ".....%%%%%%.....",
      "....%%%%%%%%....",
      "....%%%%%%%%%...",
      "...%%%%0%%%%%...",
      "..%%%%%%%%0%%%..",
      "..%%0%%%%%%%%%..",
      ".%%%%%%%0%%%%%%.",
      ".%%%%%%%%%%%0%%.",
      "%%%0%%%%%%%%%%%%",
      "%%%%%%%0%%%%%%%%",
      "%%%%%%%%%%%%0%%%",
      ".%%%%%%%%%%%%%%.",
    ],
  },
  thicket: {
    mats: [FIBRE, WOOD],
    rows: [
      "................",
      ".....%%%..%%....",
      "...%%%%%%%%%%...",
      "..%%%H%%%%%%%%..",
      ".%%%%%%%%%H%%%%.",
      ".%%H%%%%%%%%%%%.",
      "%%%%%%%%%%%%H%%%",
      "%%%%%%H%%%%%%%%%",
      "%%%%%%%%%%%%%%%%",
      ".%%%%%%%%%%%%%%.",
      "..%%%%%%%%%%%%..",
      "....&&..&&.&&...",
      "....&&..&&.&&...",
      "...&&&.&&&.&&&..",
      "..&&&&&&&&&&&&..",
      "...&&&&&&&&&&...",
    ],
  },
};

/** A low stone platform for spawners without their own art. */
export const PLATFORM: ItemArt = {
  mats: [STONE],
  rows: [
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "................",
    "..%%%%%%%%%%%%..",
    ".%%%%%%%%%%%%%%.",
    "%%%%%%%%%%%%%%%%",
    "%%%%%%%%%%%%%%%%",
    ".%%%%%%%%%%%%%%.",
    "..%%%%%%%%%%%%..",
  ],
};
