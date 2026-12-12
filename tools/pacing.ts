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
//   1. make a recipe whose result leads to the goal (spawner plans first),
//      and buy the spawner of a plan as soon as it can pay for it,
//   2. merge the lowest useful pair,
//   3. carry an item into a machine that takes it (see below),
//   4. buy a useful machine it can afford, one of each kind,
//   5. sell useless items when the board gets crowded or to save up for
//      a machine, and buy land when crowded,
//   6. tap a useful spawner, taking turns, or carry an item away from one
//      that has no free tile around it left (it drops only beside itself),
//   7. otherwise wait for a refill or a machine.
// "Useful" means on the way to the goal, or to a spawner that makes
// something useful (see usefulItems). A machine is useful when it makes
// something useful from useful inputs. The bot places a machine beside a
// spawner that drops one of its inputs, so the machine feeds itself, and
// it buys a workbench for each useful spawner it owns, set to merge that
// spawner's lowest useful drop, beside it.
// When the goal of one era is reached the bot plays on in the next, up to
// `untilEra`.
//
// Machines take inputs from next to them; the bot also carries inputs to
// them by hand, one drag per item. How the bot treats machines is an
// option: "off" never buys any, "spare" (the default) carries only items
// it can't pair up right now, "first" carries before it merges, like a
// player keen on their machines.

import { newState } from "../src/core/state.ts";
import type { StatKind, StatRow } from "../src/core/stats.ts";
import type { Catalog } from "../src/game/catalog.ts";
import { LEVELS } from "../src/game/content.ts";
import { build, buildSpawner, machineCost, machineItems, foundationCost, foundationEra, layFoundation, buyNear, buyPlot, canBuild, canBuyPlot, canMergeOnBench, canPay, drag, itemsHeld, machinePrice, machineUnlocked, plotCost, sell, setBench, outlet, spawnerCost, spawnerPrice, step, tap, type At } from "../src/game/rules.ts";
import { MAP, PLOTS, World, type Machine, type Spawner } from "../src/game/world.ts";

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
  counts: { taps: number; merges: number; recipes: number; sells: number; feeds: number; made: number; failed: number; floors: number };
  /** Seconds spent waiting for refills with nothing else to do. */
  idle: number;
  /** Per era, while it was the newest one open (see EraWork). */
  work: EraWork[];
}

/**
 * How an era went: when it opened and got its first machine, and the
 * work done in it, in seconds of hand play (see handSeconds). The player's
 * is the taps and merges; a machine's run counts what making its output by
 * hand takes beyond its inputs. Halves split the era's time in two.
 */
export interface EraWork {
  start: number;
  /** Game seconds of the first machine of this era that saves work bought, or null. */
  firstMachine: number | null;
  hand: [number, number];
  machines: [number, number];
}

/**
 * Per item: seconds of hand play it takes to make: a tap if a spawner
 * that needs no plan drops it, else the cheaper of its recipe and two of
 * the level below; else a tap if a spawner from a plan drops it.
 */
export function handSeconds(cat: Catalog, pace: Pace): number[] {
  const made = new Map<number, [number, number]>();
  for (const r of cat.recipes) if (!made.has(r.out.item)) made.set(r.out.item, [r.a, r.b]);
  const memo: number[] = cat.key.map(() => -1);
  // Spawners built from plans come late: their drops count as made, if they can be.
  const late = new Set<number>();
  for (const sp of cat.spawners) for (const item of sp.items) if (sp.plan < 0) memo[item] = pace.tap;
  else late.add(item);
  const of = (id: number): number => {
    if (memo[id]! >= 0) return memo[id]!;
    memo[id] = Infinity; // A loop through recipes costs too much to take.
    const r = made.get(id);
    const byRecipe = r ? of(r[0]) + of(r[1]) + pace.merge : Infinity;
    const byLevel = cat.level[id]! > 0 ? 2 * of(id - 1) + pace.merge : Infinity;
    const best = Math.min(byRecipe, byLevel);
    return (memo[id] = best === Infinity && late.has(id) ? pace.tap : best);
  };
  return cat.key.map((_, id) => of(id));
}

/** Hand play a run of a machine saves: its output's hand seconds beyond its inputs' (0 for a cart or belt). */
export function machineWork(cat: Catalog, hand: readonly number[], kind: number, item: number): number {
  const k = cat.machines[kind]!;
  if (k.cart > 0 || k.belt || k.store > 0) return 0;
  if (k.workbench) return hand[item]! - 2 * hand[item - 1]!;
  return hand[item]! - k.inputs.reduce((sum, input, i) => sum + hand[input]! * k.counts[i]!, 0);
}

/**
 * Items worth keeping for the goal: the goal itself, the level below any
 * useful item, both inputs of recipes making a useful item, and the plans
 * (and their inputs) of spawners that spawn something useful. Run to a
 * fixpoint.
 */
export function usefulItems(cat: Catalog, goal: number, seeds: readonly number[] = [], era = cat.era[goal]!): Uint8Array {
  const useful = new Uint8Array(cat.key.length);
  // Nothing of an era after `era` (by default the goal's) can be had yet.
  const mark = (id: number): boolean => {
    if (useful[id] || cat.era[id]! > era) return false;
    useful[id] = 1;
    return true;
  };
  mark(goal);
  for (const s of seeds) mark(s);
  let changed = true;
  while (changed) {
    changed = false;
    for (let id = 0; id < cat.key.length; id++) {
      if (useful[id] && cat.level[id]! > 0 && mark(id - 1)) changed = true;
    }
    for (const r of cat.recipes) {
      const out = r.out.item;
      const kind = cat.plan[out]!;
      if (kind >= 0 && cat.spawners[kind]!.era <= era && cat.spawners[kind]!.items.some((i) => useful[i] === 1) && mark(out)) changed = true;
      if (useful[out] === 1 && (mark(r.a) || mark(r.b))) changed = true;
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
    counts: { taps: 0, merges: 0, recipes: 0, sells: 0, feeds: 0, made: 0, failed: 0, floors: 0 },
    idle: 0,
    work: [],
  };
  const hand = handSeconds(cat, opts.pace);
  /** Work done in the newest era, per game minute: [hand, machines]. */
  let minutes: [number, number][] = [];
  const closeEra = () => {
    const era = report.work[report.work.length - 1];
    if (!era) return;
    const half = Math.ceil(minutes.length / 2);
    minutes.forEach(([h, m], i) => {
      era.hand[i < half ? 0 : 1] += h;
      era.machines[i < half ? 0 : 1] += m;
    });
    minutes = [];
  };
  const work = (seconds: number, machine: boolean) => {
    if (report.work.length <= w.era) {
      closeEra();
      while (report.work.length <= w.era) report.work.push({ start: ticks / 20, firstMachine: null, hand: [0, 0], machines: [0, 0] });
    }
    const minute = Math.floor((ticks / 20 - report.work[w.era]!.start) / 60);
    while (minutes.length <= minute) minutes.push([0, 0]);
    minutes[minute]![machine ? 1 : 0] += seconds;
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
        work(machineWork(cat, hand, w.machines[e.machine]!.kind, e.item), true);
      }
      ticks++;
    }
  };

  // What counts as useful depends on the era's goal; worked out again when a new era opens.
  let planned = -1;
  let useful = new Uint8Array(0) as Uint8Array;
  let usefulSpawner: boolean[] = [];
  let usefulMachine: boolean[] = [];
  /** Items to keep this many of, unmerged and unsold: a foundation's, for the machines to come. */
  const reserve = new Map<number, number>();
  /** Items the machines still to buy cost, wished for (see wish). */
  const wished: number[] = [];
  /** Items needed for the goal (or wished for) besides feeding machines: a machine mustn't eat them straight off a spawner. */
  let shared = new Uint8Array(0) as Uint8Array;
  /** Per item: how many more the bot still wants (see demand). */
  let wantMore = new Int32Array(0) as Int32Array;
  /** Per item: how many held the targets don't need. */
  let spare = new Int32Array(0) as Int32Array;
  /** Per item: how many more the plans still to make want. */
  let planMore = new Int32Array(0) as Int32Array;
  /**
   * Whether an item may be used up for `out` (-1: fuel): what plans want
   * goes only to what plans want; else it isn't wanted, or `out` is.
   */
  const spendable = (id: number, out: number) => {
    if (out >= 0 && cat.plan[out]! >= 0) return true;
    if (planMore[id]! > 0) return out >= 0 && planMore[out]! > 0;
    return wantMore[id]! <= 0 || (out >= 0 && wantMore[out]! > 0);
  };
  const plansWanted = () => {
    const plans: number[] = [];
    cat.spawners.forEach((sp, kind) => {
      if (sp.plan >= 0 && sp.era <= w.era && usefulSpawner[kind] && w.spawners.filter((x) => x.kind === kind).length + itemsHeld(w, sp.plan) < perKind) plans.push(sp.plan);
    });
    const targets: { item: number; count: number }[] = [{ item: cat.goal[w.era]!, count: 1 }];
    for (const x of wished) targets.push({ item: x, count: 1 });
    for (const [x, n] of reserve) targets.push({ item: x, count: n });
    ({ first: planMore, want: wantMore, spare } = demand(
      w,
      plans.map((p) => ({ item: p, count: 1 })),
      targets,
    ));
  };
  const plan = () => {
    if (planned !== w.era && planned >= 0) w.currencies[w.era]! += opts.grant ?? 0;
    if (planned !== w.era) wished.length = 0;
    planned = w.era;
    reserve.clear();
    const goal = cat.goal[w.era]!;
    const seeds = [...wished];
    // A machine is worth having when it makes something useful from what this era can have;
    // then its inputs are worth making too, fuel if it needs energy, and its foundation's item.
    const usable = (k: Catalog["machines"][number]) => !k.workbench && k.store === 0 && k.cart === 0 && !k.belt && k.era <= w.era && k.inputs.every((i) => cat.era[i]! <= w.era);
    shared = usefulItems(cat, goal, seeds);
    for (let pass = 0; pass < 3; pass++) {
      useful = usefulItems(cat, goal, seeds);
      usefulMachine = cat.machines.map((k) => usable(k) && useful[k.output] === 1);
      if (use === "off") break;
      cat.machines.forEach((k, i) => {
        if (usefulMachine[i]) for (const x of k.inputs) if (!useful[x]) seeds.push(x);
      });
      if (cat.machines.some((k, i) => usefulMachine[i] && k.energy > 0)) {
        for (const c of cat.chains) if (c.era <= w.era && cat.fuel[c.first]! > 0 && !useful[c.first + 2]) seeds.push(c.first + 2);
      }
      const floor = foundationEra(w);
      if (floor >= 0 && cat.machines.some((k, i) => usefulMachine[i] && k.ground >= 0)) {
        const item = cat.foundation[floor]!;
        if (!useful[item]) seeds.push(item);
        reserve.set(item, FOUNDATION_RESERVE);
      }
    }
    for (const x of wished) reserve.set(x, Math.max(reserve.get(x) ?? 0, 1));
    usefulSpawner = cat.spawners.map((sp) => sp.items.some((i) => useful[i] === 1));
    plansWanted();
  };

  /**
   * Items the machines still to buy cost (and the energy store they need)
   * become worth making and keeping, so the bot can pay for them.
   */
  const wish = () => {
    const before = wished.length;
    const want = (cost: readonly { item: number; count: number }[]) => {
      for (const c of cost) if (!wished.includes(c.item) && itemsHeld(w, c.item) < c.count) wished.push(c.item);
    };
    let energy = false;
    cat.machines.forEach((k, kind) => {
      if (!usefulMachine[kind] || !machineUnlocked(w, kind) || w.machines.some((m) => m.kind === kind)) return;
      want(machineItems(w, kind));
      if (k.energy > 0) energy = true;
    });
    if (energy) {
      let store = -1;
      cat.machines.forEach((k, i) => {
        if (k.store > 0 && machineUnlocked(w, i)) store = i;
      });
      if (store >= 0) want(machineItems(w, store));
    }
    if (wished.length > before) plan();
  };

  const maxTicks = opts.maxSeconds * 20;
  let loops = 0;
  while (report.eraGoals[until] === null && ticks < maxTicks) {
    if (w.era !== planned) plan();
    if (use !== "off" && loops++ % 50 === 0) {
      wish();
      plansWanted();
    }
    const board = scan(w, useful, reserve);
    const feeding = use === "off" ? null : feed(w, board, usefulMachine, (id, out) => !spendable(id, out));
    const action =
      recipe(w, board, useful, usefulSpawner, perKind, (id, out) => !spendable(id, out)) ??
      (use === "first" ? feeding : null) ??
      pair(w, board, useful, reserve) ??
      (use === "spare" ? feeding : null);
    if (action) {
      spend(opts.pace.merge);
      const e = drag(w, action.from, action.to);
      if (e.kind === "merge") {
        seen(e.item);
        if (e.recipe) report.counts.recipes++;
        else report.counts.merges++;
        work(opts.pace.merge, false);
      } else if (e.kind === "fed") report.counts.feeds++;
      else {
        report.counts.failed++;
      }
      continue;
    }
    const raise = nextRaise(w);
    if (raise >= 0) {
      spend(opts.pace.build);
      // On open ground if there is any, so it has tiles of its own to drop on.
      const open = openGround(w, { x: MAP / 2, y: MAP / 2 });
      const e = open ? buildSpawner(w, raise, open) : buyNear(w, { type: "spawner", kind: raise }, { x: MAP / 2, y: MAP / 2 });
      if (e.kind === "raised") {
        report.spawners.push({ key: cat.spawners[raise]!.key, at: now() });
        plansWanted();
      }
      else {
        report.counts.failed++;
      }
      continue;
    }
    if (use !== "off") {
      // A machine eating, straight off a spawner, what the goal needs too moves away.
      const move = relocate(w, shared);
      if (move) {
        spend(opts.pace.build);
        if (drag(w, move.from, move.to).kind === "none") report.counts.failed++;
        continue;
      }
      const b: { kind: number; at: At; merge?: number } | null = nextMachine(w, usefulMachine, shared) ?? nextBench(w, useful);
      if (b) {
        // Lay the foundation under it first, a tap a tile.
        const k = cat.machines[b.kind]!;
        for (let i = 0; i < k.size * k.size && k.ground >= 0; i++) {
          const t = { x: b.at.x + (i % k.size), y: b.at.y + Math.floor(i / k.size) };
          if (w.groundAt(t.x, t.y) >= k.ground) continue;
          spend(opts.pace.tap);
          if (layFoundation(w, t).kind === "ground") report.counts.floors++;
        }
        spend(opts.pace.build);
        const e = build(w, b.kind, b.at);
        if (e.kind === "built") {
          report.machines.push({ key: cat.machines[b.kind]!.key, at: now() });
          const era = report.work[cat.machines[b.kind]!.era];
          if (era && era.firstMachine === null && k.store === 0 && k.cart === 0 && !k.belt) era.firstMachine = now();
          if (b.merge) {
            spend(opts.pace.build);
            setBench(w, e.machine, b.merge, b.merge);
          }
        } else {
          report.counts.failed++;
        }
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
    // Still short: sell a spare item of that era, the dearest first, keeping fuel.
    if (saving) {
      let best: At | null = null;
      for (const [id, tiles] of board.byItem) {
        if (cat.era[id] !== saving.era || spare[id]! <= 0 || cat.price[id]! <= 0 || cat.fuel[id]! > 0 || cat.plan[id]! >= 0) continue;
        if (!best || cat.price[id]! > cat.price[w.itemAt(best.x, best.y)]!) best = tiles[0]!;
      }
      if (best) {
        spend(opts.pace.sell);
        spare[w.itemAt(best.x, best.y)]!--;
        sell(w, best);
        report.counts.sells++;
        continue;
      }
    }
    if (crowded && board.junk.length > 0) {
      spend(opts.pace.sell);
      sell(w, board.junk[0]!);
      report.counts.sells++;
      continue;
    }
    if (crowded) {
      const p = nextPlot(w);
      const cost = p ? plotCost(w, p.px, p.py) : null;
      // Saving up in the same currency: land waits unless the board is all but full.
      const waits = !!saving && !!cost && cost.money[saving.era]! > 0 && board.free >= 3;
      if (p && cost && !waits && canPay(w, cost)) {
        spend(opts.pace.plot);
        buyPlot(w, p.px, p.py);
        report.plots.push(now());
        continue;
      }
    }
    const s = nextSpawner(w, usefulSpawner, lastTap);
    // A spawner boxed in that has waited longer than the one to tap gets room first.
    const room = board.free > 0 ? makeRoom(w, usefulSpawner, lastTap, s < 0 ? Infinity : (lastTap[s] ?? -1)) : null;
    if (room) {
      spend(opts.pace.merge);
      const e = drag(w, room.from, room.to);
      if (e.kind === "none" || e.kind === "refused") {
        report.counts.failed++;
      }
      continue;
    }
    if (s >= 0 && board.free > 0) {
      spend(opts.pace.tap);
      lastTap[s] = ticks;
      const e = tap(w, w.spawners[s]!);
      if (e.kind === "spawn") {
        seen(e.item);
        report.counts.taps++;
        work(opts.pace.tap, false);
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
  closeEra();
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

function scan(w: World, useful: Uint8Array, reserve: ReadonlyMap<number, number>): Board {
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
      if (!useful[id] || (list && list.length > Math.max(SPARES, reserve.get(id) ?? 0) && !mergesOn(w, useful, id))) junk.push(at);
    }
  }
  return { byItem, items, junk, free, owned };
}

/**
 * How many more of each item the bot wants for `targets`, counting what
 * it holds: a missing item is made by its recipe if it has one (a chain's
 * start, or a shortcut), else by merging two of the level below; items
 * only spawners drop end there.
 */
function demand(w: World, first: readonly { item: number; count: number }[], targets: readonly { item: number; count: number }[]): { first: Int32Array; want: Int32Array; spare: Int32Array } {
  const cat = w.cat;
  const want = new Int32Array(cat.key.length);
  const have = new Int32Array(cat.key.length);
  for (let id = 0; id < cat.key.length; id++) have[id] = itemsHeld(w, id);
  const made = new Map<number, { a: number; b: number }>();
  for (const r of cat.recipes) if (!made.has(r.out.item) && cat.era[r.a]! <= w.era && cat.era[r.b]! <= w.era) made.set(r.out.item, { a: r.a, b: r.b });
  const need = (id: number, n: number, depth: number): void => {
    const take = Math.min(have[id]!, n);
    have[id]! -= take;
    n -= take;
    if (n <= 0 || depth > 40) return;
    want[id]! += n;
    const r = made.get(id);
    if (r) {
      need(r.a, n, depth + 1);
      need(r.b, n, depth + 1);
    } else if (cat.level[id]! > 0) need(id - 1, 2 * n, depth + 1);
  };
  // The first targets (spawner plans) get what is held before the others.
  for (const t of first) if (t.item >= 0 && cat.era[t.item]! <= w.era) need(t.item, t.count, 0);
  const firstWant = want.slice();
  for (const t of targets) if (t.item >= 0 && cat.era[t.item]! <= w.era) need(t.item, t.count, 0);
  // What is held and set aside for none of the targets.
  return { first: firstWant, want, spare: have };
}

/** Foundation items the bot keeps in hand: enough for a 2 × 2 machine. */
const FOUNDATION_RESERVE = 4;

/** Copies the bot keeps of an item that is only a recipe input. */
const SPARES = 2;

/** Whether merging two of an item leads somewhere useful (never for a plan, which belongs to no chain). */
function mergesOn(w: World, useful: Uint8Array, id: number): boolean {
  return w.cat.level[id]! >= 0 && w.cat.level[id]! < LEVELS - 1 && useful[id + 1] === 1;
}

/** A spawner kind whose plan the bot holds and whose price it can pay, or -1. */
function nextRaise(w: World): number {
  for (let kind = 0; kind < w.cat.spawners.length; kind++) {
    const k = w.cat.spawners[kind]!;
    if (k.plan >= 0 && itemsHeld(w, k.plan) > 0 && canPay(w, spawnerCost(w, kind))) return kind;
  }
  return -1;
}

/** The best recipe on the board: spawner plans first (up to `perKind` spawners each, plans held counted), then the highest useful result. */
function recipe(w: World, board: Board, useful: Uint8Array, usefulSpawner: boolean[], perKind: number, kept: (id: number, out: number) => boolean): { from: At; to: At } | null {
  let best: { from: At; to: At; score: number } | null = null;
  for (const r of w.cat.recipes) {
    const a = board.byItem.get(r.a);
    const b = board.byItem.get(r.b);
    if (!a || !b) continue;
    // What is kept for something that matters more isn't spent on this.
    if (kept(r.a, r.out.item) || kept(r.b, r.out.item)) continue;
    let score: number;
    const kind = w.cat.plan[r.out.item]!;
    if (kind >= 0) {
      if (!usefulSpawner[kind] || w.spawners.filter((s) => s.kind === kind).length + itemsHeld(w, r.out.item) >= perKind) continue;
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
function pair(w: World, board: Board, useful: Uint8Array, reserve: ReadonlyMap<number, number>): { from: At; to: At } | null {
  let best: { from: At; to: At; level: number } | null = null;
  for (const [id, tiles] of board.byItem) {
    if (tiles.length < 2 + (reserve.get(id) ?? 0) || !useful[id] || !mergesOn(w, useful, id)) continue;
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
    if (!usefulSpawner[s.kind] || s.stock <= 0 || !outlet(w, s, 1)) continue;
    if (best < 0 || (lastTap[i] ?? -1) < (lastTap[best] ?? -1)) best = i;
  }
  return best;
}

/**
 * A useful spawner with stock but every tile around it taken, last tapped
 * before `before` (so it isn't skipped for one that can drop): one item
 * beside it carried to the nearest free tile touching no spawner, so it can
 * drop again; null when there is none or nowhere to carry it.
 */
function makeRoom(w: World, usefulSpawner: boolean[], lastTap: number[], before: number): { from: At; to: At } | null {
  // A useful spawner crowded by structures moves to open ground first.
  for (const s of w.spawners) {
    if (!usefulSpawner[s.kind] || s.locked) continue;
    let crowd = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && w.structure(s.x + dx, s.y + dy)) crowd++;
    if (crowd < 3) continue;
    const to = openGround(w, s);
    if (to) return { from: { x: s.x, y: s.y }, to };
  }
  for (let i = 0; i < w.spawners.length; i++) {
    const s = w.spawners[i]!;
    if (!usefulSpawner[s.kind] || s.stock <= 0 || outlet(w, s, 1) || (lastTap[i] ?? -1) >= before) continue;
    let from: At | null = null;
    for (let dy = -1; dy <= 1 && !from; dy++) for (let dx = -1; dx <= 1 && !from; dx++) if (w.itemAt(s.x + dx, s.y + dy) >= 0) from = { x: s.x + dx, y: s.y + dy };
    if (!from) {
      // Boxed in by structures: move the spawner itself to open ground.
      const to = openGround(w, s);
      if (to && !s.locked) return { from: { x: s.x, y: s.y }, to };
      continue;
    }
    let to: At | null = null;
    let best = Infinity;
    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        if (!w.free(x, y) || w.spawners.some((o) => Math.max(Math.abs(x - o.x), Math.abs(y - o.y)) < 2)) continue;
        const d = (x - s.x) ** 2 + (y - s.y) ** 2;
        if (d < best) [to, best] = [{ x, y }, d];
      }
    }
    if (to) return { from, to };
  }
  return null;
}

/** The free tile nearest `near` with every tile around it free too (owned), or null. */
function openGround(w: World, near: At): At | null {
  let best: At | null = null;
  let d = Infinity;
  for (let y = 1; y < MAP - 1; y++) {
    for (let x = 1; x < MAP - 1; x++) {
      let ok = true;
      for (let dy = -1; dy <= 1 && ok; dy++) for (let dx = -1; dx <= 1 && ok; dx++) ok = w.free(x + dx, y + dy);
      if (!ok) continue;
      const e = (x - near.x) ** 2 + (y - near.y) ** 2;
      if (e < d) [best, d] = [{ x, y }, e];
    }
  }
  return best;
}

/** An item on the board that a useful machine has room for, and the machine to carry it to. */
function feed(w: World, board: Board, usefulMachine: boolean[], kept: (id: number, out: number) => boolean): { from: At; to: At } | null {
  for (const m of w.machines) {
    if (!usefulMachine[m.kind]) continue;
    for (let i = 0; i < m.inputs.length; i++) {
      if (m.buffer[i]! >= m.counts[i]! * m.runs) continue;
      const tiles = board.byItem.get(m.inputs[i]!);
      if (tiles && !kept(m.inputs[i]!, m.output)) return { from: tiles[0]!, to: { x: m.x, y: m.y } };
    }
  }
  // An energy store running low gets the cheapest fuel on the board.
  for (const m of w.machines) {
    if (w.cat.machines[m.kind]!.store === 0 || m.energy >= w.storeCap(m.kind) * 0.75) continue;
    let best: At | null = null;
    for (const [id, tiles] of board.byItem) {
      if (w.cat.fuel[id]! <= 0 || kept(id, -1)) continue;
      if (!best || w.cat.price[id]! < w.cat.price[w.itemAt(best.x, best.y)]!) best = tiles[0]!;
    }
    if (best) return { from: best, to: { x: m.x, y: m.y } };
  }
  return null;
}

/**
 * A useful machine the bot has none of yet, can afford (its foundation
 * too) and has room for, with the spot nearest the centre. One that needs
 * energy stands beside an energy store; with no room beside one, the bot
 * builds a new store first.
 */
function nextMachine(w: World, usefulMachine: boolean[], shared: Uint8Array): { kind: number; at: At } | null {
  let needsStore = false;
  for (let kind = 0; kind < w.cat.machines.length; kind++) {
    if (!usefulMachine[kind] || !machineUnlocked(w, kind) || w.machines.some((m) => m.kind === kind)) continue;
    if (!canPay(w, machineCost(w, kind))) continue;
    const at = spot(w, kind, undefined, shared);
    if (at) return { kind, at };
    // No spot only for want of an energy store beside it: a new store makes room.
    if (w.cat.machines[kind]!.energy > 0 && spot(w, kind, undefined, shared, undefined, true)) needsStore = true;
  }
  // At most one energy store for every three machines that need energy, and a first one.
  const stores = w.machines.filter((m) => w.cat.machines[m.kind]!.store > 0).length;
  const users = w.machines.filter((m) => w.cat.machines[m.kind]!.energy > 0).length;
  return needsStore && stores <= users / 3 ? nextStore(w) : null;
}

/** A machine beside a spawner whose drops it eats though the goal needs them too, and a spot to move it to; or null. */
function relocate(w: World, shared: Uint8Array): { from: At; to: At } | null {
  for (const m of w.machines) {
    const k = w.cat.machines[m.kind]!;
    if (m.locked || k.inputs.length === 0) continue;
    const bad = w.spawners.some((s) => touches(m.x, m.y, k.size, s) && w.cat.spawners[s.kind]!.items.some((d) => k.inputs.includes(d) && shared[d] === 1));
    if (!bad) continue;
    const to = spot(w, m.kind, undefined, shared, m);
    if (to && (to.x !== m.x || to.y !== m.y)) return { from: { x: m.x, y: m.y }, to };
  }
  return null;
}

/** The newest energy store the bot may build and pay for, on open ground with room around it for machines; or null. */
function nextStore(w: World): { kind: number; at: At } | null {
  let kind = -1;
  w.cat.machines.forEach((k, i) => {
    if (k.store > 0 && machineUnlocked(w, i)) kind = i;
  });
  if (kind < 0 || !canPay(w, machineCost(w, kind))) return null;
  const size = w.cat.machines[kind]!.size;
  let best: { at: At; d: number } | null = null;
  const c = MAP / 2 - size / 2;
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (!canBuild(w, kind, { x, y })) continue;
      // Room for machines around it: free owned tiles in a ring two tiles wide.
      let room = 0;
      for (let dy = -2; dy < size + 2; dy++) for (let dx = -2; dx < size + 2; dx++) if (w.free(x + dx, y + dy)) room++;
      const d = (x - c) ** 2 + (y - c) ** 2 - room * 40;
      if (!best || d < best.d) best = { at: { x, y }, d };
    }
  }
  return best ? { kind, at: best.at } : null;
}

/** Whether two square footprints share an edge. */
function besides(ax: number, ay: number, as: number, bx: number, by: number, bs: number): boolean {
  const overlapX = ax < bx + bs && bx < ax + as;
  const overlapY = ay < by + bs && by < ay + as;
  return ((ax + as === bx || bx + bs === ax) && overlapY) || ((ay + as === by || by + bs === ay) && overlapX);
}

/** A useful, unlocked machine kind the bot has none of yet but can't afford. */
function wanted(w: World, usefulMachine: boolean[]): { kind: number; era: number } | null {
  // A spawner whose plan it holds comes first.
  for (let kind = 0; kind < w.cat.spawners.length; kind++) {
    const k = w.cat.spawners[kind]!;
    if (k.plan >= 0 && itemsHeld(w, k.plan) > 0 && w.currencies[k.era]! < spawnerPrice(w, kind)) return { kind, era: k.era };
  }
  for (let kind = 0; kind < w.cat.machines.length; kind++) {
    if (!usefulMachine[kind] || !machineUnlocked(w, kind) || w.machines.some((m) => m.kind === kind)) continue;
    const k = w.cat.machines[kind]!;
    if (w.currencies[k.era]! < machinePrice(w, kind)) return { kind, era: k.era };
  }
  return null;
}

/**
 * A workbench for a useful spawner that has no machine beside it yet, set
 * to merge two of the spawner's lowest useful drop, placed beside it; null
 * when none is allowed, affordable or fits.
 */
function nextBench(w: World, useful: Uint8Array): { kind: number; at: At; merge: number } | null {
  const kind = w.cat.machines.findIndex((k) => k.workbench);
  if (kind < 0 || !machineUnlocked(w, kind)) return null;
  if (!canPay(w, machineCost(w, kind))) return null;
  for (const s of w.spawners) {
    if (w.machines.some((m) => touches(m.x, m.y, w.cat.machines[m.kind]!.size, s))) continue;
    const drops = w.cat.spawners[s.kind]!.items.filter((d) => useful[d] === 1 && mergesOn(w, useful, d) && canMergeOnBench(w, d, d));
    if (drops.length === 0) continue;
    const merge = drops.reduce((a, b) => (w.cat.level[b]! < w.cat.level[a]! ? b : a));
    const at = spot(w, kind, [s]);
    if (at) return { kind, at, merge };
  }
  return null;
}

/** Whether a tile lies straight next to a size × size footprint at (x, y). */
function touches(x: number, y: number, size: number, t: At): boolean {
  const alongX = t.x >= x && t.x < x + size && (t.y === y - 1 || t.y === y + size);
  const alongY = t.y >= y && t.y < y + size && (t.x === x - 1 || t.x === x + size);
  return alongX || alongY;
}

/**
 * Where a machine fits with a free tile beside it to drop its output on:
 * beside one of `feeders` (spawners) if it can, so it takes its inputs on
 * its own; else beside any spawner dropping one of its inputs; else
 * nearest the middle of the map.
 */
function spot(w: World, kind: number, feeders?: readonly At[], shared?: Uint8Array, self?: Machine, anyEnergy = false): At | null {
  const k = w.cat.machines[kind]!;
  const size = k.size;
  // Spawners whose drops it takes: beside one it feeds itself, unless the drop is needed elsewhere too.
  const drops = w.spawners.filter((s) => w.cat.spawners[s.kind]!.items.some((d) => k.inputs.includes(d)));
  const eats = (s: Spawner) => w.cat.spawners[s.kind]!.items.some((d) => k.inputs.includes(d) && shared?.[d] === 1);
  const near = feeders ?? drops.filter((s) => !eats(s));
  const avoid = feeders ? [] : drops.filter((s) => eats(s));
  let best: { at: At; d: number } | null = null;
  const c = MAP / 2 - size / 2;
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (!w.owned(x, y) || !machineUnlocked(w, kind) || !w.fits(x, y, size, self ? w.structure(self.x, self.y) : null)) continue;
      if (avoid.some((s) => touches(x, y, size, s))) continue;
      // Ground it lacks must be laid, with the items in hand.
      if (k.ground >= 0) {
        let missing = 0;
        for (let i = 0; i < size * size; i++) if (w.groundAt(x + (i % size), y + Math.floor(i / size)) < k.ground) missing++;
        if (missing > 0) {
          const floor = foundationEra(w);
          const cost = floor >= k.ground ? foundationCost(w, floor).items[0] : undefined;
          if (!cost || itemsHeld(w, cost.item) < missing * cost.count) continue;
        }
      }
      // A machine that needs energy stands beside an energy store.
      if (k.energy > 0 && !anyEnergy && !w.machines.some((m) => w.cat.machines[m.kind]!.store > 0 && besides(x, y, size, m.x, m.y, w.cat.machines[m.kind]!.size))) continue;
      let open = 0;
      for (let i = 0; i < size; i++) if (w.free(x + i, y + size) || w.free(x + size, y + i)) open++;
      if (open === 0) continue;
      const fed = near.some((s) => touches(x, y, size, s));
      if (feeders && !fed) continue;
      const d = (x - c) ** 2 + (y - c) ** 2 - (fed ? MAP * MAP * 4 : 0);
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
