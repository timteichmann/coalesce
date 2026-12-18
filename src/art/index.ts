// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprites for items, spawners and machines, shaded from their masks on first use.

import { shadeMask } from "../engine/shade.ts";
import { Sprite } from "../engine/sprites.ts";
import type { Catalog } from "../game/catalog.ts";
import { JOIN_BEND, JOIN_LEFT, JOIN_RIGHT } from "../game/rules.ts";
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
const boxes = new Map<number, ItemBox>();

/** The bounds of an item sprite's drawn pixels: columns x0 to x1 and rows y0 to y1, each end exclusive. */
export interface ItemBox {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

/** Where an item's sprite draws (see ItemBox), to centre it on something. */
export function itemBox(cat: Catalog, id: number): ItemBox {
  let b = boxes.get(id);
  if (!b) {
    const rows = centred(ITEM_ART[cat.key[id]!]!.rows);
    let x0 = rows.length;
    let y0 = rows.length;
    let x1 = 0;
    let y1 = 0;
    rows.forEach((r, y) =>
      [...r].forEach((c, x) => {
        if (c === ".") return;
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x + 1);
        y1 = Math.max(y1, y + 1);
      }),
    );
    b = { x0, y0, x1, y1 };
    boxes.set(id, b);
  }
  return b;
}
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

/** The side a heading points to as a heading (see DIR_DX): down ↔ up, right ↔ left. */
const OPPOSITE: readonly number[] = [3, 2, 1, 0];

/** The heading of the side to a belt's left and to its right (see JOIN_LEFT), for each heading. */
const LEFT_OF: readonly number[] = [1, 3, 0, 2];
const RIGHT_OF: readonly number[] = [2, 0, 3, 1];

/** The first and last drawn rows of a belt's art facing right: its band across. */
function bandRows(rows: readonly string[]): readonly [number, number] {
  const drawn = (r: string) => /[^.]/.test(r);
  let last = rows.length - 1;
  while (last > 0 && !drawn(rows[last]!)) last--;
  return [rows.findIndex(drawn), last];
}

/**
 * A belt's mask joined from its `side` (a heading, see DIR_DX): the end of
 * the belt on that side, pointing in, drawn over this belt's gap and rail
 * there, so its band runs on into this one.
 */
function joined(rows: readonly string[], dir: number, side: number): string[] {
  const n = rows.length;
  const [lo, hi] = bandRows(rows);
  const base = turned(rows, dir).map((r) => [...r]);
  const feeder = turned(rows, OPPOSITE[side]!);
  const from = side === 3 || side === 2 ? 0 : hi;
  const to = side === 3 || side === 2 ? lo : n - 1;
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const across = side === 3 || side === 0 ? y : x;
      const c = feeder[y]![x]!;
      if (across >= from && across <= to && c !== ".") base[y]![x] = c;
    }
  }
  return base.map((r) => r.join(""));
}

/** The key drawn most often in a row of a mask. */
function commonest(row: string): string {
  const count = new Map<string, number>();
  for (const c of row) count.set(c, (count.get(c) ?? 0) + 1);
  return [...count].reduce((a, b) => (b[1] > a[1] ? b : a))[0];
}

/**
 * A belt's mask bending from its `side` (a heading, see DIR_DX) to its
 * heading, from its art facing right. Straight, the art at (x, y) is the
 * art facing right at a row across the band (y going sideways, x going up
 * or down; that keeps the light from the top left) and a column along it.
 * Bending, the band's edges are quarter ellipses about the tile corner
 * between the side it comes in from and the one it leaves by, sized to
 * meet the straight belts on both: its row across is the one of the
 * nearer end. It is plain, with one roller across its middle.
 */
function bent(rows: readonly string[], dir: number, side: number): string[] {
  const n = rows.length;
  const [lo, hi] = bandRows(rows);
  const sideIsH = side === 1 || side === 2;
  const h = sideIsH ? side : dir;
  const v = sideIsH ? dir : side;
  // The corner the band bends about, and its band's span from it along each edge there.
  const px = h === 2 ? 0 : n;
  const py = v === 3 ? 0 : n;
  const u0 = px === 0 ? lo : n - hi - 1;
  const v0 = py === 0 ? lo : n - hi - 1;
  const span = hi + 1 - lo;
  const axis = (r: number, d: number) => (r > 0 ? d / r : d > 0 ? Infinity : 0);
  const reach = (u: number, v: number, s: number) => axis(u0 + span * s, u) ** 2 + axis(v0 + span * s, v) ** 2;
  // Bending, the band is plain but for one roller: the chevron and rollers of the straight art break up on a curve.
  const plain = rows.map(commonest);
  const mid = (lo + hi) >> 1;
  const rollerAt = Math.max(0, [...rows[mid]!].findIndex((c) => c !== plain[mid]));
  const out: string[] = [];
  for (let y = 0; y < n; y++) {
    let line = "";
    for (let x = 0; x < n; x++) {
      const u = Math.abs(x + 0.5 - px);
      const w = Math.abs(y + 0.5 - py);
      if (reach(u, w, 0) < 1 || reach(u, w, 1) > 1) {
        line += ".";
        continue;
      }
      let a = 0;
      let b = 1;
      for (let i = 0; i < 20; i++) {
        const s = (a + b) / 2;
        if (reach(u, w, s) > 1) a = s;
        else b = s;
      }
      const s = (a + b) / 2;
      const ru = u0 + span * s;
      const rv = v0 + span * s;
      // 0 on the edge the vertical end leaves by, 1 on the one the horizontal end does.
      const f = Math.atan2(w / Math.max(rv, 1e-9), u / Math.max(ru, 1e-9)) / (Math.PI / 2);
      // On the pixels along an end, the row is the straight belt's there, so the rails meet exactly.
      const across = u < 1 ? y + 0.5 : w < 1 ? x + 0.5 : f >= 0.5 ? (py === 0 ? rv : n - rv) : px === 0 ? ru : n - ru;
      const row = Math.min(hi, Math.max(lo, Math.floor(across)));
      // One pixel wide across the middle of the bend, measured along its middle.
      const roller = Math.abs(f - 0.5) * (Math.PI / 4) * (ru + rv) < 0.5;
      line += roller ? rows[row]![rollerAt]! : plain[row]!;
    }
    out.push(line);
  }
  return out;
}

/** A belt's mask for its heading and joins (see turned, beltJoins), from its art facing right. */
export function beltRows(rows: readonly string[], dir: number, joins: number): string[] {
  const left = (joins & JOIN_LEFT) !== 0;
  const right = (joins & JOIN_RIGHT) !== 0;
  if (joins & JOIN_BEND) return bent(rows, dir, left ? LEFT_OF[dir]! : RIGHT_OF[dir]!);
  let out = turned(rows, dir);
  if (left) out = overlay(out, joined(rows, dir, LEFT_OF[dir]!));
  if (right) out = overlay(out, joined(rows, dir, RIGHT_OF[dir]!));
  return out;
}

/** `over`'s drawn pixels on `under`. */
function overlay(under: readonly string[], over: readonly string[]): string[] {
  return under.map((r, y) => [...r].map((c, x) => (over[y]![x] !== "." ? over[y]![x]! : c)).join(""));
}

/** A belt's sprite for its heading and how it joins its neighbours (see beltRows); its art faces right. */
export function beltSprite(cat: Catalog, kind: number, dir: number, joins = 0): Sprite {
  const id = (kind * 4 + dir) * 8 + joins;
  let s = belts.get(id);
  if (!s) {
    const key = cat.machines[kind]!.key;
    const art = MACHINE_ART[key];
    if (!art) throw new Error(`no art for belt "${key}"`);
    s = make(`belt:${key}:${dir}${joins ? `:${joins}` : ""}`, { mats: art.mats, rows: beltRows(art.rows, dir, joins) });
    belts.set(id, s);
  }
  return s;
}

export function platformSprite(): Sprite {
  return (platform ??= make("platform", PLATFORM));
}
