// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// All eras in order, and the catalog compiled from them.

import { compile, type Catalog } from "../catalog.ts";
import type { EraDef } from "../content.ts";
import { BRONZE } from "./bronze.ts";
import { CLASSICAL } from "./classical.ts";
import { DIGITAL } from "./digital.ts";
import { ELECTRIC } from "./electric.ts";
import { FIRE_CLAY } from "./fire-clay.ts";
import { INDUSTRIAL } from "./industrial.ts";
import { IRON } from "./iron.ts";
import { MEDIEVAL } from "./medieval.ts";
import { STEAM } from "./steam.ts";
import { STONE_AGE } from "./stone-age.ts";

export const ERAS: readonly EraDef[] = [STONE_AGE, FIRE_CLAY, BRONZE, IRON, CLASSICAL, MEDIEVAL, STEAM, ELECTRIC, INDUSTRIAL, DIGITAL];

let catalog: Catalog | null = null;

/** The game's catalog, compiled on first use. */
export function gameCatalog(): Catalog {
  return (catalog ??= compile(ERAS));
}
