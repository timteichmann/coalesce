// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Sprites for items, spawners and machines, shaded from their masks on first use.

import { isGlow } from "../engine/palette.ts";
import { Sprite } from "../engine/sprites.ts";
import type { Catalog } from "../game/catalog.ts";
import { ARM_LEFT, ARM_RIGHT, END_BACK, END_FRONT, JOIN_BEND, JOIN_LEFT, JOIN_RIGHT, TUBE_OUT } from "../game/rules.ts";
import { BRONZE_ART } from "./bronze.ts";
import { CLASSICAL_ART } from "./classical.ts";
import { FIRE_CLAY_ART } from "./fire-clay.ts";
import { IRON_ART } from "./iron.ts";
import { MEDIEVAL_ART } from "./medieval.ts";
import { STEAM_ART } from "./steam.ts";
import { ELECTRIC_ART } from "./electric.ts";
import { DIGITAL_ART } from "./digital.ts";
import { INDUSTRIAL_ART } from "./industrial.ts";
import { TUBE_DOWN_ART } from "./industrial-structures.ts";
import { CONTAINER_ART, MACHINE_ART } from "./fire-clay-structures.ts";
import { PLAN_ART } from "./plans.ts";
import { BELT_DOWN_ART } from "./iron-structures.ts";
import { BRIDGE_DECK_ART, STEAM_BELT_DOWN_ART } from "./steam-structures.ts";
import { PLATFORM, SPAWNER_ART, SPAWNER_BASE } from "./spawners.ts";
import { shaded, type ItemArt } from "./mask.ts";
import { STONE_AGE_ART } from "./stone-age.ts";

/** Item art of every era. */
export const ITEM_ART: Readonly<Record<string, ItemArt>> = { ...STONE_AGE_ART, ...FIRE_CLAY_ART, ...BRONZE_ART, ...IRON_ART, ...CLASSICAL_ART, ...MEDIEVAL_ART, ...STEAM_ART, ...ELECTRIC_ART, ...INDUSTRIAL_ART, ...DIGITAL_ART, ...PLAN_ART };

function make(name: string, art: ItemArt, aura?: string, even = false): Sprite {
  return new Sprite(name, shaded(art, { aura, even }));
}

/**
 * One art set into another, each shaded with its own materials: the
 * upper one's pixels win, the lower one shows around them, except the
 * lower one's front rows (`front` from the bottom), which stay in front,
 * so the upper art sits inside it. Both stand on the bottom edge.
 */
function layered(name: string, under: ItemArt, over: ItemArt, front = 0): Sprite {
  const a = shaded(under);
  const b = shaded(over);
  const h = Math.max(a.length, b.length);
  const pad = (rows: string[]) => [...Array.from({ length: h - rows.length }, () => ".".repeat(rows[0]!.length)), ...rows];
  const lo = pad(a);
  const hi = pad(b);
  const keepLow = (y: number, x: number) => lo[y]![x] !== "." && !isGlow(lo[y]![x]!) && y >= h - front;
  return new Sprite(name, hi.map((r, y) => [...r].map((c, x) => (c === "." || keepLow(y, x) || (isGlow(c) && lo[y]![x] !== ".") ? lo[y]![x]! : c)).join("")));
}

/** Rows of the spawner plot's front rim drawn in front of the spawner. */
const BASE_FRONT = 2;

/** The level whose items are a chain's top: they get a faint aura. */
const TOP = 6;

/** A top item's aura: the light of its first material, else gold. */
function auraOf(art: ItemArt): string {
  const m = art.mats[0];
  return m ? (m.glint && m.glint !== "*" ? m.glint : m.tones[4]!) : "B";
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
    s = make(key, { ...art, rows }, cat.level[id] === TOP ? auraOf(art) : undefined);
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
    spawners.set(kind, art ? layered(`spawner:${key}`, SPAWNER_BASE, art, BASE_FRONT) : null);
  }
  return spawners.get(kind)!;
}

/**
 * A machine's own sprite, or null when it has none yet. A belt's is a
 * piece of it facing right, closed at both ends; a divider's has both arms.
 * A tube's is open at its back, where things go in.
 */
export function machineSprite(cat: Catalog, kind: number): Sprite | null {
  const k = cat.machines[kind]!;
  if (k.belt) return beltSprite(cat, kind, 1, 0, END_FRONT | (k.tube > 0 ? 0 : END_BACK) | (k.split ? ARM_LEFT | ARM_RIGHT : 0));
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

/** A belt's art: drawn facing right, and facing down (see BELT_DOWN_ART). */
export interface BeltArt {
  readonly right: readonly string[];
  readonly down: readonly string[];
}

/** The art of the belt drawn from the art keyed `key`. */
export function beltArt(key: string): BeltArt {
  const right = MACHINE_ART[key];
  const down = BELT_DOWN_ART[key] ?? STEAM_BELT_DOWN_ART[key];
  if (!right || !down) throw new Error(`no art for belt "${key}"`);
  return { right: right.rows, down: down.rows };
}

/**
 * A belt's mask facing a heading (0 down, 1 right, 2 left, 3 up): its art
 * facing right, mirrored for left; its art facing down, flipped for up.
 * Before shading, so the light still comes from the top left.
 */
export function facing(art: BeltArt, dir: number): string[] {
  if (dir === 1) return [...art.right];
  if (dir === 2) return art.right.map((r) => [...r].reverse().join(""));
  return dir === 0 ? [...art.down] : [...art.down].reverse();
}

/** The side a heading points to as a heading (see DIR_DX): down ↔ up, right ↔ left. */
const OPPOSITE: readonly number[] = [3, 2, 1, 0];

/** The heading of the side to a belt's left and to its right (see JOIN_LEFT), for each heading. */
const LEFT_OF: readonly number[] = [1, 3, 0, 2];
const RIGHT_OF: readonly number[] = [2, 0, 3, 1];

/** The first and last drawn rows of a belt's art facing right: its band across (the same columns facing down). */
function bandRows(art: BeltArt): readonly [number, number] {
  const rows = art.right;
  const drawn = (r: string) => /[^.]/.test(r);
  let last = rows.length - 1;
  while (last > 0 && !drawn(rows[last]!)) last--;
  return [rows.findIndex(drawn), last];
}

/**
 * A belt's mask joined from its `side` (a heading, see DIR_DX): the end of
 * the belt on that side, pointing in, drawn over this belt's gap and rail
 * there, so its band runs on into this one. A divider's arm out to a side
 * is drawn the same, pointing out (`heading` is then `side`).
 */
function joined(art: BeltArt, dir: number, side: number, heading = OPPOSITE[side]!): string[] {
  const n = art.right.length;
  const [lo, hi] = bandRows(art);
  const base = facing(art, dir).map((r) => [...r]);
  const feeder = facing(art, heading);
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
 * heading. Straight, the art is its art facing right (or down) at a row
 * (column) across the band and a column (row) along it. Bending, the
 * band's edges are quarter ellipses about the tile corner between the side
 * it comes in from and the one it leaves by, sized to meet the straight
 * belts on both: across, it is drawn like the nearer end's straight belt,
 * so it turns from one's look to the other's. It is plain, with one roller
 * across its middle.
 */
function bent(art: BeltArt, dir: number, side: number): string[] {
  const n = art.right.length;
  const [lo, hi] = bandRows(art);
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
  // Across the band: running across (rows of the art facing right), and running up or down (its columns facing down).
  const columns = Array.from({ length: n }, (_, x) => art.down.map((r) => r[x]!).join(""));
  const looks = [art.right, columns].map((lines) => {
    const plain = lines.map(commonest);
    const mid = (lo + hi) >> 1;
    const at = Math.max(0, [...lines[mid]!].findIndex((c) => c !== plain[mid]));
    return { plain, roller: lines.map((l) => l[at]!) };
  });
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
      // Measured up or down, it is the end running across's row; measured sideways, the end running up or down's column.
      const byRow = u < 1 || (w >= 1 && f >= 0.5);
      const across = u < 1 ? y + 0.5 : w < 1 ? x + 0.5 : byRow ? (py === 0 ? rv : n - rv) : px === 0 ? ru : n - ru;
      const row = Math.min(hi, Math.max(lo, Math.floor(across)));
      const look = looks[byRow ? 0 : 1]!;
      // One pixel wide across the middle of the bend, measured along its middle.
      const roller = Math.abs(f - 0.5) * (Math.PI / 4) * (ru + rv) < 0.5;
      line += roller ? look.roller[row]! : look.plain[row]!;
    }
    out.push(line);
  }
  return out;
}

/**
 * Where a pixel `ax` along a belt from its back and `ay` across it from its
 * left as it faces right lies in its mask facing `dir`.
 */
function turnedAt(n: number, dir: number, ax: number, ay: number): readonly [number, number] {
  return dir === 1 ? [ax, ay] : dir === 2 ? [n - 1 - ax, ay] : dir === 0 ? [ay, ax] : [ay, n - 1 - ax];
}

/**
 * A belt's mask facing `dir` closed across its band `ax` pixels along it
 * (see turnedAt): an outline across, its corners rounded off.
 */
function closed(mask: readonly string[], art: BeltArt, dir: number, ax: number): string[] {
  const out = mask.map((r) => [...r]);
  const [lo, hi] = bandRows(art);
  for (let ay = lo; ay <= hi; ay++) {
    const [x, y] = turnedAt(mask.length, dir, ax, ay);
    if (out[y]![x] !== ".") out[y]![x] = ay === lo || ay === hi ? "." : "h";
  }
  return out.map((r) => r.join(""));
}

/** How far a belt runs on under a structure it meets, in pixels. */
export const UNDER_REACH = 4;

/**
 * A belt's mask for its heading, joins and ends (see facing, beltJoins,
 * beltEnds): an end nothing joins is closed.
 */
export function beltRows(art: BeltArt, dir: number, joins: number, ends = 0): string[] {
  const left = (joins & JOIN_LEFT) !== 0;
  const right = (joins & JOIN_RIGHT) !== 0;
  const n = art.right.length;
  let out: string[];
  if (joins & JOIN_BEND) out = bent(art, dir, left ? LEFT_OF[dir]! : RIGHT_OF[dir]!);
  else {
    out = facing(art, dir);
    if (left) out = overlay(out, joined(art, dir, LEFT_OF[dir]!));
    if (right) out = overlay(out, joined(art, dir, RIGHT_OF[dir]!));
    if (ends & END_BACK) out = closed(out, art, dir, 0);
  }
  if (ends & END_FRONT) out = closed(out, art, dir, n - 1);
  return out;
}

/**
 * A divider's mask: a belt straight through (see beltRows, closed at an end
 * nothing joins), its arms out to the sides it hands to (see beltEnds), and
 * its turntable (`disc`, the divider's own art) over the middle.
 */
export function dividerRows(art: BeltArt, disc: readonly string[], dir: number, ends: number): string[] {
  let out = beltRows(art, dir, 0, ends);
  if (ends & ARM_LEFT) out = overlay(out, joined(art, dir, LEFT_OF[dir]!, LEFT_OF[dir]!));
  if (ends & ARM_RIGHT) out = overlay(out, joined(art, dir, RIGHT_OF[dir]!, RIGHT_OF[dir]!));
  return overlay(out, disc);
}

/**
 * The piece of a belt heading `dir` that runs on under a structure on the
 * tile beside it, drawn on that tile: UNDER_REACH pixels from the edge it
 * shares with the belt, closed at their far end. `ahead`: the structure is
 * ahead of the belt (or at a divider's side, `dir` then heading there);
 * else behind it.
 */
export function underRows(art: BeltArt, dir: number, ahead: boolean): string[] {
  const n = art.right.length;
  const piece = facing(art, dir).map((r, y) =>
    [...r]
      .map((c, x) => {
        // How far along the belt, from its back.
        const ax = dir === 1 ? x : dir === 2 ? n - 1 - x : dir === 0 ? y : n - 1 - y;
        return (ahead ? ax < UNDER_REACH : ax >= n - UNDER_REACH) ? c : ".";
      })
      .join(""),
  );
  return closed(piece, art, dir, ahead ? UNDER_REACH - 1 : n - UNDER_REACH);
}

/** `over`'s drawn pixels on `under`. */
function overlay(under: readonly string[], over: readonly string[]): string[] {
  return under.map((r, y) => [...r].map((c, x) => (over[y]![x] !== "." ? over[y]![x]! : c)).join(""));
}

/**
 * An air tube's mask: a belt straight through (see beltRows), its hood over
 * the half where it goes under: ahead, or behind for the far end (`out`).
 */
export function tubeRows(art: BeltArt, hood: BeltArt, dir: number, ends: number, out: boolean): string[] {
  return overlay(beltRows(art, dir, 0, ends), facing(hood, out ? OPPOSITE[dir]! : dir));
}

/** An air tube's hood facing right and down. */
function hoodArt(key: string): BeltArt {
  return { right: MACHINE_ART[key]!.rows, down: TUBE_DOWN_ART[key]!.rows };
}

const hoods = new Map<number, Sprite>();

/** An air tube's hood alone, drawn over what goes under it (see tubeRows). */
export function hoodSprite(cat: Catalog, kind: number, dir: number, out: boolean): Sprite {
  const side = out ? OPPOSITE[dir]! : dir;
  let s = hoods.get(kind * 4 + side);
  if (!s) {
    const key = cat.machines[kind]!.key;
    hoods.set(kind * 4 + side, (s = make(`belt-hood:${key}:${side}`, { mats: [], rows: facing(hoodArt(key), side) }, undefined, true)));
  }
  return s;
}

/** The art of a belt, or of the belt whose band one is drawn on: a divider's is the first plain belt's, an air tube's the newest's. */
function bandArt(cat: Catalog, kind: number): BeltArt {
  const k = cat.machines[kind]!;
  if (k.tube > 0) return beltArt(cat.machines.filter((m) => m.belt && !m.split && !m.cross && m.tube === 0 && m.era <= k.era).at(-1)!.key);
  return beltArt(k.split ? cat.machines.find((m) => m.belt && !m.split && !m.cross)!.key : k.key);
}

/**
 * A belt's sprite for its heading and how it joins its neighbours (see
 * beltRows), a divider's (see dividerRows) or a tube's (see tubeRows); its art faces right. A
 * bridge looks the same every way.
 */
export function beltSprite(cat: Catalog, kind: number, dir: number, joins = 0, ends = 0): Sprite {
  // Only the ends drawn on the belt's own tile tell sprites apart (see beltEnds).
  const own = ends & (END_BACK | END_FRONT | ARM_LEFT | ARM_RIGHT);
  const out = (ends & TUBE_OUT) !== 0;
  const id = (((kind * 4 + dir) * 8 + joins) * 16 + own) * 2 + (out ? 1 : 0);
  let s = belts.get(id);
  if (!s) {
    const key = cat.machines[kind]!.key;
    const art = MACHINE_ART[key];
    if (!art) throw new Error(`no art for belt "${key}"`);
    if (cat.machines[kind]!.cross) {
      s = make(`belt:${key}`, art, undefined, true);
      belts.set(id, s);
      return s;
    }
    const band = bandArt(cat, kind);
    const rows = cat.machines[kind]!.tube > 0 ? tubeRows(band, hoodArt(key), dir, own, out) : cat.machines[kind]!.split ? dividerRows(band, art.rows, dir, own) : beltRows(band, dir, joins, own);
    s = make(`belt:${key}:${dir}:${joins}:${own}${out ? ":out" : ""}`, { mats: art.mats, rows }, undefined, true);
    belts.set(id, s);
  }
  return s;
}

const decks = new Map<number, Sprite>();

/** A bridge's deck alone, drawn over what passes under it. */
export function deckSprite(cat: Catalog, kind: number): Sprite {
  let s = decks.get(kind);
  if (!s) {
    const key = cat.machines[kind]!.key;
    const deck = BRIDGE_DECK_ART[key];
    if (!deck) throw new Error(`no deck art for bridge "${key}"`);
    decks.set(kind, (s = make(`belt-deck:${key}`, deck, undefined, true)));
  }
  return s;
}

const wires = new Map<number, Sprite>();
/** Pixels a wire hangs through in its middle, at most. */
const SAG = 4;

/**
 * A wire of the power grid from its left end to one `dx` ≥ 0 pixels right
 * and `dy` down of it, hanging a little: the box round both ends is its
 * sprite's, and the rows it hangs through below that.
 */
export function wireSprite(dx: number, dy: number): Sprite {
  const id = dx * 4096 + dy + 2048;
  let s = wires.get(id);
  if (!s) {
    const w = dx + 1;
    // One running up or down hangs along itself.
    const sag = Math.min(SAG, dx / 16);
    const grid = Array.from({ length: Math.abs(dy) + SAG + 1 }, () => new Array<string>(w).fill("."));
    const steps = Math.max(dx, Math.abs(dy), 1) * 2;
    for (let i = 0; i <= steps; i++) {
      const f = i / steps;
      const y = (dy < 0 ? -dy : 0) + dy * f + 4 * sag * f * (1 - f);
      grid[Math.round(y)]![Math.round(dx * f)] = "1";
    }
    wires.set(id, (s = new Sprite(`wire:${dx}:${dy}`, grid.map((r) => r.join("")))));
  }
  return s;
}

const tops = new Map<number, number>();

/** Where wires meet a machine: how far above its tile's top edge the middle of its sprite starts, in pixels (negative: below). */
export function wireTop(cat: Catalog, kind: number): number {
  let t = tops.get(kind);
  if (t === undefined) {
    const rows = MACHINE_ART[cat.machines[kind]!.key]?.rows ?? [];
    t = rows.length - 16 - Math.max(0, rows.findIndex((r) => r[7] !== "." || r[8] !== "."));
    tops.set(kind, t);
  }
  return t;
}

const unders = new Map<number, Sprite>();

/** The piece of a belt running on under a structure beside it (see underRows), drawn on that structure's tile. */
export function underSprite(cat: Catalog, kind: number, dir: number, ahead: boolean): Sprite {
  const id = (kind * 4 + dir) * 2 + (ahead ? 1 : 0);
  let s = unders.get(id);
  if (!s) {
    const key = cat.machines[kind]!.key;
    const art = MACHINE_ART[key]!;
    s = make(`belt-under:${key}:${dir}:${ahead ? 1 : 0}`, { mats: art.mats, rows: underRows(bandArt(cat, kind), dir, ahead) }, undefined, true);
    unders.set(id, s);
  }
  return s;
}

export function platformSprite(): Sprite {
  return (platform ??= make("platform", PLATFORM));
}
