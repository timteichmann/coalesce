// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The game's rules as plain functions on a World: no drawing, no clocks, no
// Math.random. Each player action returns an event saying what happened,
// for the scene to animate and sound. Time advances only through step(),
// one fixed tick at a time (TICKS_PER_SECOND), so the same actions on the
// same world always give the same result.

import { random } from "../engine/rng.ts";
import { recipeKey } from "./catalog.ts";
import { MAP, PLOTS, type World } from "./world.ts";

export interface At {
  readonly x: number;
  readonly y: number;
}

export type GameEvent =
  | { readonly kind: "none" }
  | { readonly kind: "move"; readonly from: At; readonly to: At }
  | { readonly kind: "swap"; readonly from: At; readonly to: At }
  | { readonly kind: "merge"; readonly from: At; readonly to: At; readonly item: number; readonly recipe: boolean; readonly newEra: boolean; readonly found: boolean }
  | { readonly kind: "spawner-made"; readonly from: At; readonly to: At; readonly spawner: number; readonly found: boolean }
  | { readonly kind: "spawn"; readonly from: At; readonly to: At; readonly item: number; readonly found: boolean }
  | { readonly kind: "empty"; readonly at: At }
  | { readonly kind: "full"; readonly at: At }
  | { readonly kind: "sold"; readonly at: At; readonly item: number; readonly amount: number }
  | { readonly kind: "plot"; readonly px: number; readonly py: number; readonly cost: number };

const NONE: GameEvent = { kind: "none" };

/** What dragging `from` onto `to` would do, without doing it. */
export type DropKind = "none" | "move" | "swap" | "merge";

/**
 * What dragging whatever is on `from` onto `to` would do: an item moves,
 * merges (same items up a level, different ones by recipe) or swaps; a
 * spawner moves onto a free tile. Changes nothing, so the scene can show it
 * while the player is still dragging.
 */
export function dropKind(w: World, from: At, to: At): DropKind {
  if ((from.x === to.x && from.y === to.y) || !w.owned(from.x, from.y) || !w.owned(to.x, to.y)) return "none";
  if (w.spawnerAt(from.x, from.y) >= 0) return w.free(to.x, to.y) ? "move" : "none";
  const a = w.itemAt(from.x, from.y);
  if (a < 0) return "none";
  if (w.free(to.x, to.y)) return "move";
  const b = w.itemAt(to.x, to.y);
  if (b < 0) return "none"; // a structure: nothing to do with items yet
  return w.cat.merge(a, b) ? "merge" : "swap";
}

/** The player drags whatever is on `from` onto `to` (see dropKind). */
export function drag(w: World, from: At, to: At): GameEvent {
  const kind = dropKind(w, from, to);
  if (kind === "none") return NONE;
  const spawner = w.spawnerAt(from.x, from.y);
  if (spawner >= 0) {
    w.moveSpawner(spawner, to.x, to.y);
    return { kind: "move", from, to };
  }
  const a = w.itemAt(from.x, from.y);
  if (kind === "move") {
    w.setItem(from.x, from.y, -1);
    w.setItem(to.x, to.y, a);
    return { kind: "move", from, to };
  }
  const b = w.itemAt(to.x, to.y);
  if (kind === "swap") {
    w.setItem(from.x, from.y, b);
    w.setItem(to.x, to.y, a);
    return { kind: "swap", from, to };
  }
  const result = w.cat.merge(a, b)!;
  w.setItem(from.x, from.y, -1);
  // A merge of two different items is a recipe, recorded for the journal.
  let found = false;
  if (a !== b) {
    const rk = recipeKey(w.cat.key[a]!, w.cat.key[b]!);
    if (!w.recipes.has(rk)) {
      w.recipes.add(rk);
      found = true;
    }
  }
  if ("spawner" in result) {
    w.setItem(to.x, to.y, -1);
    const kind = w.cat.spawners[result.spawner]!;
    w.addSpawner(result.spawner, to.x, to.y, kind.stock, 0);
    return { kind: "spawner-made", from, to, spawner: result.spawner, found };
  }
  if (w.discover(result.item)) found = true;
  w.setItem(to.x, to.y, result.item);
  let newEra = false;
  if (result.item === w.cat.goal[w.era] && w.era < w.cat.eras.length - 1) {
    w.era++;
    newEra = true;
  }
  return { kind: "merge", from, to, item: result.item, recipe: a !== b, newEra, found };
}

/** The player taps a spawner: one item from its stock lands on the nearest free tile. */
export function tap(w: World, at: At): GameEvent {
  const index = w.spawnerAt(at.x, at.y);
  if (index < 0) return NONE;
  const s = w.spawners[index]!;
  if (s.stock <= 0) return { kind: "empty", at };
  const to = nearestFree(w, at);
  if (!to) return { kind: "full", at };
  const kind = w.cat.spawners[s.kind]!;
  const r = random(w.random);
  let pick = kind.items.length - 1;
  for (let i = 0; i < kind.cumulative.length; i++) {
    if (r < kind.cumulative[i]!) {
      pick = i;
      break;
    }
  }
  const item = kind.items[pick]!;
  const found = w.discover(item);
  w.setItem(to.x, to.y, item);
  if (s.stock === kind.stock) s.timer = 0;
  s.stock--;
  return { kind: "spawn", from: at, to, item, found };
}

/** The player sells the item on a tile for its era's currency. */
export function sell(w: World, at: At): GameEvent {
  const item = w.itemAt(at.x, at.y);
  if (item < 0) return NONE;
  const amount = w.cat.price[item]!;
  w.currencies[w.cat.era[item]!]! += amount;
  w.setItem(at.x, at.y, -1);
  return { kind: "sold", at, item, amount };
}

/** Plots owned at the start of a game; land beyond them gets dearer. */
const START_PLOTS = 4;

/** Price of the next plot, in the current era's currency. */
export function plotPrice(w: World): number {
  const extra = Math.max(0, w.ownedPlots() - START_PLOTS);
  return Math.round(w.cat.eras[w.era]!.baseValue * 25 * 1.3 ** extra);
}

/** Whether a plot can be bought: on the map, not owned, next to owned land. */
export function canBuyPlot(w: World, px: number, py: number): boolean {
  if (px < 0 || py < 0 || px >= PLOTS || py >= PLOTS || w.plots[py * PLOTS + px]) return false;
  const near = (x: number, y: number) => x >= 0 && y >= 0 && x < PLOTS && y < PLOTS && w.plots[y * PLOTS + x] === 1;
  return near(px - 1, py) || near(px + 1, py) || near(px, py - 1) || near(px, py + 1);
}

export function buyPlot(w: World, px: number, py: number): GameEvent {
  if (!canBuyPlot(w, px, py)) return NONE;
  const cost = plotPrice(w);
  if (w.currencies[w.era]! < cost) return NONE;
  w.currencies[w.era]! -= cost;
  w.plots[py * PLOTS + px] = 1;
  return { kind: "plot", px, py, cost };
}

/** Advances the world by one tick: spawners refill. */
export function step(w: World): void {
  w.tick++;
  for (const s of w.spawners) {
    const kind = w.cat.spawners[s.kind]!;
    if (s.stock >= kind.stock) continue;
    if (++s.timer >= kind.refillTicks) {
      s.timer = 0;
      s.stock++;
    }
  }
}

/** Offsets around a tile, nearest first; ties in reading order. */
let offsets: Int16Array | null = null;

function ring(): Int16Array {
  if (offsets) return offsets;
  const r = 24;
  const list: [number, number, number][] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx || dy) list.push([dx * dx + dy * dy, dy, dx]);
  list.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  offsets = new Int16Array(list.length * 2);
  list.forEach(([, dy, dx], i) => {
    offsets![i * 2] = dx;
    offsets![i * 2 + 1] = dy;
  });
  return offsets;
}

/** The nearest free owned tile to `at` (within 24 tiles), or null. */
export function nearestFree(w: World, at: At): At | null {
  const o = ring();
  for (let i = 0; i < o.length; i += 2) {
    const x = at.x + o[i]!;
    const y = at.y + o[i + 1]!;
    if (x >= 0 && y >= 0 && x < MAP && y < MAP && w.free(x, y)) return { x, y };
  }
  return null;
}
