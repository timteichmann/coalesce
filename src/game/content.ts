// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The shape of game content: eras with their chains, recipes and spawners,
// written as plain data and compiled into a Catalog (catalog.ts). Items are
// named "chain:level" in content and saves, e.g. "stone:3"; the compiled
// catalog gives them numbers for speed. Names are marked with msg() so they
// can be translated when shown.

import type { Msg } from "../engine/i18n.ts";

/** Levels per chain: 0 (base) to 6, six merge steps. */
export const LEVELS = 7;

export interface ChainDef {
  readonly id: string;
  /** One name per level, 0 to 6. */
  readonly names: readonly Msg[];
  /** Sale value multiplier; > 1 for chains that start from recipes. */
  readonly value?: number;
}

/** A merge of two different items (unordered). */
export interface RecipeDef {
  readonly a: string;
  readonly b: string;
  /** An item key, or "spawner:<id>". */
  readonly out: string;
}

export interface SpawnDef {
  readonly item: string;
  readonly weight: number;
}

export interface SpawnerDef {
  readonly id: string;
  readonly name: Msg;
  readonly spawns: readonly SpawnDef[];
  /** Items held when full. */
  readonly stock: number;
  /** Seconds to refill one item. */
  readonly refill: number;
}

export interface EraDef {
  readonly id: string;
  readonly name: Msg;
  readonly currency: Msg;
  readonly chains: readonly ChainDef[];
  readonly recipes: readonly RecipeDef[];
  readonly spawners: readonly SpawnerDef[];
  /** Spawner ids the player starts the game with (first era only). */
  readonly start?: readonly string[];
  /** Merging this item opens the next era. */
  readonly goal?: string;
  /** Shells (or this era's currency) for one level-0 item. */
  readonly baseValue: number;
}
