// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Copying a section of the player's land (from the era with EraDef.copy
// on): what stands on a rectangle of tiles, to put down again elsewhere.
// Bought machines (belts, poles) and foundations are bought anew at their
// usual price. A structure made by merging can't be bought, so it leaves
// an outline (see Outline in world.ts), which the player fills with one of
// its kind; that one takes over what the original was set to.

import type { ItemCost, StructureRef } from "./catalog.ts";
import { NONE, foundationEra, foundationCost, machinesOf, pay, refused, unpaid, type At, type Cost, type GameEvent } from "./rules.ts";
import { MAP, type World } from "./world.ts";

/** The most tiles a section is wide and high. */
export const SECTION_MAX = 6;

/** One structure of a section, `dx` and `dy` tiles from its top left. */
export interface Piece {
  readonly dx: number;
  readonly dy: number;
  readonly ref: StructureRef;
  /** Bought anew rather than outlined. */
  readonly bought: boolean;
  /** Its settings (see Machine). */
  readonly dir: number;
  readonly a: number;
  readonly b: number;
  readonly pick: number;
  readonly to: { readonly dx: number; readonly dy: number } | null;
  /** Where one that puts things far off does, when that is outside the section: the copy puts them there too. */
  readonly out: At | null;
}

export interface Section {
  readonly w: number;
  readonly h: number;
  readonly pieces: readonly Piece[];
  /** Tiles with a foundation under a structure, from its top left. */
  readonly floors: readonly { readonly dx: number; readonly dy: number }[];
}

/** Whether the player may copy yet. */
export function canCopy(w: World): boolean {
  return w.cat.eras.some((e, i) => e.copy === true && i <= w.era);
}

/** The rectangle from one corner to another, cut to SECTION_MAX from the first. */
export function sectionArea(from: At, to: At): { x: number; y: number; w: number; h: number } {
  const span = (a: number, b: number): [number, number] => {
    const end = a + Math.sign(b - a) * Math.min(Math.abs(b - a), SECTION_MAX - 1);
    return [Math.min(a, end), Math.abs(end - a) + 1];
  };
  const [x, width] = span(from.x, to.x);
  const [y, height] = span(from.y, to.y);
  return { x, y, w: width, h: height };
}

/** What stands on a rectangle of tiles, or null when nothing does. */
export function copySection(w: World, area: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }): Section | null {
  const pieces: Piece[] = [];
  const floors: { dx: number; dy: number }[] = [];
  for (let dy = 0; dy < area.h; dy++) {
    for (let dx = 0; dx < area.w; dx++) {
      const x = area.x + dx;
      const y = area.y + dy;
      const s = w.structure(x, y);
      if (!s) continue;
      if (w.groundAt(x, y) >= 0) floors.push({ dx, dy });
      const base = { dx, dy, ref: { type: s.type, kind: s.thing.kind }, bought: false, dir: 0, a: -1, b: -1, pick: -1, to: null, out: null };
      if (s.type !== "machine") {
        pieces.push(base);
        continue;
      }
      const m = s.thing;
      const k = w.cat.machines[m.kind]!;
      const tx = dx + (m.to?.dx ?? 0);
      const ty = dy + (m.to?.dy ?? 0);
      const away = k.far && m.to !== null && (tx < 0 || ty < 0 || tx >= area.w || ty >= area.h);
      pieces.push({ ...base, bought: !k.made, dir: m.dir, a: m.a, b: m.b, pick: m.pick, to: away || !m.to ? null : { ...m.to }, out: away ? { x: area.x + tx, y: area.y + ty } : null });
    }
  }
  return pieces.length > 0 ? { w: area.w, h: area.h, pieces, floors } : null;
}

/** The tiles a section put down with its top left on `at` can't use: land not owned, or for what is bought, tiles taken. */
export function sectionBlocked(w: World, s: Section, at: At): At[] {
  const out: At[] = [];
  for (const p of s.pieces) {
    const t = { x: at.x + p.dx, y: at.y + p.dy };
    if (p.bought ? !w.free(t.x, t.y) : !w.owned(t.x, t.y) || w.structureAt(t.x, t.y) !== null) out.push(t);
  }
  return out;
}

/** The tiles still to be paved under a section put down on `at`. */
function toPave(w: World, s: Section, at: At): At[] {
  const era = foundationEra(w);
  return era < 0 ? [] : s.floors.map((f) => ({ x: at.x + f.dx, y: at.y + f.dy })).filter((t) => w.owned(t.x, t.y) && w.groundAt(t.x, t.y) < 0);
}

/** What putting a section down on `at` costs: its bought machines and the foundation it lacks there. */
export function sectionCost(w: World, s: Section, at: At): Cost {
  const money = w.cat.eras.map(() => 0);
  const items = new Map<number, number>();
  const count = new Map<number, number>();
  for (const p of s.pieces) if (p.bought) count.set(p.ref.kind, (count.get(p.ref.kind) ?? 0) + 1);
  for (const [kind, n] of count) {
    const k = w.cat.machines[kind]!;
    money[k.era]! += k.price * n;
    // The first of a kind is free of items (see machineItems).
    const paid = machinesOf(w, kind) > 0 ? n : n - 1;
    for (const c of k.items) if (paid > 0) items.set(c.item, (items.get(c.item) ?? 0) + c.count * paid);
  }
  const pave = toPave(w, s, at);
  if (pave.length > 0) foundationCost(w, foundationEra(w)).money.forEach((m, e) => (money[e]! += m * pave.length));
  return { money, items: [...items].map(([item, n]): ItemCost => ({ item, count: n })) };
}

/** The player puts a section down with its top left on `at`: all of it, or nothing when a tile is taken or it can't be paid. */
export function stampSection(w: World, s: Section, at: At): GameEvent {
  if (!canCopy(w)) return NONE;
  if (sectionBlocked(w, s, at).length > 0) return refused(at, { why: "taken" });
  const cost = sectionCost(w, s, at);
  const no = unpaid(w, cost, at);
  if (no) return no;
  const pave = toPave(w, s, at);
  pay(w, cost);
  for (const t of pave) w.ground[t.y * MAP + t.x] = foundationEra(w) + 1;
  const tiles: At[] = [];
  for (const p of s.pieces) {
    const x = at.x + p.dx;
    const y = at.y + p.dy;
    tiles.push({ x, y });
    if (p.bought) {
      const m = w.machines[w.addMachine(p.ref.kind, x, y)]!;
      m.dir = p.dir;
      m.pick = p.pick;
      continue;
    }
    const to = p.out ? { dx: p.out.x - x, dy: p.out.y - y } : p.to;
    w.addOutline({ x, y, ref: p.ref, a: p.a, b: p.b, pick: p.pick, to: to && (to.dx || to.dy) ? { ...to } : null });
  }
  return { kind: "stamped", at, tiles, money: cost.money };
}

/** The player takes the outline off a tile. */
export function eraseOutline(w: World, at: At): GameEvent {
  if (!w.outlineAt(at.x, at.y)) return NONE;
  w.removeOutline(at.x, at.y);
  return { kind: "erased", at };
}
