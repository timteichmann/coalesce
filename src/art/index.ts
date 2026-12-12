// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprites for items, spawners and machines, shaded from their masks on first use.

import { shadeMask } from "../engine/shade.ts";
import { Sprite } from "../engine/sprites.ts";
import type { Catalog } from "../game/catalog.ts";
import { FIRE_CLAY_ART } from "./fire-clay.ts";
import { CONTAINER_ART, MACHINE_ART } from "./fire-clay-structures.ts";
import { PLATFORM, SPAWNER_ART } from "./spawners.ts";
import { STONE_AGE_ART, type ItemArt } from "./stone-age.ts";

/** Item art of every era. */
export const ITEM_ART: Readonly<Record<string, ItemArt>> = { ...STONE_AGE_ART, ...FIRE_CLAY_ART };

function make(name: string, art: ItemArt): Sprite {
  return new Sprite(name, art.mats.length > 0 ? shadeMask(art.rows, art.mats) : art.rows);
}

const items = new Map<number, Sprite>();
const spawners = new Map<number, Sprite | null>();
const machines = new Map<number, Sprite | null>();
const containers = new Map<number, Sprite>();
let platform: Sprite | null = null;

/** The sprite of an item. */
export function itemSprite(cat: Catalog, id: number): Sprite {
  let s = items.get(id);
  if (!s) {
    const key = cat.key[id]!;
    const art = ITEM_ART[key];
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

/** A machine's own sprite (its footprint's size), or null when it has none yet. */
export function machineSprite(cat: Catalog, kind: number): Sprite | null {
  if (!machines.has(kind)) {
    const key = cat.machines[kind]!.key;
    const art = MACHINE_ART[key];
    machines.set(kind, art ? make(`machine:${key}`, art) : null);
  }
  return machines.get(kind)!;
}

/** A container's sprite. */
export function containerSprite(cat: Catalog, kind: number): Sprite {
  let s = containers.get(kind);
  if (!s) {
    const key = cat.containers[kind]!.key;
    const art = CONTAINER_ART[key];
    if (!art) throw new Error(`no art for container "${key}"`);
    s = make(`container:${key}`, art);
    containers.set(kind, s);
  }
  return s;
}

export function platformSprite(): Sprite {
  return (platform ??= make("platform", PLATFORM));
}
