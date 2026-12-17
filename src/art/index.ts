// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprites for items, spawners and machines, shaded from their masks on first use.

import { shadeMask } from "../engine/shade.ts";
import { Sprite } from "../engine/sprites.ts";
import type { Catalog } from "../game/catalog.ts";
import { BRONZE_ART } from "./bronze.ts";
import { CLASSICAL_ART } from "./classical.ts";
import { FIRE_CLAY_ART } from "./fire-clay.ts";
import { IRON_ART } from "./iron.ts";
import { MEDIEVAL_ART } from "./medieval.ts";
import { CONTAINER_ART, MACHINE_ART } from "./fire-clay-structures.ts";
import { PLAN_ART } from "./plans.ts";
import { PLATFORM, SPAWNER_ART } from "./spawners.ts";
import type { ItemArt } from "./mask.ts";
import { STONE_AGE_ART } from "./stone-age.ts";

/** Item art of every era. */
export const ITEM_ART: Readonly<Record<string, ItemArt>> = { ...STONE_AGE_ART, ...FIRE_CLAY_ART, ...BRONZE_ART, ...IRON_ART, ...CLASSICAL_ART, ...MEDIEVAL_ART, ...PLAN_ART };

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
const belts = new Map<number, Sprite>();
let platform: Sprite | null = null;

/** The sprite of an item. */
export function itemSprite(cat: Catalog, id: number): Sprite {
  let s = items.get(id);
  if (!s) {
    const key = cat.key[id]!;
    const art = ITEM_ART[key];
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

/** A spawner's own sprite, or null when it uses the platform with its item on top. */
export function spawnerSprite(cat: Catalog, kind: number): Sprite | null {
  if (!spawners.has(kind)) {
    const key = cat.spawners[kind]!.key;
    const art = SPAWNER_ART[key];
    spawners.set(kind, art ? make(`spawner:${key}`, art) : null);
  }
  return spawners.get(kind)!;
}

/** A machine's own sprite, or null when it has none yet. */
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

/**
 * A mask turned to a belt's heading (0 down, 1 right, 2 left, 3 up), from
 * one drawn facing right: mirrored for left, its rows and columns swapped
 * for down, and both for up. Turned before shading, so the light still
 * comes from the top left.
 */
export function turned(rows: readonly string[], dir: number): string[] {
  const n = rows.length;
  const at = (x: number, y: number) => rows[y]![x]!;
  return Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) => (dir === 1 ? at(x, y) : dir === 2 ? at(n - 1 - x, y) : dir === 0 ? at(y, x) : at(n - 1 - y, x))).join(""),
  );
}

/** A belt's sprite for its heading (see turned); its art faces right. */
export function beltSprite(cat: Catalog, kind: number, dir: number): Sprite {
  const id = kind * 4 + dir;
  let s = belts.get(id);
  if (!s) {
    const key = cat.machines[kind]!.key;
    const art = MACHINE_ART[key];
    if (!art) throw new Error(`no art for belt "${key}"`);
    s = make(`belt:${key}:${dir}`, { mats: art.mats, rows: turned(art.rows, dir) });
    belts.set(id, s);
  }
  return s;
}

export function platformSprite(): Sprite {
  return (platform ??= make("platform", PLATFORM));
}
