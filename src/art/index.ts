// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprites for items and spawners, shaded from their masks on first use.

import { shadeMask } from "../engine/shade.ts";
import { Sprite } from "../engine/sprites.ts";
import type { Catalog } from "../game/catalog.ts";
import { PLATFORM, SPAWNER_ART } from "./spawners.ts";
import { STONE_AGE_ART, type ItemArt } from "./stone-age.ts";

const ALL_ITEMS: Readonly<Record<string, ItemArt>> = { ...STONE_AGE_ART };

function make(name: string, art: ItemArt): Sprite {
  return new Sprite(name, art.mats.length > 0 ? shadeMask(art.rows, art.mats) : art.rows);
}

const items = new Map<number, Sprite>();
const spawners = new Map<number, Sprite | null>();
let platform: Sprite | null = null;

/** The sprite of an item. */
export function itemSprite(cat: Catalog, id: number): Sprite {
  let s = items.get(id);
  if (!s) {
    const key = cat.key[id]!;
    const art = ALL_ITEMS[key];
    if (!art) throw new Error(`no art for item "${key}"`);
    s = make(key, art);
    items.set(id, s);
  }
  return s;
}

/** A spawner's own sprite, or null when it uses the platform with its item on top. */
export function spawnerSprite(cat: Catalog, kind: number): Sprite | null {
  if (!spawners.has(kind)) {
    const key = cat.spawners[kind]!.key;
    const art = SPAWNER_ART[key];
    spawners.set(kind, art ? make(`spawner:${key}`, art) : null);
  }
  return spawners.get(kind)!;
}

export function platformSprite(): Sprite {
  return (platform ??= make("platform", PLATFORM));
}
