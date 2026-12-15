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
//   1. feed a camp that powers a machine and runs low,
//   2. make a recipe whose result leads to the goal (spawner and machine
//      plans first), and buy the spawner of a plan as soon as it can pay,
//   3. merge the lowest useful pair,
//   4. carry an item into a machine that takes it (see below),
//   5. clear room beside a machine whose output has nowhere to go,
//   6. buy a useful machine it can afford, one of each kind, beside a
//      camp (putting up a camp where the machine will go if need be), and
//      a camp or two touching spawners, which then refill faster,
//   7. sell useless items when the board gets crowded or to save up for
//      a machine, and buy land when crowded or a machine has no room,
//   8. tap a useful spawner, taking turns (one dropping fuel first when a
//      camp is low and there is none), or carry an item away from one that
//      has no free tile around it left (it drops only beside itself),
//   9. otherwise wait for a refill or a machine.
// "Useful" means on the way to the goal, or to a spawner that makes
// something useful (see usefulItems). A machine is useful when it makes
// something useful from useful inputs; producers (no inputs) and
// workbenches are left out: with them the bot clutters its land with
// their output and stalls in the Bronze Age. An era's goal made by a goal machine (the Bridge works) is
// built as a layout (see layoutParts): the machine with a source touching
// it for every input, paving under it and camps beside it, so it runs
// steadily on its own.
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
import { build, buildSpawner, machineCost, machineItems, foundationCost, foundationEra, layFoundation, buyNear, buyPlot, canBuild, canBuyPlot, canMergeOnBench, canPay, drag, machineStatus, itemsHeld, machinePrice, machineUnlocked, outgrown, plotCost, sell, setBench, outlet, spawnerCost, spawnerPlaced, spawnerPrice, spawnerUnlocked, step, tap, type At, type GameEvent } from "../src/game/rules.ts";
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
  counts: { taps: number; merges: number; recipes: number; sells: number; feeds: number; made: number; failed: number; floors: number; chains: number };
  /**
   * Energy through the camps over the game: food they took in on their own
   * (from what touches them) and food fed by hand; what machine runs used,
   * what boosting spawners used, and what is left in them at the end.
   */
  energy: { pulled: number; fed: number; runs: number; boosts: number; left: number };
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
  // Spawners built from plans or made by merging come late: their drops count as made, if they can be.
  const late = new Set<number>();
  for (const sp of cat.spawners) for (const item of sp.items) if (sp.plan < 0 && !sp.made) memo[item] = pace.tap;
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

/** The spawner kind a blueprint makes when dropped onto a spawner (see MadeDef), or -1. */
export function blueprintSpawner(cat: Catalog, item: number): number {
  if (!cat.blueprint[item]) return -1;
  const u = cat.upgrades.find((x) => x.item === item && x.out.type === "spawner" && x.on.type === "spawner");
  return u ? u.out.kind : -1;
}

/** The items an era's goal takes: its goal item, or the two items merged into its goal structure (the same one twice for two top items). */
export function goalItems(cat: Catalog, era: number): number[] {
  const g = cat.goalBuild[era];
  if (!g) return cat.goal[era]! >= 0 ? [cat.goal[era]!] : [];
  const b = cat.builds.find((x) => x.out.type === g.type && x.out.kind === g.kind);
  return b ? [b.a, b.b] : [];
}

/**
 * Items worth keeping for the goal: the goal itself, the level below any
 * useful item and both inputs of recipes making a useful item, run to a
 * fixpoint; then what makes a spawner that drops one of those (its plan,
 * its blueprint or its two items), with what that needs in turn; only for
 * spawner kinds `wanted` (by default all). `path` items count as the goal
 * (a goal structure's other item); `seeds` are wanted besides (machine
 * parts, fuel) but bring no spawners.
 */
export function usefulItems(cat: Catalog, goal: number, seeds: readonly number[] = [], era = cat.era[goal]!, wanted: (kind: number) => boolean = () => true, path: readonly number[] = []): Uint8Array {
  const useful = new Uint8Array(cat.key.length);
  // Nothing of an era after `era` (by default the goal's) can be had yet.
  const mark = (id: number): boolean => {
    if (useful[id] || cat.era[id]! > era) return false;
    useful[id] = 1;
    return true;
  };
  // Levels below and recipe ingredients of what is useful, until nothing changes.
  const close = (): void => {
    for (let changed = true; changed; ) {
      changed = false;
      for (let id = 0; id < cat.key.length; id++) {
        if (useful[id] && cat.level[id]! > 0 && mark(id - 1)) changed = true;
      }
      for (const r of cat.recipes) if (useful[r.out.item] === 1 && (mark(r.a) || mark(r.b))) changed = true;
    }
  };
  mark(goal);
  for (const s of path) mark(s);
  close();
  // Spawners dropping something on the way to the goal itself (not to a machine's parts or
  // fuel, needed only a few at a time): what makes them (a plan's recipe, a blueprint, two
  // items). One step only, so the items making a spawner don't make the spawners dropping
  // them useful in turn, which would keep everything.
  const onTheWay = useful.slice();
  for (const s of seeds) mark(s);
  close();
  const drops = (kind: number) => wanted(kind) && cat.spawners[kind]!.era <= era && cat.spawners[kind]!.items.some((i) => onTheWay[i] === 1);
  for (const r of cat.recipes) {
    const out = r.out.item;
    const kind = cat.plan[out]! >= 0 ? cat.plan[out]! : blueprintSpawner(cat, out);
    if (kind >= 0 && drops(kind)) mark(out);
  }
  for (const b of cat.builds) if (b.out.type === "spawner" && b.era <= era && drops(b.out.kind)) [b.a, b.b].forEach(mark);
  close();
  return useful;
}

/** Seconds waited for refills in five minutes from which the bot puts camps beside spawners to boost them. */
const WAITS_FOR_BOOST = 30;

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
    counts: { taps: 0, merges: 0, recipes: 0, sells: 0, feeds: 0, made: 0, failed: 0, floors: 0, chains: 0 },
    energy: { pulled: 0, fed: 0, runs: 0, boosts: 0, left: 0 },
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
  /** A structure was made: one a blueprint or merge made counts as a spawner raised, and the era's goal as reached. */
  const assembled = (e: GameEvent) => {
    if (e.kind !== "assembled") return;
    if (e.type === "spawner") report.spawners.push({ key: e.key.slice(e.key.indexOf(":") + 1), at: now() });
    if (e.newEra && report.eraGoals[w.era - 1] === null) report.eraGoals[w.era - 1] = now();
  };
  /** Lets the world run while the player spends `seconds` on an action. */
  const spend = (seconds: number) => {
    const end = Math.round((now() + seconds) * 20);
    while (ticks < end) {
      for (const e of step(w)) {
        if (e.kind === "pulled" && e.machine >= 0 && cat.machines[w.machines[e.machine]!.kind]!.store > 0) report.energy.pulled += cat.fuel[e.item]!;
        if ((e.kind === "made" || e.kind === "ran") && e.machine >= 0) report.energy.runs += cat.machines[w.machines[e.machine]!.kind]!.energy;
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
  /** Items on the way to the goal itself, without machine parts and fuel (see usefulItems' path). */
  let onPath = new Uint8Array(0) as Uint8Array;
  /** Spawner kinds worth making or improving (see plan). */
  let pathSpawner: boolean[] = [];
  let usefulMachine: boolean[] = [];
  /** Items to keep this many of, unmerged and unsold: a foundation's, for the machines to come. */
  const reserve = new Map<number, number>();
  /** Items the machines still to buy cost, wished for (see wish). */
  const wished: number[] = [];
  /** Wished items that unlock a machine for a chain: they get first claim, as plans do. */
  const unlocks = new Set<number>();
  /** Items needed for the goal (or wished for) besides feeding machines: a machine mustn't eat them straight off a spawner. */
  let shared = new Uint8Array(0) as Uint8Array;
  /** Per item: how many more the bot still wants (see demand). */
  let wantMore = new Int32Array(0) as Int32Array;
  /** Per item: how many held the targets don't need. */
  let spare = new Int32Array(0) as Int32Array;
  /** Machine plans the bot wants made: a useful machine's, the era's goal machine's, and an energy store's. */
  const machinePlans = new Set<number>();
  /** Per item: how many more the plans (and chain unlocks) still to make want. */
  let planMore = new Int32Array(0) as Int32Array;
  /**
   * Whether an item may be used up for `out` (-1: fuel): what plans want
   * goes only to what plans want; else it isn't wanted, or `out` is.
   */
  const spendable = (id: number, out: number) => {
    if (out >= 0 && (cat.plan[out]! >= 0 || cat.blueprint[out])) return true;
    if (planMore[id]! > 0) return out >= 0 && planMore[out]! > 0;
    return wantMore[id]! <= 0 || (out >= 0 && wantMore[out]! > 0);
  };
  /**
   * Spawners made from two items that the bot wants: a useful one it has
   * none of, and one more of a kind for each plan it holds that improves
   * that kind (the plan uses one up).
   */
  const wantedBuilds = () =>
    cat.builds.filter((b) => {
      if (b.out.type !== "spawner" || b.era > w.era || !pathSpawner[b.out.kind]) return false;
      const plans = cat.upgrades.filter((u) => u.on.type === "spawner" && u.on.kind === b.out.kind && cat.blueprint[u.item]).reduce((n, u) => n + itemsHeld(w, u.item), 0);
      return w.spawners.filter((x) => x.kind === b.out.kind).length < 1 + plans;
    });
  const plansWanted = () => {
    const plans: number[] = [];
    cat.spawners.forEach((sp, kind) => {
      if (sp.plan >= 0 && sp.era <= w.era && pathSpawner[kind] && w.spawners.filter((x) => x.kind === kind).length + itemsHeld(w, sp.plan) < perKind) plans.push(sp.plan);
    });
    for (const u of cat.upgrades) {
      if (u.out.type !== "spawner" || !cat.blueprint[u.item] || u.era > w.era || !pathSpawner[u.out.kind]) continue;
      if (w.spawners.filter((x) => x.kind === u.out.kind).length + itemsHeld(w, u.item) < perKind) plans.push(u.item);
    }
    // Spawners made from two items: their items, as plans are.
    const builds: { item: number; count: number }[] = [];
    for (const b of wantedBuilds()) {
      if (b.a === b.b) builds.push({ item: b.a, count: 2 });
      else builds.push({ item: b.a, count: 1 }, { item: b.b, count: 1 });
    }
    for (const p of machinePlans) if (itemsHeld(w, p) === 0 && !w.machines.some((m) => m.kind === cat.machinePlan[p])) plans.push(p);
    const g = goalItems(cat, w.era);
    const targets: { item: number; count: number }[] = g.length === 2 && g[0] === g[1] ? [{ item: g[0]!, count: 2 }] : g.map((item) => ({ item, count: 1 }));
    for (const x of wished) targets.push({ item: x, count: 1 });
    for (const [x, n] of reserve) targets.push({ item: x, count: n });
    ({ first: planMore, want: wantMore, spare } = demand(
      w,
      [...[...plans, ...unlocks].map((p) => ({ item: p, count: 1 })), ...builds],
      targets,
    ));
  };
  const plan = () => {
    if (planned !== w.era && planned >= 0) w.currencies[w.era]! += opts.grant ?? 0;
    if (planned !== w.era) {
      wished.length = 0;
      unlocks.clear();
    }
    planned = w.era;
    reserve.clear();
    // A goal structure: the first of its two items stands for the goal, the other is a seed.
    const [goal = -1, ...more] = goalItems(cat, w.era);
    const seeds = [...wished, ...more];
    // A machine is worth having when it makes something useful from what this era can have;
    // then its inputs are worth making too, fuel if it needs energy, and its foundation's item.
    const usable = (k: Catalog["machines"][number]) => !k.workbench && k.store === 0 && k.cart === 0 && !k.belt && k.era <= w.era && k.inputs.every((i) => cat.era[i]! <= w.era);
    // The era's goal made by a goal machine: what it uses and its plan are worth making.
    const goalMachine = (k: Catalog["machines"][number]) => k.goalRuns > 0 && cat.itemId(`goal:${k.key}`) === goal;
    for (const k of cat.machines) if (goalMachine(k)) seeds.push(...k.inputs, ...(k.plan >= 0 ? [k.plan] : []));
    // Spawner kinds worth making: an improved one (out of a plan) while the bot has fewer than
    // perKind; a basic one (out of two items) it has none of, or that an improved one it wants
    // grows out of (the plan uses it up).
    const count = (kind: number) => w.spawners.filter((s) => s.kind === kind).length;
    const improved = new Set(cat.upgrades.filter((u) => u.out.type === "spawner").map((u) => u.out.kind));
    const wanted = (kind: number): boolean => {
      if (improved.has(kind) || cat.spawners[kind]!.plan >= 0) return count(kind) < perKind;
      return count(kind) === 0 || cat.upgrades.some((u) => u.on.type === "spawner" && u.on.kind === kind && u.out.type === "spawner" && count(u.out.kind) < perKind);
    };
    shared = usefulItems(cat, goal, seeds, undefined, wanted, more);
    machinePlans.clear();
    for (let pass = 0; pass < 3; pass++) {
      useful = usefulItems(cat, goal, seeds, undefined, wanted, more);
      // Producers (no inputs) clutter the land with output the bot doesn't keep up with, so it leaves them be.
      usefulMachine = cat.machines.map((k) => usable(k) && k.inputs.length > 0 && (useful[k.output] === 1 || goalMachine(k)));
      // The machines of the goal machine's layout too.
      if (layout) for (const p of layout.parts) if (p.type === "machine" && cat.machines[p.id]!.store === 0) usefulMachine[p.id] = true;
      // Plans (or the items) of the machines worth having, and of an energy store when they need energy.
      const energy = cat.machines.some((k, i) => usefulMachine[i] && k.energy > 0);
      cat.machines.forEach((k, i) => {
        // An energy store only for machines that need energy (boosting spawners waits for waits, see WAITS_FOR_BOOST).
        if (!(usefulMachine[i] || (k.store > 0 && energy))) return;
        // One made by merging: the items it is made of (see madeItems).
        if (k.made && k.era <= w.era) for (const it of madeItems(cat, i)) if (!seeds.includes(it)) seeds.push(it);
        if (k.plan < 0 || cat.era[k.plan]! > w.era || machinePlans.has(k.plan)) return;
        machinePlans.add(k.plan);
        seeds.push(k.plan);
      });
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
        // Enough for the biggest of them.
        const tiles = Math.max(...cat.machines.filter((k, i) => usefulMachine[i] && k.ground >= 0).map((k) => k.size * k.size));
        reserve.set(item, Math.max(FOUNDATION_RESERVE, tiles));
      }
    }
    for (const x of wished) reserve.set(x, Math.max(reserve.get(x) ?? 0, 1));
    usefulSpawner = cat.spawners.map((sp) => sp.items.some((i) => useful[i] === 1));
    // Spawners worth making or improving: those dropping something on the way to the goal itself.
    onPath = usefulItems(cat, goal, [], undefined, wanted, more);
    pathSpawner = cat.spawners.map((sp) => sp.items.some((i) => onPath[i] === 1));
    plansWanted();
  };

  /**
   * Items the machines still to buy cost (and the energy store they need)
   * become worth making and keeping, so the bot can pay for them; for a
   * machine that could stand in a chain, so do its unlock and a workbench.
   */
  const wish = () => {
    const before = wished.length;
    const want = (cost: readonly { item: number; count: number }[]) => {
      for (const c of cost) if (!wished.includes(c.item) && itemsHeld(w, c.item) < c.count) wished.push(c.item);
    };
    let energy = false;
    // An unlock made is no longer worth keeping.
    for (const x of unlocks) {
      if (!w.discovered[x]) continue;
      unlocks.delete(x);
      wished.splice(wished.indexOf(x), 1);
    }
    const bench = cat.machines.findIndex((k) => k.workbench);
    cat.machines.forEach((k, kind) => {
      if (!usefulMachine[kind] || w.machines.some((m) => m.kind === kind)) return;
      // A machine a spawner the bot has could feed in a chain: merge up to
      // what unlocks it, and keep what a workbench for it costs.
      const canChain = bench >= 0 && chainable(kind);
      if (canChain && !machineUnlocked(w, kind) && k.unlock >= 0) {
        if (!wished.includes(k.unlock)) wished.push(k.unlock);
        unlocks.add(k.unlock);
      }
      if (canChain) want(machineItems(w, bench));
      if (!machineUnlocked(w, kind)) return;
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

  /** Per machine kind: times no chain fitted though it could pay, and the loop to look again. */
  const chainFails: number[] = [];
  const chainRetry: number[] = [];
  /** Whether a spawner the bot has could feed a machine kind of this era in a chain. */
  const chainable = (kind: number) => cat.machines[kind]!.era === w.era && w.spawners.some((sp) => chainMerge(w, kind, sp.kind) >= 0);
  /** A machine kind left to a chain: one could feed it, and a spot hasn't failed too often. */
  const forChain = (kind: number) => chainable(kind) && (chainFails[kind] ?? 0) < CHAIN_TRIES;
  /** Machines and spawners in a chain the bot built: they stay where they are. */
  const chained = new Set<Machine | Spawner>();
  /** A chain for the first useful machine kind the bot has none of yet that has one. */
  const nextChain = (): ChainPlan | null => {
    for (let kind = 0; kind < cat.machines.length; kind++) {
      if (!usefulMachine[kind] || w.machines.some((m) => m.kind === kind)) continue;
      // Looked for in full only every so often, once it is affordable and has no spot.
      if (loops < (chainRetry[kind] ?? 0)) continue;
      const plan = chainSpot(w, kind);
      if (plan) return plan;
      if (chainable(kind) && obtainable(w, kind)) {
        chainFails[kind] = (chainFails[kind] ?? 0) + 1;
        chainRetry[kind] = loops + 50;
      }
    }
    return null;
  };
  /**
   * Lays the foundation a machine lacks, a tap a tile, buys it and (a
   * workbench) sets its merge; the machine's index, or -1.
   */
  const place = (kind: number, at: At, merge?: number): number => {
    const k = cat.machines[kind]!;
    for (let i = 0; i < k.size * k.size && k.ground >= 0; i++) {
      const t = { x: at.x + (i % k.size), y: at.y + Math.floor(i / k.size) };
      if (w.groundAt(t.x, t.y) >= k.ground) continue;
      spend(opts.pace.tap);
      if (layFoundation(w, t).kind === "ground") report.counts.floors++;
    }
    const index = k.made ? make(kind, at) : buy(kind, at);
    if (index < 0) {
      report.counts.failed++;
      return -1;
    }
    report.machines.push({ key: k.key, at: now() });
    const era = report.work[k.era];
    if (era && era.firstMachine === null && k.store === 0 && k.cart === 0 && !k.belt) era.firstMachine = now();
    if (merge !== undefined) {
      spend(opts.pace.build);
      setBench(w, index, merge, merge);
    }
    return index;
  };
  /** Buys a machine onto `at`; its index, or -1. */
  const buy = (kind: number, at: At): number => {
    spend(opts.pace.build);
    const e = build(w, kind, at);
    return e.kind === "built" ? e.machine : -1;
  };
  /**
   * Makes a machine by merging and moves it onto `at`: its two items merged,
   * or its predecessor made there first and its item dropped on it. Its index, or -1.
   */
  const make = (kind: number, at: At): number => {
    const r = machineRecipe(cat, kind);
    if (!r) return -1;
    const tile = (item: number, not?: At): At | null => {
      for (let i = 0; i < w.cells.length; i++) {
        const t = { x: i % MAP, y: Math.floor(i / MAP) };
        if (w.cells[i] === item + 1 && (!not || t.x !== not.x || t.y !== not.y)) return t;
      }
      return null;
    };
    if (r.on >= 0) {
      if (make(r.on, at) < 0) return -1;
      const from = tile(r.items[0]!);
      if (!from) return -1;
      spend(opts.pace.merge);
      const e = drag(w, from, at);
      assembled(e);
      return e.kind === "assembled" ? w.machineAt(at.x, at.y) : -1;
    }
    const b = tile(r.items[1]!);
    const a = b && tile(r.items[0]!, b);
    if (!a || !b) return -1;
    spend(opts.pace.merge);
    const e = drag(w, a, b);
    assembled(e);
    if (e.kind !== "assembled") return -1;
    if (b.x !== at.x || b.y !== at.y) {
      spend(opts.pace.build);
      if (drag(w, b, at).kind !== "move") return -1;
    }
    return w.machineAt(at.x, at.y);
  };

  /** The goal machine's layout being built, if any. */
  let layout: Layout | null = null;
  /**
   * One step towards the goal machine's layout: an item carried out of its
   * ground, a spawner moved into place, a structure built or moved; "acted"
   * if it did one, else "idle" (nothing to do, or waiting to afford it).
   */
  const layoutStep = (): "acted" | "idle" => {
    const goalKind = cat.machines.findIndex((k) => k.goalRuns > 0 && cat.itemId(`goal:${k.key}`) === cat.goal[w.era]);
    if (goalKind < 0 || use === "off") return "idle";
    const k = cat.machines[goalKind]!;
    if (!w.machines.some((m) => m.kind === goalKind) && itemsHeld(w, k.plan) === 0) return "idle";
    // Once the goal machine stands, the layout is built around it; before, wherever there is ground for all of it.
    const built = w.machines.find((m) => m.kind === goalKind);
    if (built && (!layout || layout.x !== built.x - 2 || layout.y !== built.y - 1)) {
      const shape = layoutParts(w, goalKind);
      layout = shape ? { x: built.x - 2, y: built.y - 1, w: shape.w, h: shape.h, parts: shape.parts } : null;
    } else if (!built && (!layout || !layoutValid(w, layout))) {
      const shape = layoutParts(w, goalKind);
      layout = shape ? planLayout(w, shape) : null;
      // Its parts are known but there is no ground for it: more land.
      if (shape && !layout) roomless = true;
      // The machines in it are worth saving up for.
      if (layout) for (const p of layout.parts) if (p.type === "machine" && cat.machines[p.id]!.store === 0) usefulMachine[p.id] = true;
    }
    if (!layout) return "idle";
    const L = layout;
    // Foundation for all of it kept in hand.
    const floor = foundationEra(w);
    if (floor >= 0) {
      const item = cat.foundation[floor]!;
      const tiles = L.parts.reduce((n, p) => n + (p.type === "machine" && cat.machines[p.id]!.ground >= 0 ? cat.machines[p.id]!.size ** 2 : 0), 0);
      if ((reserve.get(item) ?? 0) < tiles) reserve.set(item, tiles);
    }
    // Structures that aren't its parts off its ground (1 × 1 ones; bigger ones stay).
    for (let y = L.y; y < L.y + L.h; y++) {
      for (let x = L.x; x < L.x + L.w; x++) {
        const st = w.structure(x, y);
        if (!st || st.size !== 1 || st.thing.locked) continue;
        if (L.parts.some((p) => st.x === L.x + p.dx && st.y === L.y + p.dy && partDone(w, p, { x: st.x, y: st.y }))) continue;
        const to = freeOutside(w, L, { x, y });
        if (!to) return "idle";
        chained.delete(st.thing as Machine | Spawner);
        spend(opts.pace.build);
        if (drag(w, { x: st.x, y: st.y }, to).kind === "none") report.counts.failed++;
        return "acted";
      }
    }
    /** An item on a part's ground carried out of the layout, before the part goes there; whether it did. */
    const clearFor = (part: LayoutPart, at: At): boolean => {
      const size = part.type === "machine" ? cat.machines[part.id]!.size : 1;
      for (let i = 0; i < size * size; i++) {
        const x = at.x + (i % size), y = at.y + Math.floor(i / size);
        if (w.itemAt(x, y) < 0) continue;
        const to = freeOutside(w, L, { x, y });
        if (!to) return false;
        spend(opts.pace.merge);
        drag(w, { x, y }, to);
        return true;
      }
      return false;
    };
    for (const part of L.parts) {
      const at = { x: L.x + part.dx, y: L.y + part.dy };
      if (partDone(w, part, at)) {
        const there = w.structure(at.x, at.y)!.thing as Machine | Spawner;
        chained.add(there);
        continue;
      }
      if (part.type === "spawner") {
        const s = w.spawners.find((o) => o.kind === part.id && !(o.x >= L.x && o.x < L.x + L.w && o.y >= L.y && o.y < L.y + L.h && partDone(w, part, o)));
        if (!s) continue;
        if (clearFor(part, at)) return "acted";
        spend(opts.pace.build);
        if (drag(w, { x: s.x, y: s.y }, at).kind === "none") report.counts.failed++;
        return "acted";
      }
      const mk = cat.machines[part.id]!;
      // An existing one outside the layout moves in (onto foundation laid first); else a new one is built.
      // One it can't have yet waits; the rest of the layout goes on.
      const old = mk.store === 0 ? w.machines.find((m) => m.kind === part.id && !inLayout(L, m)) : undefined;
      if (!obtainable(w, part.id) && !old) continue;
      if (!groundable(w, part.id, at.x, at.y)) continue;
      if (clearFor(part, at)) return "acted";
      if (old && !obtainable(w, part.id)) {
        for (let i = 0; i < mk.size * mk.size && mk.ground >= 0; i++) {
          const t = { x: at.x + (i % mk.size), y: at.y + Math.floor(i / mk.size) };
          if (w.groundAt(t.x, t.y) >= mk.ground) continue;
          spend(opts.pace.tap);
          if (layFoundation(w, t).kind === "ground") report.counts.floors++;
        }
        spend(opts.pace.build);
        if (drag(w, { x: old.x, y: old.y }, at).kind === "none") report.counts.failed++;
        return "acted";
      }
      place(part.id, at);
      return "acted";
    }
    return "idle";
  };
  /** Chains of parts that a machine the bot wants to make still lacks (see shortOf), and the part's level. */
  const lacking = new Set<number>();
  const lackingLevel = new Map<number, number>();
  /** Whether an item is held back from recipes for a part its chain lacks, of a higher level. */
  const forPart = (id: number) => cat.chain[id]! >= 0 && cat.level[id]! < (lackingLevel.get(cat.chain[id]!) ?? -1);
  /** When the bot waited for a refill, in the last five minutes. */
  const waited: number[] = [];
  const maxTicks = opts.maxSeconds * 20;
  let roomless = false;
  let loops = 0;
  while (report.eraGoals[until] === null && ticks < maxTicks) {
    if (w.era !== planned) plan();
    if (use !== "off" && loops++ % 50 === 0) {
      // Chains of the parts a wanted machine made by merging still lacks.
      lacking.clear();
      lackingLevel.clear();
      cat.machines.forEach((k, kind) => {
        if (!k.made || !(usefulMachine[kind] || (k.store > 0 && cat.machines.some((o, i) => usefulMachine[i] && o.energy > 0))) || w.machines.some((m) => m.kind === kind)) return;
        const need = new Map<number, number>();
        for (const i of madeItems(cat, kind)) need.set(i, (need.get(i) ?? 0) + 1);
        for (const [i, n] of need) {
          if (loose(w, i) >= n) continue;
          const c = cat.chain[i]!;
          lacking.add(c);
          lackingLevel.set(c, Math.max(lackingLevel.get(c) ?? 0, cat.level[i]!));
        }
      });
      wish();
      plansWanted();
      // A machine the bot could build has no room anywhere: more land.
      roomless = cat.machines.some((k, kind) => usefulMachine[kind] && k.goalRuns === 0 && machineUnlocked(w, kind) && !w.machines.some((m) => m.kind === kind) && obtainable(w, kind) && !spot(w, kind, undefined, undefined, undefined, true));
    }
    // The era's goal machine, once its plan is in hand: laid out with a source touching it for every input.
    const step = layoutStep();
    if (step === "acted") continue;
    // Every so often a machine worth having is built before more merging, as a player would.
    if (use !== "off" && loops % 10 === 0) {
      // Camps to boost spawners only once the bot waits for refills: a boost speeds up nothing else.
      const b = nextMachine(w, usefulMachine, shared, forChain) ?? (waited.length >= WAITS_FOR_BOOST ? boostCamp(w, usefulSpawner) : null);
      if (b && place(b.kind, b.at) >= 0) continue;
      // A camp powering a machine gets a food spawner beside it, so it feeds itself.
      const food = foodFor(w, usefulMachine, chained);
      if (food) {
        spend(opts.pace.build);
        if (drag(w, food.from, food.to).kind === "none") report.counts.failed++;
        else chained.add(w.spawners[w.spawnerAt(food.to.x, food.to.y)]!);
        continue;
      }
    }
    const board = scan(w, useful, reserve, onPath);
    // How much the board holds of an item's chain, up to the highest level the goal itself
    // wants if it wants this item (unless a machine it wants lacks a part of this chain), else
    // the highest useful one: short while that is less than two of the top level's worth.
    const chainShort = (item: number): boolean => {
      if (useful[item] !== 1) return false;
      const first = item - cat.level[item]!;
      const to = onPath[item] === 1 && !lacking.has(cat.chain[item]!) ? onPath : useful;
      let top = cat.level[item]!;
      while (top + 1 < LEVELS && to[first + top + 1] === 1) top++;
      let held = 0;
      for (let l = 0; l <= top; l++) held += (board.byItem.get(first + l)?.length ?? 0) * 2 ** l;
      return held < 2 * 2 ** top;
    };
    // Short: its chain is short, and when it goes into recipes on the goal's way, what one of
    // them makes is short too (no tin tapped while the bronze waits for wood).
    const shortOf = (item: number, depth = 0): boolean => {
      if (!chainShort(item)) return false;
      const c = cat.chain[item]!;
      if (onPath[item] !== 1 || lacking.has(c) || depth >= 3) return true;
      const outs = cat.recipes.filter((r) => onPath[r.out.item] === 1 && cat.chain[r.out.item] !== c && (cat.chain[r.a] === c || cat.chain[r.b] === c));
      return outs.length === 0 || outs.some((r) => shortOf(r.out.item, depth + 1));
    };
    const feeding = use === "off" ? null : feed(w, board, usefulMachine, (id, out) => !spendable(id, out));
    // A camp powering a machine and running low is fed before anything else.
    const low = use !== "off" && w.machines.some((m) => {
      const k = cat.machines[m.kind]!;
      if (k.store === 0 || m.energy >= w.storeCap(m) / 2) return false;
      return w.machines.some((o) => usefulMachine[o.kind] && besides(m.x, m.y, k.size, o.x, o.y, cat.machines[o.kind]!.size));
    });
    const action =
      structureMerge(w, board, wantedBuilds()) ??
      (low ? feed(w, board, usefulMachine, (id, out) => !spendable(id, out), true) : null) ??
      recipe(w, board, useful, pathSpawner, perKind, (id, out) => !spendable(id, out) || forPart(id), machinePlans, (out) => onPath[out] === 1 && !chainShort(out)) ??
      (use === "first" ? feeding : null) ??
      pair(w, board, useful, reserve, onPath) ??
      (use === "spare" ? feeding : null);
    if (action) {
      spend(opts.pace.merge);
      const e = drag(w, action.from, action.to);
      if (e.kind === "merge") {
        seen(e.item);
        if (e.recipe) report.counts.recipes++;
        else report.counts.merges++;
        work(opts.pace.merge, false);
      } else if (e.kind === "assembled") {
        assembled(e);
        report.counts.merges++;
        work(opts.pace.merge, false);
      } else if (e.kind === "fed") {
        report.counts.feeds++;
        if (cat.machines[w.machines[e.machine]!.kind]!.store > 0) report.energy.fed += cat.fuel[e.item]!;
      }
      else {
        report.counts.failed++;
      }
      continue;
    }
    // A machine with its output done and no free tile beside it: an item next to it is carried away.
    const clear = unblock(w);
    if (clear) {
      spend(opts.pace.merge);
      if (drag(w, clear.from, clear.to).kind === "none") report.counts.failed++;
      continue;
    }
    // A blueprint in hand goes onto the spawner it improves.
    const upgrade = nextUpgrade(w, board, usefulSpawner, chained);
    if (upgrade) {
      spend(opts.pace.merge);
      const e = drag(w, upgrade.from, upgrade.to);
      if (e.kind === "assembled") {
        assembled(e);
        plansWanted();
      } else report.counts.failed++;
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
      const move = relocate(w, shared, chained);
      if (move) {
        spend(opts.pace.build);
        if (drag(w, move.from, move.to).kind === "none") report.counts.failed++;
        continue;
      }
      // A chain for a useful machine, when one fits and the bot can pay for its parts.
      const chain = nextChain();
      if (chain) {
        if (chain.store) place(chain.store.kind, chain.store.at);
        if (chain.spawner.x !== chain.to.x || chain.spawner.y !== chain.to.y) {
          spend(opts.pace.build);
          if (drag(w, { x: chain.spawner.x, y: chain.spawner.y }, chain.to).kind === "none") report.counts.failed++;
        }
        const made = place(chain.kind, chain.at);
        const bench = place(w.cat.machines.findIndex((k) => k.workbench), chain.bench, chain.merge);
        if (made >= 0 && bench >= 0) {
          chained.add(w.machines[made]!);
          chained.add(w.machines[bench]!);
          chained.add(chain.spawner);
          report.counts.chains++;
        }
        continue;
      }
      // Workbenches clutter the land like producers, so the bot builds none on its own (only in chains).
      const b: { kind: number; at: At; merge?: number } | null = nextMachine(w, usefulMachine, shared, forChain);
      if (b) {
        place(b.kind, b.at, b.merge);
        continue;
      }
    }
    const crowded = board.free < Math.max(3, board.owned / 4) || roomless;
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
    // For a machine that could stand in a chain it pays back, so it may sell what
    // the goal wants too, but never the goal's own chain or what it keeps.
    if (saving) {
      const invest = saving.machine && w.spawners.some((sp) => chainMerge(w, saving.kind, sp.kind) >= 0);
      const goalChain = cat.chain[cat.goal[w.era]!];
      let best: At | null = null;
      for (const [id, tiles] of board.byItem) {
        if (cat.era[id] !== saving.era || cat.price[id]! <= 0 || cat.fuel[id]! > 0 || cat.plan[id]! >= 0) continue;
        if (spare[id]! <= 0 && !(invest && cat.chain[id] !== goalChain && !reserve.has(id) && planMore[id]! <= 0)) continue;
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
    // A camp powering a machine is low and there is no fuel to give it: a spawner dropping fuel is tapped first.
    const hungry = low && ![...board.byItem.keys()].some((id) => cat.fuel[id]! > 0);
    // A spawner is worth a tap while a useful item it drops is short on the board: its chain,
    // up to the highest useful level, holds less than two of that level's worth. What is
    // plentiful isn't tapped for, as a player wouldn't.
    const short = usefulSpawner.map((u, kind) => u && cat.spawners[kind]!.items.some(shortOf));
    const tappable = short.some((x, kind) => x && w.spawners.some((sp) => sp.kind === kind && sp.stock > 0)) ? short : usefulSpawner;
    const s = nextSpawner(w, hungry ? cat.spawners.map((sp) => sp.items.some((i) => cat.fuel[i]! > 0)) : tappable, lastTap);
    // A spawner boxed in that has waited longer than the one to tap gets room first.
    const room = board.free > 0 ? makeRoom(w, usefulSpawner, lastTap, s < 0 ? Infinity : (lastTap[s] ?? -1), chained) : null;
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
    waited.push(now());
    while (waited.length > 0 && waited[0]! < now() - 300) waited.shift();
  }
  closeEra();
  // What went in and isn't used by runs or left over went into boosts (food over a camp's room is lost there too).
  report.energy.left = w.machines.reduce((n, m) => n + (cat.machines[m.kind]!.store > 0 ? m.energy : 0), 0);
  report.energy.boosts = report.energy.pulled + report.energy.fed - report.energy.runs - report.energy.left;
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

function scan(w: World, useful: Uint8Array, reserve: ReadonlyMap<number, number>, onPath?: Uint8Array): Board {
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
      // Useless, or a spare copy of a dead end (an item only used as a recipe input), or of
      // an item only a machine's parts or fuel want (a few at a time, see pair).
      const spare = !!list && list.length > Math.max(SPARES, reserve.get(id) ?? 0);
      if (!useful[id] || (spare && (!mergesOn(w, useful, id) || (onPath && onPath[id] !== 1 && list.length > 2 * SPARES)))) junk.push(at);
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

/** Times the bot looks for a chain's spot in vain before it places the machine on its own. */
const CHAIN_TRIES = 20;

/** Copies the bot keeps of an item that is only a recipe input. */
const SPARES = 2;

/** Whether merging two of an item leads somewhere useful (never for a plan, which belongs to no chain). */
function mergesOn(w: World, useful: Uint8Array, id: number): boolean {
  return w.cat.level[id]! >= 0 && w.cat.level[id]! < LEVELS - 1 && useful[id + 1] === 1;
}

/**
 * A spawner kind whose plan the bot holds and whose price it can pay, or a
 * start spawner that found no room when its era opened (it waits in the
 * build menu, free); or -1.
 */
function nextRaise(w: World): number {
  for (let kind = 0; kind < w.cat.spawners.length; kind++) {
    const k = w.cat.spawners[kind]!;
    if (k.plan >= 0 && itemsHeld(w, k.plan) > 0 && canPay(w, spawnerCost(w, kind))) return kind;
    // An outgrown start spawner stays off, as a player would leave it.
    if (k.start && spawnerUnlocked(w, kind) && !spawnerPlaced(w, kind) && !outgrown(w, kind) && canPay(w, spawnerCost(w, kind))) return kind;
  }
  return -1;
}

/** Two items on the board that make a structure: the era's goal first, else one of `wanted`. */
function structureMerge(w: World, board: Board, wanted: readonly { a: number; b: number }[]): { from: At; to: At } | null {
  const pairs = [...(w.cat.goalBuild[w.era] ? [goalItems(w.cat, w.era)] : []), ...wanted.map((b) => [b.a, b.b])];
  for (const [a, b] of pairs) {
    if (a === undefined || b === undefined) continue;
    const ta = board.byItem.get(a);
    const tb = board.byItem.get(b);
    if (!ta || !tb) continue;
    if (a !== b) return { from: ta[0]!, to: tb[0]! };
    if (ta.length >= 2) return { from: ta[1]!, to: ta[0]! };
  }
  return null;
}

/**
 * A blueprint on the board dropped onto a level 0 spawner it improves, when
 * the improved one drops something useful and every useful chain the old
 * one drops is still dropped by another spawner or the new one.
 */
function nextUpgrade(w: World, board: Board, usefulSpawner: boolean[], chained: ReadonlySet<Machine | Spawner>): { from: At; to: At } | null {
  const cat = w.cat;
  for (const u of cat.upgrades) {
    if (u.on.type !== "spawner" || u.out.type !== "spawner" || u.era > w.era || !usefulSpawner[u.out.kind]) continue;
    const tiles = board.byItem.get(u.item);
    if (!tiles) continue;
    const chainsOf = (kind: number) => new Set(cat.spawners[kind]!.items.map((i) => cat.chain[i]!));
    const gets = chainsOf(u.out.kind);
    for (const s of w.spawners) {
      if (s.kind !== u.on.kind || s.level > 0 || chained.has(s)) continue;
      const lost = [...chainsOf(s.kind)].filter((c) => !gets.has(c) && usefulSpawner.some((ok, k) => ok && chainsOf(k).has(c)));
      const covered = lost.every((c) => w.spawners.some((o) => o !== s && chainsOf(o.kind).has(c)));
      if (covered) return { from: tiles[0]!, to: { x: s.x, y: s.y } };
    }
  }
  return null;
}

/** The best recipe on the board: spawner plans first (up to `perKind` spawners each, plans held counted), then the highest useful result. */
function recipe(w: World, board: Board, useful: Uint8Array, usefulSpawner: boolean[], perKind: number, kept: (id: number, out: number) => boolean, machinePlans: ReadonlySet<number>, plenty: (item: number) => boolean = () => false): { from: At; to: At } | null {
  let best: { from: At; to: At; score: number } | null = null;
  for (const r of w.cat.recipes) {
    const a = board.byItem.get(r.a);
    const b = board.byItem.get(r.b);
    // Two equal (top) items take two tiles of it.
    if (!a || !b || (r.a === r.b && a.length < 2)) continue;
    // What a machine of the bot's makes is left to it: the inputs are fed to it instead.
    if (w.machines.some((m) => m.output === r.out.item)) continue;
    // What is kept for something that matters more isn't spent on this.
    if (kept(r.a, r.out.item) || kept(r.b, r.out.item)) continue;
    let score: number;
    const kind = w.cat.plan[r.out.item]! >= 0 ? w.cat.plan[r.out.item]! : blueprintSpawner(w.cat, r.out.item);
    const machine = w.cat.machinePlan[r.out.item]!;
    if (machine >= 0) {
      // A machine plan: one, while the bot has neither it nor the machine (the era's goal counts as wanted).
      const wanted = machinePlans.has(r.out.item) || w.cat.goal[w.era] === r.out.item;
      if (!wanted || itemsHeld(w, r.out.item) > 0 || w.machines.some((m) => m.kind === machine)) continue;
      score = 100;
    } else if (kind >= 0) {
      if (!usefulSpawner[kind] || w.spawners.filter((s) => s.kind === kind).length + itemsHeld(w, r.out.item) >= perKind) continue;
      score = 100;
    } else {
      // Not more of what lies ready in plenty: it would only be sold.
      if (!useful[r.out.item] || plenty(r.out.item)) continue;
      // Nearer the goal first: a newer era's item (cut stone before the malachite it competes with for cobbles), then a higher level.
      score = w.cat.era[r.out.item]! * 10 + w.cat.level[r.out.item]!;
    }
    if (!best || score > best.score) best = { from: a[r.a === r.b ? 1 : 0]!, to: b[0]!, score };
  }
  return best;
}

/** The lowest pair of the same useful item whose next level is useful too. */
function pair(w: World, board: Board, useful: Uint8Array, reserve: ReadonlyMap<number, number>, onPath: Uint8Array): { from: At; to: At } | null {
  let best: { from: At; to: At; level: number } | null = null;
  for (const [id, tiles] of board.byItem) {
    if (tiles.length < 2 + (reserve.get(id) ?? 0) || !useful[id] || !mergesOn(w, useful, id)) continue;
    // A level only a machine's parts or fuel want (a log for a camp): two lying ready is enough.
    if (onPath[id + 1] !== 1 && (board.byItem.get(id + 1)?.length ?? 0) >= 2) continue;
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
function makeRoom(w: World, usefulSpawner: boolean[], lastTap: number[], before: number, chained: ReadonlySet<Machine | Spawner>): { from: At; to: At } | null {
  // A useful spawner crowded by structures moves to open ground first (not one in a chain).
  for (const s of w.spawners) {
    if (!usefulSpawner[s.kind] || s.locked || chained.has(s)) continue;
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
      const to = openGround(w, s) ?? roomyTile(w, s);
      if (to && !s.locked && !chained.has(s)) return { from: { x: s.x, y: s.y }, to };
      continue;
    }
    // The nearest free tile touching no spawner; failing that, one that leaves every other
    // spawner it touches a free tile (else two boxed spawners hand an item back and forth).
    let to: At | null = null;
    const touching = (o: Spawner, x: number, y: number) => Math.max(Math.abs(x - o.x), Math.abs(y - o.y)) < 2;
    const roomLeft = (o: Spawner, x: number, y: number) => {
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && (o.x + dx !== x || o.y + dy !== y) && w.free(o.x + dx, o.y + dy)) return true;
      return false;
    };
    for (const strict of [true, false]) {
      let best = Infinity;
      for (let y = 0; y < MAP; y++) {
        for (let x = 0; x < MAP; x++) {
          if (!w.free(x, y)) continue;
          if (w.spawners.some((o) => touching(o, x, y) && (strict || o === s || !roomLeft(o, x, y)))) continue;
          const d = (x - s.x) ** 2 + (y - s.y) ** 2;
          if (d < best) [to, best] = [{ x, y }, d];
        }
      }
      if (to) break;
    }
    if (to) return { from, to };
    // Nowhere to carry the item: the spawner moves to roomier ground itself.
    const away = s.locked || chained.has(s) ? null : roomyTile(w, s);
    if (away) return { from: { x: s.x, y: s.y }, to: away };
  }
  return null;
}

/** For a machine blocked for want of room: an item beside it, and the nearest free tile touching no structure to carry it to; or null. */
function unblock(w: World): { from: At; to: At } | null {
  for (let i = 0; i < w.machines.length; i++) {
    if (machineStatus(w, i) !== "blocked") continue;
    const m = w.machines[i]!;
    const size = w.cat.machines[m.kind]!.size;
    const from = around(m.x, m.y, size).find((t) => w.itemAt(t.x, t.y) >= 0);
    if (!from) {
      // Walled in by structures: the machine itself moves to a spot with room.
      const to = m.locked ? null : spot(w, m.kind, undefined, undefined, m);
      if (to && (to.x !== m.x || to.y !== m.y)) return { from: { x: m.x, y: m.y }, to };
      continue;
    }
    let to: At | null = null;
    let best = Infinity;
    for (let y = 1; y < MAP - 1; y++) {
      for (let x = 1; x < MAP - 1; x++) {
        if (!w.free(x, y)) continue;
        let lonely = true;
        for (let dy = -1; dy <= 1 && lonely; dy++) for (let dx = -1; dx <= 1 && lonely; dx++) if (w.structure(x + dx, y + dy)) lonely = false;
        if (!lonely) continue;
        const d = (x - m.x) ** 2 + (y - m.y) ** 2;
        if (d < best) [to, best] = [{ x, y }, d];
      }
    }
    if (to) return { from, to };
  }
  return null;
}

/** The free tile nearest `near` with at least three free tiles around it, for a spawner to drop on; or null. */
function roomyTile(w: World, near: At): At | null {
  let best: At | null = null;
  let d = Infinity;
  for (let y = 1; y < MAP - 1; y++) {
    for (let x = 1; x < MAP - 1; x++) {
      if (!w.free(x, y)) continue;
      let room = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && w.free(x + dx, y + dy)) room++;
      if (room < 3) continue;
      const e = (x - near.x) ** 2 + (y - near.y) ** 2;
      if (e < d) [best, d] = [{ x, y }, e];
    }
  }
  return best;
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
function feed(w: World, board: Board, usefulMachine: boolean[], kept: (id: number, out: number) => boolean, fuelOnly = false): { from: At; to: At } | null {
  for (const m of fuelOnly ? [] : w.machines) {
    if (!usefulMachine[m.kind]) continue;
    for (let i = 0; i < m.inputs.length; i++) {
      if (m.buffer[i]! >= m.counts[i]! * m.runs) continue;
      const tiles = board.byItem.get(m.inputs[i]!);
      if (tiles && !kept(m.inputs[i]!, m.output)) return { from: tiles[0]!, to: { x: m.x, y: m.y } };
    }
  }
  // An energy store running low (the lowest first) gets the fuel worth the most energy that still fits, so a feed counts.
  // Once machines are worth having, only camps powering one are fed; before, every camp (they boost spawners).
  const powers = (m: Machine) => w.machines.some((o) => usefulMachine[o.kind] && besides(m.x, m.y, w.cat.machines[m.kind]!.size, o.x, o.y, w.cat.machines[o.kind]!.size));
  const anyUseful = usefulMachine.some((u) => u);
  const stores = w.machines
    .filter((m) => w.cat.machines[m.kind]!.store > 0 && (!anyUseful || powers(m)))
    .sort((a, b) => a.energy / w.storeCap(a) - b.energy / w.storeCap(b));
  for (const m of stores) {
    if (w.cat.machines[m.kind]!.store === 0 || m.energy >= w.storeCap(m) * 0.75) continue;
    const room = w.storeCap(m) - m.energy;
    let best: At | null = null;
    // The richest that fits, else the smallest that doesn't (what is over is lost).
    const score = (id: number) => (w.cat.fuel[id]! <= room ? w.cat.fuel[id]! : -w.cat.fuel[id]!);
    for (const [id, tiles] of board.byItem) {
      if (w.cat.fuel[id]! <= 0 || kept(id, -1)) continue;
      if (!best || score(id) > score(w.itemAt(best.x, best.y))) best = tiles[0]!;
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
/**
 * How a machine made by merging is made: from two items (`on` -1), or an
 * item dropped on a machine of kind `on` (its predecessor); null for one
 * that is bought.
 */
export function machineRecipe(cat: Catalog, kind: number): { items: number[]; on: number } | null {
  const b = cat.builds.find((x) => x.out.type === "machine" && x.out.kind === kind);
  if (b) return { items: [b.a, b.b], on: -1 };
  const u = cat.upgrades.find((x) => x.out.type === "machine" && x.out.kind === kind && x.on.type === "machine");
  return u ? { items: [u.item], on: u.on.kind } : null;
}

/** The items a machine made by merging takes in all, its predecessor's too (made afresh); none for one that is bought. */
export function madeItems(cat: Catalog, kind: number): number[] {
  const r = machineRecipe(cat, kind);
  return r ? [...r.items, ...(r.on >= 0 ? madeItems(cat, r.on) : [])] : [];
}

/** How many of an item lie loose on the map (where they can be merged). */
function loose(w: World, item: number): number {
  let n = 0;
  for (let i = 0; i < w.cells.length; i++) if (w.cells[i] === item + 1) n++;
  return n;
}

/** Whether the bot can have a machine now: pay for it when it is bought; every item it is made of lies loose when it is made by merging. */
function obtainable(w: World, kind: number): boolean {
  if (!w.cat.machines[kind]!.made) return canPay(w, machineCost(w, kind));
  const need = new Map<number, number>();
  for (const i of madeItems(w.cat, kind)) need.set(i, (need.get(i) ?? 0) + 1);
  for (const [i, n] of need) if (loose(w, i) < n) return false;
  return true;
}

function nextMachine(w: World, usefulMachine: boolean[], shared: Uint8Array, forChain: (kind: number) => boolean): { kind: number; at: At } | null {
  let needsStore = false;
  for (let kind = 0; kind < w.cat.machines.length; kind++) {
    if (!usefulMachine[kind] || !machineUnlocked(w, kind) || w.machines.some((m) => m.kind === kind) || forChain(kind)) continue;
    // A goal machine goes up in its layout (see planLayout).
    if (w.cat.machines[kind]!.goalRuns > 0 || !obtainable(w, kind)) continue;
    const at = spot(w, kind, undefined, shared);
    if (at) return { kind, at };
    // No spot only for want of an energy store beside it: a new store beside where it would go.
    const bare = w.cat.machines[kind]!.energy > 0 ? spot(w, kind, undefined, shared, undefined, true) : null;
    if (bare) {
      const store = newestStore(w);
      const size = w.cat.machines[kind]!.size;
      const t = store >= 0 && obtainable(w, store) ? around(bare.x, bare.y, size).find((a) => canBuild(w, store, a)) : undefined;
      if (t) return { kind: store, at: t };
      needsStore = true;
    }
  }
  // At most one energy store for every machine that needs energy, and a first one.
  const stores = w.machines.filter((m) => w.cat.machines[m.kind]!.store > 0).length;
  const users = w.machines.filter((m) => w.cat.machines[m.kind]!.energy > 0).length;
  return needsStore && stores <= users + 1 ? nextStore(w) : null;
}

/** A machine beside a spawner whose drops it eats though the goal needs them too, and a spot to move it to; or null. */
function relocate(w: World, shared: Uint8Array, chained: ReadonlySet<Machine | Spawner>): { from: At; to: At } | null {
  for (const m of w.machines) {
    const k = w.cat.machines[m.kind]!;
    if (m.locked || k.inputs.length === 0 || chained.has(m)) continue;
    const bad = w.spawners.some((s) => touches(m.x, m.y, k.size, s) && w.cat.spawners[s.kind]!.items.some((d) => k.inputs.includes(d) && shared[d] === 1));
    if (!bad) continue;
    const to = spot(w, m.kind, undefined, shared, m);
    if (to && (to.x !== m.x || to.y !== m.y)) return { from: { x: m.x, y: m.y }, to };
  }
  return null;
}

/** Whether a spawner drops food (fuel for camps). */
function dropsFood(w: World, s: Spawner): boolean {
  return w.cat.spawners[s.kind]!.items.some((i) => w.cat.fuel[i]! > 0);
}

/**
 * For a camp powering a useful machine with no food spawner touching it:
 * a food spawner not yet beside a camp (the richest food first) and a free
 * tile touching the camp to move it to; or null.
 */
function foodFor(w: World, usefulMachine: boolean[], chained: ReadonlySet<Machine | Spawner>): { from: At; to: At } | null {
  const cat = w.cat;
  const camps = w.machines.filter((m) => cat.machines[m.kind]!.store > 0);
  const near = (a: At, b: At) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
  const richest = (s: Spawner) => Math.max(...cat.spawners[s.kind]!.items.map((i) => cat.fuel[i]!));
  const free = w.spawners.filter((s) => dropsFood(w, s) && !s.locked && !chained.has(s) && !camps.some((c) => near(c, s))).sort((a, b) => richest(b) - richest(a));
  if (free.length === 0) return null;
  for (const c of camps) {
    const k = cat.machines[c.kind]!;
    if (k.size !== 1 || w.spawners.some((s) => dropsFood(w, s) && near(c, s))) continue;
    if (!w.machines.some((o) => usefulMachine[o.kind] && besides(c.x, c.y, 1, o.x, o.y, cat.machines[o.kind]!.size))) continue;
    const to = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: c.x + dx!, y: c.y + dy! })).find((t) => w.free(t.x, t.y));
    if (to) return { from: { x: free[0]!.x, y: free[0]!.y }, to };
  }
  return null;
}

/** Camps the bot puts up to make spawners refill faster (see boostCamp). */
const BOOST_CAMPS = 2;

/**
 * A camp that boosts spawners, on the free tile touching the most useful
 * spawners no camp touches yet (two at least), while the bot has fewer
 * than BOOST_CAMPS such camps and can pay; or null.
 */
function boostCamp(w: World, usefulSpawner: boolean[]): { kind: number; at: At } | null {
  const kind = newestStore(w);
  if (kind < 0 || w.cat.machines[kind]!.boost <= 0 || w.cat.machines[kind]!.size !== 1 || !obtainable(w, kind)) return null;
  const camps = w.machines.filter((m) => w.cat.machines[m.kind]!.boost > 0);
  const boosted = (s: Spawner) => camps.some((m) => Math.abs(m.x - s.x) + Math.abs(m.y - s.y) === 1);
  const open = w.spawners.filter((s) => usefulSpawner[s.kind] && !boosted(s));
  const boosting = camps.filter((m) => w.spawners.filter((s) => Math.abs(m.x - s.x) + Math.abs(m.y - s.y) === 1).length >= 2).length;
  if (boosting >= BOOST_CAMPS) return null;
  let best: { at: At; n: number } | null = null;
  for (const s of open) {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const at = { x: s.x + dx, y: s.y + dy };
      if (!canBuild(w, kind, at)) continue;
      const n = open.filter((o) => Math.abs(o.x - at.x) + Math.abs(o.y - at.y) === 1).length;
      if (n >= 2 && (!best || n > best.n)) best = { at, n };
    }
  }
  return best ? { kind, at: best.at } : null;
}

/** The newest energy store kind the bot has unlocked, or -1. */
function newestStore(w: World): number {
  let kind = -1;
  w.cat.machines.forEach((k, i) => {
    if (k.store > 0 && machineUnlocked(w, i)) kind = i;
  });
  return kind;
}

/** The newest energy store the bot may build and pay for, on open ground with room around it for machines; or null. */
function nextStore(w: World): { kind: number; at: At } | null {
  const kind = newestStore(w);
  if (kind < 0 || !obtainable(w, kind)) return null;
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
function wanted(w: World, usefulMachine: boolean[]): { kind: number; era: number; machine: boolean } | null {
  // A spawner whose plan it holds comes first.
  for (let kind = 0; kind < w.cat.spawners.length; kind++) {
    const k = w.cat.spawners[kind]!;
    if (k.plan >= 0 && itemsHeld(w, k.plan) > 0 && w.currencies[k.era]! < spawnerPrice(w, kind)) return { kind, era: k.era, machine: false };
  }
  for (let kind = 0; kind < w.cat.machines.length; kind++) {
    if (!usefulMachine[kind] || !machineUnlocked(w, kind) || w.machines.some((m) => m.kind === kind)) continue;
    const k = w.cat.machines[kind]!;
    if (w.currencies[k.era]! < machinePrice(w, kind)) return { kind, era: k.era, machine: true };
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
  if (!obtainable(w, kind)) return null;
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
 * its own; else beside any spawner dropping one of its inputs or machine
 * making one; else nearest the middle of the map.
 */
function spot(w: World, kind: number, feeders?: readonly At[], shared?: Uint8Array, self?: Machine, anyEnergy = false): At | null {
  const k = w.cat.machines[kind]!;
  const size = k.size;
  // Spawners whose drops it takes: beside one it feeds itself, unless the drop is needed elsewhere too.
  const drops = w.spawners.filter((s) => w.cat.spawners[s.kind]!.items.some((d) => k.inputs.includes(d)));
  const eats = (s: Spawner) => w.cat.spawners[s.kind]!.items.some((d) => k.inputs.includes(d) && shared?.[d] === 1);
  const near = feeders ?? drops.filter((s) => !eats(s));
  const avoid = feeders ? [] : drops.filter((s) => eats(s));
  // Machines whose output it takes: beside one, that output goes straight into it.
  const makers = feeders ? [] : w.machines.filter((m) => m !== self && m.output >= 0 && k.inputs.includes(m.output));
  let best: { at: At; d: number } | null = null;
  const c = MAP / 2 - size / 2;
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (!w.owned(x, y) || !machineUnlocked(w, kind) || !w.fits(x, y, size, self ? w.structure(self.x, self.y) : null)) continue;
      if (avoid.some((s) => touches(x, y, size, s))) continue;
      if (!groundable(w, kind, x, y)) continue;
      // A machine that needs energy stands beside an energy store.
      if (k.energy > 0 && !anyEnergy && !w.machines.some((m) => w.cat.machines[m.kind]!.store > 0 && besides(x, y, size, m.x, m.y, w.cat.machines[m.kind]!.size))) continue;
      let open = 0;
      for (let i = 0; i < size; i++) if (w.free(x + i, y + size) || w.free(x + size, y + i)) open++;
      if (open === 0) continue;
      const fed = near.some((s) => touches(x, y, size, s)) || makers.some((m) => besides(x, y, size, m.x, m.y, w.cat.machines[m.kind]!.size));
      if (feeders && !fed) continue;
      const d = (x - c) ** 2 + (y - c) ** 2 - (fed ? MAP * MAP * 4 : 0);
      if (!best || d < best.d) best = { at: { x, y }, d };
    }
  }
  return best ? best.at : null;
}

/** Whether a machine at (x, y) has the ground it needs, or the items in hand to lay what it lacks. */
function groundable(w: World, kind: number, x: number, y: number): boolean {
  const k = w.cat.machines[kind]!;
  if (k.ground < 0) return true;
  let missing = 0;
  for (let i = 0; i < k.size * k.size; i++) if (w.groundAt(x + (i % k.size), y + Math.floor(i / k.size)) < k.ground) missing++;
  if (missing === 0) return true;
  const floor = foundationEra(w);
  const cost = floor >= k.ground ? foundationCost(w, floor).items[0] : undefined;
  return !!cost && itemsHeld(w, cost.item) >= missing * cost.count;
}

/**
 * A chain to build: a machine beside a spawner that drops one of its
 * inputs, and a workbench beside both that merges another of the
 * spawner's drops into an input, with an energy store touching the
 * machine and the workbench (`store` null: one is there already).
 */
interface ChainPlan {
  kind: number;
  at: At;
  spawner: Spawner;
  /** Where the spawner stands in the chain (it moves there first if it isn't). */
  to: At;
  bench: At;
  merge: number;
  store: { kind: number; at: At } | null;
}

/**
 * For a machine kind and a spawner kind that could feed it in a chain (it
 * drops one input, and a lower drop a workbench merges into another
 * input): that lower drop; else -1.
 */
function chainMerge(w: World, kind: number, spawner: number): number {
  const cat = w.cat;
  const k = cat.machines[kind]!;
  if (k.inputs.length < 2 || k.workbench) return -1;
  const drops = cat.spawners[spawner]!.items;
  if (!k.inputs.some((i) => drops.includes(i))) return -1;
  return drops.find((d) => cat.level[d]! >= 0 && k.inputs.includes(d + 1) && cat.chain[d + 1] === cat.chain[d]) ?? -1;
}

/** The tiles straight next to a size × size footprint at (x, y). */
function around(x: number, y: number, size: number): At[] {
  const out: At[] = [];
  for (let i = 0; i < size; i++) out.push({ x: x + i, y: y - 1 }, { x: x + size, y: y + i }, { x: x + i, y: y + size }, { x: x - 1, y: y + i });
  return out;
}

/**
 * The chain nearest the centre for a machine kind, preferring one that
 * keeps the spawner where it is and an energy store already there; null
 * when its parts aren't unlocked or affordable, or nothing fits.
 */
function chainSpot(w: World, kind: number): ChainPlan | null {
  const cat = w.cat;
  const k = cat.machines[kind]!;
  const benchKind = cat.machines.findIndex((m) => m.workbench);
  if (benchKind < 0 || k.inputs.length < 2 || k.workbench || !machineUnlocked(w, kind) || !machineUnlocked(w, benchKind)) return null;
  if (!obtainable(w, kind) || !obtainable(w, benchKind)) return null;
  let storeKind = -1;
  cat.machines.forEach((m, i) => {
    if (m.store > 0 && machineUnlocked(w, i)) storeKind = i;
  });
  const storeOk = storeKind >= 0 && obtainable(w, storeKind);
  const ss = storeKind >= 0 ? cat.machines[storeKind]!.size : 0;
  const size = k.size;
  const c = MAP / 2 - size / 2;
  let best: (ChainPlan & { d: number }) | null = null;
  for (const sp of w.spawners) {
    if (sp.locked) continue;
    const merge = chainMerge(w, kind, sp.kind);
    if (merge < 0 || !canMergeOnBench(w, merge, merge)) continue;
    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        if (!w.owned(x, y) || !w.fits(x, y, size) || !groundable(w, kind, x, y)) continue;
        for (const p of around(x, y, size)) {
          const stays = p.x === sp.x && p.y === sp.y;
          if (!stays && !w.free(p.x, p.y)) continue;
          for (const t of around(p.x, p.y, 1)) {
            if (!touches(x, y, size, t) || !w.free(t.x, t.y) || !w.owned(t.x, t.y)) continue;
            // Energy for both from one store: one touching both, or room for a new one.
            const has = w.machines.some((m) => {
              const mk = cat.machines[m.kind]!;
              return mk.store > 0 && besides(x, y, size, m.x, m.y, mk.size) && besides(t.x, t.y, 1, m.x, m.y, mk.size);
            });
            let store: { kind: number; at: At } | null = null;
            if (!has) {
              if (!storeOk) continue;
              for (let qy = t.y - ss; qy <= t.y + 1 && !store; qy++) {
                for (let qx = t.x - ss; qx <= t.x + 1 && !store; qx++) {
                  if (!besides(x, y, size, qx, qy, ss) || !besides(t.x, t.y, 1, qx, qy, ss) || !w.fits(qx, qy, ss)) continue;
                  let clear = true;
                  for (let i = 0; i < ss * ss && clear; i++) {
                    const tx = qx + (i % ss), ty = qy + Math.floor(i / ss);
                    clear = w.owned(tx, ty) && !(tx === p.x && ty === p.y) && !(tx === t.x && ty === t.y);
                  }
                  if (clear) store = { kind: storeKind, at: { x: qx, y: qy } };
                }
              }
              if (!store) continue;
            }
            // A free tile left beside the machine for what it makes.
            const open = around(x, y, size).some((o) => w.free(o.x, o.y) && !(o.x === p.x && o.y === p.y) && !(o.x === t.x && o.y === t.y) && !(store && o.x >= store.at.x && o.x < store.at.x + ss && o.y >= store.at.y && o.y < store.at.y + ss));
            if (!open) continue;
            const d = (x - c) ** 2 + (y - c) ** 2 + (stays ? 0 : 50) + (store ? 50 : 0);
            if (!best || d < best.d) best = { kind, at: { x, y }, spawner: sp, to: p, bench: t, merge, store, d };
          }
        }
      }
    }
  }
  return best;
}

/** A plot next to owned land, nearest the centre (land grows outward evenly). */
/** A part of a goal machine's layout: a spawner or machine kind at an offset from the layout's corner. */
interface LayoutPart {
  type: "spawner" | "machine";
  id: number;
  dx: number;
  dy: number;
}

/** A goal machine's layout: its ground (x, y, w × h, owned and free of structures) and its parts. */
interface Layout {
  x: number;
  y: number;
  w: number;
  h: number;
  parts: LayoutPart[];
}

/**
 * Where the parts of a goal machine go, relative to the layout's corner:
 * the machine (G) at (2, 1); every input from a source touching it: a
 * spawner dropping it above (row 0), or a machine making it to the left or
 * right, with a spawner feeding that one above it; a camp below each side
 * touching both the side's machine and G, and a food spawner beside each
 * camp so it feeds itself.
 *
 *   f . s s s . f     f feeder spawner, s input spawner
 *   L L G G G R R     L, R machines making an input
 *   L L G G G R R
 *   e c G G G c e     c camps, e food spawners
 */
function layoutParts(w: World, goalKind: number): { parts: LayoutPart[]; w: number; h: number } | null {
  const cat = w.cat;
  const g = cat.machines[goalKind]!;
  if (g.size !== 3) return null;
  const parts: LayoutPart[] = [];
  const have = (kind: number) => w.spawners.some((s) => s.kind === kind);
  const dropper = (item: number) => cat.spawners.findIndex((sp, kind) => have(kind) && sp.items.includes(item));
  const tops = [3, 2, 4];
  const sides = [{ x: 0, feeder: 0 }, { x: 5, feeder: 6 }];
  const machines: LayoutPart[] = [];
  for (const input of g.inputs) {
    const sp = dropper(input);
    if (sp >= 0 && tops.length > 0) {
      parts.push({ type: "spawner", id: sp, dx: tops.shift()!, dy: 0 });
      continue;
    }
    const mk = cat.machines.findIndex((k, kind) => k.output === input && machineUnlocked(w, kind) && k.size <= 2);
    const side = sides.shift();
    if (mk < 0 || !side) return null;
    const k = cat.machines[mk]!;
    const x = side.x === 0 ? 2 - k.size : 5;
    machines.push({ type: "machine", id: mk, dx: x, dy: 1 });
    // Its inputs from one spawner above it (left side: the corner; right: the corner).
    if (k.inputs.length > 0) {
      const feeder = cat.spawners.findIndex((sp, kind) => have(kind) && k.inputs.every((i) => sp.items.includes(i)));
      if (feeder < 0) return null;
      parts.push({ type: "spawner", id: feeder, dx: side.x === 0 ? x : x + k.size - 1, dy: 0 });
    }
  }
  const store = newestStore(w);
  if (store < 0) return null;
  // The goal machine, the camps, then the machines feeding it.
  parts.push({ type: "machine", id: goalKind, dx: 2, dy: 1 });
  const left = machines.find((m) => m.dx < 2);
  const right = machines.find((m) => m.dx >= 5);
  const below = (m: LayoutPart | undefined) => (m ? 1 + cat.machines[m.id]!.size : 3);
  parts.push({ type: "machine", id: store, dx: 1, dy: Math.min(3, below(left)) });
  if (right) parts.push({ type: "machine", id: store, dx: 5, dy: Math.min(3, below(right)) });
  // A food spawner beside each camp (the richest food the bot has; the same kind twice if it has two).
  const foods = w.spawners.filter((s) => dropsFood(w, s)).sort((a, b) => Math.max(...cat.spawners[b.kind]!.items.map((i) => cat.fuel[i]!)) - Math.max(...cat.spawners[a.kind]!.items.map((i) => cat.fuel[i]!)));
  if (foods[0]) parts.push({ type: "spawner", id: foods[0].kind, dx: 0, dy: 3 });
  if (right && foods[1]) parts.push({ type: "spawner", id: foods[1].kind, dx: 6, dy: 3 });
  parts.push(...machines);
  return { parts, w: 7, h: 4 };
}

/** The layout nearest the middle of the map whose ground is owned and holds no structure; or null. */
function planLayout(w: World, shape: { parts: LayoutPart[]; w: number; h: number }): Layout | null {
  let best: { l: Layout; d: number } | null = null;
  for (let y = 0; y + shape.h <= MAP; y++) {
    for (let x = 0; x + shape.w <= MAP; x++) {
      const l = { x, y, w: shape.w, h: shape.h, parts: shape.parts };
      if (!layoutValid(w, l)) continue;
      const d = (x + 3 - MAP / 2) ** 2 + (y + 2 - MAP / 2) ** 2;
      if (!best || d < best.d) best = { l, d };
    }
  }
  return best ? best.l : null;
}

/** Whether a layout's ground is all owned and holds no structure but its own parts in place. */
function layoutValid(w: World, l: Layout): boolean {
  for (let y = l.y; y < l.y + l.h; y++) {
    for (let x = l.x; x < l.x + l.w; x++) {
      if (!w.owned(x, y)) return false;
      const s = w.structure(x, y);
      if (!s) continue;
      const ok = l.parts.some((p) => partDone(w, p, { x: l.x + p.dx, y: l.y + p.dy }) && s.x === l.x + p.dx && s.y === l.y + p.dy);
      if (!ok) return false;
    }
  }
  return true;
}

/** Whether a structure of a part's kind stands at a spot. */
function partDone(w: World, part: LayoutPart, at: At): boolean {
  const s = w.structure(at.x, at.y);
  if (!s || s.x !== at.x || s.y !== at.y) return false;
  return part.type === "spawner" ? s.type === "spawner" && s.thing.kind === part.id : s.type === "machine" && s.thing.kind === part.id;
}

function inLayout(l: Layout, t: At): boolean {
  return t.x >= l.x && t.x < l.x + l.w && t.y >= l.y && t.y < l.y + l.h;
}

/** The free tile nearest `near` outside a layout's ground (and not just beside it), or null. */
function freeOutside(w: World, l: Layout, near: At): At | null {
  let best: At | null = null;
  let d = Infinity;
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (!w.free(x, y) || (x >= l.x - 1 && x <= l.x + l.w && y >= l.y - 1 && y <= l.y + l.h)) continue;
      const e = (x - near.x) ** 2 + (y - near.y) ** 2;
      if (e < d) [best, d] = [{ x, y }, e];
    }
  }
  return best;
}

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
