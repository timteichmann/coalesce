// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The pacing simulator: a bot plays the real rules (game/rules.ts) towards
// the current era's goal, and every action costs the time a person needs
// for it (measured with the in-game play stats). The world ticks on while
// the bot "moves its finger", so spawner refills and machines run at their
// real speed. The report says when each item was first made, when the goal
// was reached and how much of the time was spent waiting.
//
// The bot plays like a tidy, goal-minded player, not an optimal one:
//   1. make a recipe whose result leads to the goal (spawner recipes first),
//   2. merge the lowest useful pair,
//   3. tap a useful spawner, taking turns,
//   4. sell useless items, and buy land, when the board gets crowded,
//   5. otherwise wait for a refill.
// "Useful" means on the way to the goal, or to a spawner that makes
// something useful (see usefulItems).

import { newState } from "../src/core/state.ts";
import type { StatKind, StatRow } from "../src/core/stats.ts";
import type { Catalog } from "../src/game/catalog.ts";
import { LEVELS } from "../src/game/content.ts";
import { buyPlot, canBuyPlot, drag, plotPrice, sell, step, tap, type At } from "../src/game/rules.ts";
import { MAP, PLOTS, World } from "../src/game/world.ts";

/** Seconds one action takes a person. */
export interface Pace {
  /** A spawner tap, including the look for which one. */
  tap: number;
  /** A hand merge: finding the pair and dragging it. */
  merge: number;
  /** Selecting an item and pressing Sell. */
  sell: number;
  /** Buying a plot: tap the land, press Buy. */
  plot: number;
}

/** Until measured numbers come in: rough guesses for a relaxed phone player. */
export const DEFAULT_PACE: Pace = { tap: 0.8, merge: 2.0, sell: 1.5, plot: 3 };

export interface SimOptions {
  pace: Pace;
  seed: number;
  /** Stop after this many game seconds even without reaching the goal. */
  maxSeconds: number;
  /** Most spawners of one kind the bot makes. */
  spawnersPerKind?: number;
}

export interface SimReport {
  /** Game seconds when the goal was first made, or null. */
  goalAt: number | null;
  seconds: number;
  /** Per item id: game seconds when first made or spawned, or -1. */
  firstAt: number[];
  /** Spawners made: key and game seconds. */
  spawners: { key: string; at: number }[];
  /** Game seconds of each plot bought. */
  plots: number[];
  counts: { taps: number; merges: number; recipes: number; sells: number };
  /** Seconds spent waiting for refills with nothing else to do. */
  idle: number;
}

/**
 * Items worth keeping for the goal: the goal itself, the level below any
 * useful item, both inputs of recipes making a useful item, and the inputs
 * of recipes for spawners that spawn something useful. Run to a fixpoint.
 */
export function usefulItems(cat: Catalog, goal: number): Uint8Array {
  const useful = new Uint8Array(cat.key.length);
  const mark = (id: number): boolean => {
    if (useful[id]) return false;
    useful[id] = 1;
    return true;
  };
  mark(goal);
  let changed = true;
  while (changed) {
    changed = false;
    for (let id = 0; id < cat.key.length; id++) {
      if (useful[id] && cat.level[id]! > 0 && mark(id - 1)) changed = true;
    }
    for (const r of cat.recipes) {
      const out = r.out;
      const wanted = "item" in out ? useful[out.item] === 1 : cat.spawners[out.spawner]!.items.some((i) => useful[i] === 1);
      if (wanted && (mark(r.a) || mark(r.b))) changed = true;
    }
  }
  return useful;
}

/** Plays one game with the bot. */
export function simulate(cat: Catalog, opts: SimOptions): SimReport {
  const w = World.fromSave(cat, newState(opts.seed));
  const goal = cat.goal[w.era]!;
  const useful = usefulItems(cat, goal);
  const usefulSpawner = cat.spawners.map((s) => s.items.some((i) => useful[i] === 1));
  const perKind = opts.spawnersPerKind ?? 2;
  const report: SimReport = {
    goalAt: null,
    seconds: 0,
    firstAt: cat.key.map((_, i) => (w.discovered[i] ? 0 : -1)),
    spawners: [],
    plots: [],
    counts: { taps: 0, merges: 0, recipes: 0, sells: 0 },
    idle: 0,
  };
  let ticks = 0;
  /** Per spawner index: tick of the last tap. */
  const lastTap: number[] = [];
  const now = () => ticks / 20;
  /** Lets the world run while the player spends `seconds` on an action. */
  const spend = (seconds: number) => {
    const end = Math.round((now() + seconds) * 20);
    while (ticks < end) {
      step(w);
      ticks++;
    }
  };
  const seen = (item: number) => {
    if (report.firstAt[item]! < 0) report.firstAt[item] = now();
    if (item === goal && report.goalAt === null) report.goalAt = now();
  };

  const maxTicks = opts.maxSeconds * 20;
  while (report.goalAt === null && ticks < maxTicks) {
    const board = scan(w, useful);
    const action = recipe(w, board, useful, usefulSpawner, perKind) ?? pair(w, board, useful);
    if (action) {
      spend(opts.pace.merge);
      const e = drag(w, action.from, action.to);
      if (e.kind === "merge") {
        seen(e.item);
        if (e.recipe) report.counts.recipes++;
        else report.counts.merges++;
      } else if (e.kind === "spawner-made") {
        report.counts.recipes++;
        report.spawners.push({ key: cat.spawners[e.spawner]!.key, at: now() });
      }
      continue;
    }
    const crowded = board.free < Math.max(3, board.owned / 4);
    if (crowded && board.junk.length > 0) {
      spend(opts.pace.sell);
      sell(w, board.junk[0]!);
      report.counts.sells++;
      continue;
    }
    if (crowded) {
      const p = nextPlot(w);
      if (p && w.currencies[w.era]! >= plotPrice(w)) {
        spend(opts.pace.plot);
        buyPlot(w, p.px, p.py);
        report.plots.push(now());
        continue;
      }
    }
    const s = nextSpawner(w, usefulSpawner, lastTap);
    if (s >= 0 && board.free > 0) {
      spend(opts.pace.tap);
      lastTap[s] = ticks;
      const e = tap(w, w.spawners[s]!);
      if (e.kind === "spawn") {
        seen(e.item);
        report.counts.taps++;
      }
      continue;
    }
    if (board.free === 0) {
      // Stuck with a full board of useful items: sell the cheapest to make room.
      const cheapest = board.items.reduce((a, b) => (cat.price[w.itemAt(b.x, b.y)]! < cat.price[w.itemAt(a.x, a.y)]! ? b : a));
      spend(opts.pace.sell);
      sell(w, cheapest);
      report.counts.sells++;
      continue;
    }
    // Nothing to do: wait a second for a refill.
    spend(1);
    report.idle += 1;
  }
  report.seconds = now();
  return report;
}

interface Board {
  /** Tiles per item id, in reading order. */
  byItem: Map<number, At[]>;
  items: At[];
  junk: At[];
  free: number;
  owned: number;
}

function scan(w: World, useful: Uint8Array): Board {
  const byItem = new Map<number, At[]>();
  const items: At[] = [];
  const junk: At[] = [];
  let free = 0;
  let owned = 0;
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (!w.owned(x, y)) continue;
      owned++;
      if (w.free(x, y)) {
        free++;
        continue;
      }
      const id = w.itemAt(x, y);
      if (id < 0) continue;
      const at = { x, y };
      items.push(at);
      const list = byItem.get(id);
      if (list) list.push(at);
      else byItem.set(id, [at]);
      // Useless, or a spare copy of a dead end (an item only used as a recipe input).
      if (!useful[id] || (list && list.length > SPARES && !mergesOn(w, useful, id))) junk.push(at);
    }
  }
  return { byItem, items, junk, free, owned };
}

/** Copies the bot keeps of an item that is only a recipe input. */
const SPARES = 2;

/** Whether merging two of an item leads somewhere useful. */
function mergesOn(w: World, useful: Uint8Array, id: number): boolean {
  return w.cat.level[id]! < LEVELS - 1 && useful[id + 1] === 1;
}

/** The best recipe on the board: spawners first (up to `perKind` each), then the highest useful result. */
function recipe(w: World, board: Board, useful: Uint8Array, usefulSpawner: boolean[], perKind: number): { from: At; to: At } | null {
  let best: { from: At; to: At; score: number } | null = null;
  for (const r of w.cat.recipes) {
    const a = board.byItem.get(r.a);
    const b = board.byItem.get(r.b);
    if (!a || !b) continue;
    let score: number;
    if ("spawner" in r.out) {
      const kind = r.out.spawner;
      if (!usefulSpawner[kind] || w.spawners.filter((s) => s.kind === kind).length >= perKind) continue;
      score = 100;
    } else {
      if (!useful[r.out.item]) continue;
      score = w.cat.level[r.out.item]!;
    }
    if (!best || score > best.score) best = { from: a[0]!, to: b[0]!, score };
  }
  return best;
}

/** The lowest pair of the same useful item whose next level is useful too. */
function pair(w: World, board: Board, useful: Uint8Array): { from: At; to: At } | null {
  let best: { from: At; to: At; level: number } | null = null;
  for (const [id, tiles] of board.byItem) {
    if (tiles.length < 2 || !useful[id] || !mergesOn(w, useful, id)) continue;
    const level = w.cat.level[id]!;
    if (!best || level < best.level) best = { from: tiles[1]!, to: tiles[0]!, level };
  }
  return best;
}

/** The useful spawner with stock that was tapped longest ago (people spread their taps around). */
function nextSpawner(w: World, usefulSpawner: boolean[], lastTap: number[]): number {
  let best = -1;
  for (let i = 0; i < w.spawners.length; i++) {
    const s = w.spawners[i]!;
    if (!usefulSpawner[s.kind] || s.stock <= 0) continue;
    if (best < 0 || (lastTap[i] ?? -1) < (lastTap[best] ?? -1)) best = i;
  }
  return best;
}

/** A plot next to owned land, nearest the centre (land grows outward evenly). */
function nextPlot(w: World): { px: number; py: number } | null {
  let best: { px: number; py: number; d: number } | null = null;
  const c = PLOTS / 2 - 0.5;
  for (let py = 0; py < PLOTS; py++) {
    for (let px = 0; px < PLOTS; px++) {
      if (!canBuyPlot(w, px, py)) continue;
      const d = (px - c) ** 2 + (py - c) ** 2;
      if (!best || d < best.d) best = { px, py, d };
    }
  }
  return best;
}

/** Game seconds as h:mm:ss. */
export function hms(seconds: number): string {
  const s = Math.round(seconds);
  return `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Reads the game's stats CSV back into rows. */
export function parseStatsCsv(text: string): StatRow[] {
  const lines = text.trim().split("\n");
  const head = lines[0]!.split(",");
  const col = (name: string) => head.indexOf(name);
  const rows: StatRow[] = [];
  for (const line of lines.slice(1)) {
    // Quoted fields may hold commas and doubled quotes.
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"'));
    rows.push({
      run: Number(cells[col("run")]),
      session: Number(cells[col("session")]),
      at: Date.parse(cells[col("time")]!),
      kind: cells[col("kind")] as StatKind,
      item: cells[col("item")]!,
      level: Number(cells[col("level")]),
      dist: Number(cells[col("dist")]),
      hold: Number(cells[col("hold_ms")]),
      tick: Number(cells[col("tick")]),
    });
  }
  return rows;
}
