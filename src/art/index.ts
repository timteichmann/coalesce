// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprites for items, spawners and machines, shaded from their masks on first use.

import { shadeMask } from "../engine/shade.ts";
import { Sprite } from "../engine/sprites.ts";
import type { Catalog } from "../game/catalog.ts";
import { FIRE_CLAY_ART } from "./fire-clay.ts";
import { CONTAINER_ART, MACHINE_ART } from "./fire-clay-structures.ts";
import { PLAN_BASE, PLAN_HIDE, planRows } from "./plans.ts";
import { PLATFORM, SPAWNER_ART } from "./spawners.ts";
import { STONE_AGE_ART, type ItemArt } from "./stone-age.ts";

/** Item art of every era. */
export const ITEM_ART: Readonly<Record<string, ItemArt>> = { ...STONE_AGE_ART, ...FIRE_CLAY_ART };

function make(name: string, art: ItemArt): Sprite {
  return new Sprite(name, art.mats.length > 0 ? shadeMask(art.rows, art.mats) : art.rows);
}

/**
 * Rows moved so their drawn pixels sit in the middle of the cell: art is
 * drawn standing on the bottom edge, but items sit in the middle of their
 * tile, so a merge or a drop lands where the eye expects. An odd spare
 * row or column goes below or to the right.
 */
export function centred(rows: readonly string[]): string[] {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  let x0 = w, x1 = -1, y0 = h, y1 = -1;
  rows.forEach((r, y) => {
    for (let x = 0; x < w; x++) {
      if (r[x] === ".") continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  });
  if (x1 < 0) return [...rows];
  const dx = Math.floor((w - (x1 - x0 + 1)) / 2) - x0;
  const dy = Math.floor((h - (y1 - y0 + 1)) / 2) - y0;
  const blank = ".".repeat(w);
  return Array.from({ length: h }, (_, y) => {
    const r = rows[y - dy];
    if (r === undefined) return blank;
    return dx >= 0 ? (".".repeat(dx) + r).slice(0, w) : r.slice(-dx) + ".".repeat(-dx);
  });
}

/** Where an item's drawn pixels end, in rows from the top of its cell. */
export function itemFoot(cat: Catalog, id: number): number {
  itemSprite(cat, id);
  return feet.get(id)!;
}

const items = new Map<number, Sprite>();
const feet = new Map<number, number>();
const spawners = new Map<number, Sprite | null>();
const machines = new Map<number, Sprite | null>();
const containers = new Map<number, Sprite>();
let platform: Sprite | null = null;

/** The sprite of an item. */
export function itemSprite(cat: Catalog, id: number): Sprite {
  let s = items.get(id);
  if (!s) {
    const key = cat.key[id]!;
    const kind = cat.plan[id]!;
    const art = kind >= 0 ? planArt(cat, kind) : ITEM_ART[key];
    if (!art) throw new Error(`no art for item "${key}"`);
    const rows = centred(art.rows);
    let foot = rows.length;
    while (foot > 0 && !/[^.]/.test(rows[foot - 1]!)) foot--;
    s = make(key, { mats: art.mats, rows });
    items.set(id, s);
    feet.set(id, foot);
  }
  return s;
}

/** A plan's art: the shared hide with its spawner's art (or, lacking that, its first item) shaded and drawn small on it. */
function planArt(cat: Catalog, kind: number): ItemArt {
  const sp = cat.spawners[kind]!;
  const own = SPAWNER_ART[sp.key] ?? ITEM_ART[cat.key[sp.items[0]!]!]!;
  const picture = own.mats.length > 0 ? shadeMask(own.rows, own.mats) : own.rows;
  return { mats: [], rows: planRows(shadeMask(PLAN_BASE, [PLAN_HIDE]), centred(picture)) };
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
