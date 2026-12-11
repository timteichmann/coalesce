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
//   3. carry an item into a machine that takes it (see below),
//   4. buy a useful machine it can afford, one of each kind,
//   5. sell useless items when the board gets crowded or to save up for
//      a machine, and buy land when crowded,
//   6. tap a useful spawner, taking turns,
//   7. otherwise wait for a refill or a machine.
// "Useful" means on the way to the goal, or to a spawner that makes
// something useful (see usefulItems). A machine is useful when it makes
// something useful from useful inputs; the bot doesn't set workbenches.
// When the goal of one era is reached the bot plays on in the next, up to
// `untilEra`.
//
// Machines are fed by hand, one drag per item, so a machine that merges
// two items costs more drags than merging them by hand. How the bot treats
// them is an option: "off" never buys any, "spare" (the default) feeds
// only items it can't pair up right now, "first" feeds before it merges,
// like a player keen on their machines.

import { newState } from "../src/core/state.ts";
import type { StatKind, StatRow } from "../src/core/stats.ts";
import type { Catalog } from "../src/game/catalog.ts";
import { LEVELS } from "../src/game/content.ts";
import { build, buyPlot, canBuild, canBuyPlot, drag, machinePrice, machineUnlocked, plotPrice, sell, step, tap, type At } from "../src/game/rules.ts";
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
  /** Buying a machine: drag it out of the build bar onto free land. */
  build: number;
}

/**
 * The owner's measured play (Stone Age, 15:45 of play): about 1.2 s an
 * action all in, so medians of 0.8 s a merge and 0.1 s a tap plus the
 * looking around between them. Selling and buying are guesses.
 */
export const DEFAULT_PACE: Pace = { tap: 0.9, merge: 1.4, sell: 1.5, plot: 3, build: 3 };

/** How the bot uses machines (see the top of this file). */
export type MachineUse = "off" | "spare" | "first";

export interface SimOptions {
  pace: Pace;
  seed: number;
  /** Stop after this many game seconds even without reaching the goal. */
  maxSeconds: number;
  /** Most spawners of one kind the bot makes. */
  spawnersPerKind?: number;
  /** The era whose goal ends the game; earlier goals open the next era. Default 0. */
  untilEra?: number;
  machines?: MachineUse;
  /** What-if for balancing: currency handed over when each later era opens. */
  grant?: number;
}

export interface SimReport {
  /** Game seconds when the goal of `untilEra` was first made, or null. */
  goalAt: number | null;
  /** Per era: game seconds when its goal was first made, or null. */
  eraGoals: (number | null)[];
  seconds: number;
  /** Per item id: game seconds when first made or spawned, or -1. */
  firstAt: number[];
  /** Spawners made: key and game seconds. */
  spawners: { key: string; at: number }[];
  /** Game seconds of each plot bought. */
  plots: number[];
  /** Machines bought: key and game seconds. */
  machines: { key: string; at: number }[];
  counts: { taps: number; merges: number; recipes: number; sells: number; feeds: number; made: number };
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
  const until = Math.min(opts.untilEra ?? 0, cat.eras.length - 1);
  const use = opts.machines ?? "spare";
  const perKind = opts.spawnersPerKind ?? 2;
  const report: SimReport = {
    goalAt: null,
    eraGoals: cat.eras.map(() => null),
    seconds: 0,
    firstAt: cat.key.map((_, i) => (w.discovered[i] ? 0 : -1)),
    spawners: [],
    plots: [],
    machines: [],
    counts: { taps: 0, merges: 0, recipes: 0, sells: 0, feeds: 0, made: 0 },
    idle: 0,
  };
  let ticks = 0;
  /** Per spawner index: tick of the last tap. */
  const lastTap: number[] = [];
  const now = () => ticks / 20;
  const seen = (item: number) => {
    if (report.firstAt[item]! < 0) report.firstAt[item] = now();
    const era = cat.goal.indexOf(item);
    if (era >= 0 && report.eraGoals[era] === null) report.eraGoals[era] = now();
  };
  /** Lets the world run while the player spends `seconds` on an action. */
  const spend = (seconds: number) => {
    const end = Math.round((now() + seconds) * 20);
    while (ticks < end) {
      for (const e of step(w)) {
        if (e.kind !== "made") continue;
        seen(e.item);
        report.counts.made++;
      }
      ticks++;
    }
  };

  // What counts as useful depends on the era's goal; worked out again when a new era opens.
  let planned = -1;
  let useful = new Uint8Array(0);
  let usefulSpawner: boolean[] = [];
  let usefulMachine: boolean[] = [];
  const plan = () => {
    if (planned >= 0) w.currencies[w.era]! += opts.grant ?? 0;
    planned = w.era;
    useful = usefulItems(cat, cat.goal[w.era]!);
    usefulSpawner = cat.spawners.map((s) => s.items.some((i) => useful[i] === 1));
    usefulMachine = cat.machines.map((k) => !k.workbench && useful[k.output] === 1 && k.inputs.every((i) => useful[i] === 1));
  };

  const maxTicks = opts.maxSeconds * 20;
  while (report.eraGoals[until] === null && ticks < maxTicks) {
    if (w.era !== planned) plan();
    const board = scan(w, useful);
    const feeding = use === "off" ? null : feed(w, board, usefulMachine);
    const action =
      recipe(w, board, useful, usefulSpawner, perKind) ??
      (use === "first" ? feeding : null) ??
      pair(w, board, useful) ??
      (use === "spare" ? feeding : null);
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
      } else if (e.kind === "fed") report.counts.feeds++;
      continue;
    }
    if (use !== "off") {
      const b = nextMachine(w, usefulMachine);
      if (b) {
        spend(opts.pace.build);
        if (build(w, b.kind, b.at).kind === "built") report.machines.push({ key: cat.machines[b.kind]!.key, at: now() });
        continue;
      }
    }
    const crowded = board.free < Math.max(3, board.owned / 4);
    // Saving up for a machine: sell what the bot has no use for, in that machine's currency.
    const saving = use !== "off" && wanted(w, usefulMachine);
    const junk = saving ? board.junk.filter((at) => cat.era[w.itemAt(at.x, at.y)] === saving.era) : board.junk;
    if ((crowded || saving) && junk.length > 0) {
      spend(opts.pace.sell);
      sell(w, junk[0]!);
      report.counts.sells++;
      continue;
    }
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
    if (board.free === 0 && board.items.length > 0) {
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
  report.goalAt = report.eraGoals[until]!;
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

/** An item on the board that a useful machine has room for, and the machine to carry it to. */
function feed(w: World, board: Board, usefulMachine: boolean[]): { from: At; to: At } | null {
  for (const m of w.machines) {
    if (!usefulMachine[m.kind]) continue;
    for (let i = 0; i < m.inputs.length; i++) {
      if (m.buffer[i]! >= m.counts[i]! * m.runs) continue;
      const tiles = board.byItem.get(m.inputs[i]!);
      if (tiles) return { from: tiles[0]!, to: { x: m.x, y: m.y } };
    }
  }
  return null;
}

/** A useful machine the bot has none of yet, can afford and has room for, with the spot nearest the centre. */
function nextMachine(w: World, usefulMachine: boolean[]): { kind: number; at: At } | null {
  for (let kind = 0; kind < w.cat.machines.length; kind++) {
    if (!usefulMachine[kind] || !machineUnlocked(w, kind) || w.machines.some((m) => m.kind === kind)) continue;
    const k = w.cat.machines[kind]!;
    if (w.currencies[k.era]! < machinePrice(w, kind)) continue;
    const at = spot(w, kind);
    if (at) return { kind, at };
  }
  return null;
}

/** A useful, unlocked machine kind the bot has none of yet but can't afford. */
function wanted(w: World, usefulMachine: boolean[]): { kind: number; era: number } | null {
  for (let kind = 0; kind < w.cat.machines.length; kind++) {
    if (!usefulMachine[kind] || !machineUnlocked(w, kind) || w.machines.some((m) => m.kind === kind)) continue;
    const k = w.cat.machines[kind]!;
    if (w.currencies[k.era]! < machinePrice(w, kind)) return { kind, era: k.era };
  }
  return null;
}

/** Where a machine fits nearest the middle of the map, leaving it free tiles to drop its output on. */
function spot(w: World, kind: number): At | null {
  const size = w.cat.machines[kind]!.size;
  let best: { at: At; d: number } | null = null;
  const c = MAP / 2 - size / 2;
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (!w.owned(x, y) || !canBuild(w, kind, { x, y })) continue;
      // Keep the row below free for the output.
      let open = 0;
      for (let i = 0; i < size; i++) if (w.free(x + i, y + size)) open++;
      if (open === 0) continue;
      const d = (x - c) ** 2 + (y - c) ** 2;
      if (!best || d < best.d) best = { at: { x, y }, d };
    }
  }
  return best ? best.at : null;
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
