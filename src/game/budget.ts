// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// What reaching an era's goal asks of the player, worked out from the
// content alone: no simulation, no randomness, the same answer every time.
// Two ways to play bound it:
//
// - by hand: the era's and earlier eras' spawners that aren't improved
//   ones, merged by hand; no machines.
// - fully built: every spawner and machine of the era and earlier, each
//   only where it pays for its own making. Earlier eras' fixed machines
//   and improved spawners are there already (made in their era); this
//   era's, and every machine made for one item (a Forge, a Workbench),
//   cost what they are made of, once. Structures bought with currency are
//   left out (their currency isn't counted).
//
// Spawner drops are expected values (an item dropped a third of the time
// takes three taps). A spawner dropping several chains is tapped as often
// as its most wanted chain takes; what it drops that isn't used is cleared
// away, one sell each. A machine's input is free of hand work when a
// spawner beside it drops it or another machine beside it makes it; else
// it is carried there, one feed. Minutes are the largest of the time the
// player's actions take (see PACE), the time the spawners take to refill
// what is taken, and the time the machines take to run.

import { TICKS_PER_SECOND, type Catalog, type StructureRef } from "./catalog.ts";

/** Seconds a player's action takes: a tap, a merge (also making a structure), a feed (an item carried into a machine), a sell (a drop not used, cleared away). */
export interface Pace {
  readonly tap: number;
  readonly merge: number;
  readonly feed: number;
  readonly sell: number;
}

/** A guess at how fast people play, until play stats say otherwise. */
export const PACE: Pace = { tap: 0.9, merge: 1.4, feed: 1.4, sell: 1.5 };

/** The two ways to play that bound an era (see the top of this file). */
export type Scenario = "hand" | "built";

/** The work an era's goal takes in one scenario. */
export interface Budget {
  /** Spawner taps, expected. */
  readonly taps: number;
  /** Merges by hand: level ups, recipes, structures. */
  readonly merges: number;
  /** Items carried into machines. */
  readonly feeds: number;
  /** Drops not used, cleared away. */
  readonly sells: number;
  /** Seconds the actions take (see PACE). */
  readonly actionSeconds: number;
  /** Seconds the busiest spawner takes to refill what is taken from it. */
  readonly refillSeconds: number;
  /** Seconds the busiest machine runs. */
  readonly machineSeconds: number;
  /** Estimated minutes: the largest of the three. */
  readonly minutes: number;
  /** The structures it makes or uses, by key (a machine made for one item with it: "forge=timber:2"). */
  readonly uses: readonly string[];
}

/**
 * Work: actions, and what spawners and machines are taken for (to bound
 * the time). `drops` is keyed by dropKey: taps per spawner kind and chain,
 * and items machines pull from it.
 */
interface Work {
  taps: number;
  merges: number;
  feeds: number;
  drops: Map<number, number>;
  runs: Map<number, number>;
}

/** Keys of Work.drops: a spawner kind's taps for a chain, or (chain -1) the items machines pull from it. */
const CHAINS = 4096;
const dropKey = (kind: number, chain: number): number => kind * CHAINS + (chain < 0 ? CHAINS - 1 : chain);

const NONE: Work = { taps: Infinity, merges: Infinity, feeds: Infinity, drops: new Map(), runs: new Map() };
const nothing = (): Work => ({ taps: 0, merges: 0, feeds: 0, drops: new Map(), runs: new Map() });

function add(...parts: Work[]): Work {
  const out = nothing();
  for (const p of parts) {
    out.taps += p.taps;
    out.merges += p.merges;
    out.feeds += p.feeds;
    for (const [k, n] of p.drops) out.drops.set(k, (out.drops.get(k) ?? 0) + n);
    for (const [k, n] of p.runs) out.runs.set(k, (out.runs.get(k) ?? 0) + n);
  }
  return out;
}

function scale(w: Work, f: number): Work {
  return {
    taps: w.taps * f,
    merges: w.merges * f,
    feeds: w.feeds * f,
    drops: new Map([...w.drops].map(([k, n]) => [k, n * f])),
    runs: new Map([...w.runs].map(([k, n]) => [k, n * f])),
  };
}

/** Work as the player does it: per spawner kind, taps as many as its most wanted chain takes, and the drops not used. */
interface Settled {
  readonly taps: number;
  readonly sells: number;
  /** Per spawner kind, items taken: tapped and pulled. */
  readonly taken: ReadonlyMap<number, number>;
  readonly seconds: number;
}

function settle(cat: Catalog, w: Work, pace: Pace): Settled {
  if (!Number.isFinite(w.merges)) return { taps: Infinity, sells: Infinity, taken: new Map(), seconds: Infinity };
  const byKind = new Map<number, { chains: Map<number, number>; pulled: number }>();
  for (const [key, n] of w.drops) {
    const kind = Math.floor(key / CHAINS);
    const chain = key % CHAINS;
    const k = byKind.get(kind) ?? { chains: new Map(), pulled: 0 };
    if (chain === CHAINS - 1) k.pulled += n;
    else k.chains.set(chain, n);
    byKind.set(kind, k);
  }
  let taps = 0;
  let sells = 0;
  const taken = new Map<number, number>();
  for (const [kind, k] of byKind) {
    const t = Math.max(0, ...k.chains.values());
    const sp = cat.spawners[kind]!;
    const total = sp.cumulative[sp.cumulative.length - 1]!;
    let used = 0;
    for (const [chain, n] of k.chains) {
      const rate = sp.items.reduce((s, it, i) => s + (cat.chain[it] === chain ? (sp.cumulative[i]! - (sp.cumulative[i - 1] ?? 0)) / total : 0), 0);
      used += n * rate;
    }
    taps += t;
    sells += Math.max(0, t - used);
    taken.set(kind, t + k.pulled);
  }
  return { taps, sells, taken, seconds: taps * pace.tap + w.merges * pace.merge + w.feeds * pace.feed + sells * pace.sell };
}

/** Something the fully built player may make: a spawner or machine kind, a machine made for one item with that item. */
interface Option {
  readonly ref: StructureRef;
  readonly item: number;
}

const optionKey = (cat: Catalog, o: Option): string => {
  const base = o.ref.type === "spawner" ? cat.spawners[o.ref.kind]!.key : cat.machines[o.ref.kind]!.key;
  return o.item >= 0 ? `${base}=${cat.key[o.item]}` : base;
};

/** Per spawner kind, per chain: what one tap gives in level 0 worth up to each level, and items. */
function dropRates(cat: Catalog, kind: number): Map<number, { level: number; rate: number }[]> {
  const sp = cat.spawners[kind]!;
  const total = sp.cumulative[sp.cumulative.length - 1]!;
  const out = new Map<number, { level: number; rate: number }[]>();
  sp.items.forEach((item, i) => {
    const c = cat.chain[item]!;
    if (c < 0) return;
    const rate = (sp.cumulative[i]! - (sp.cumulative[i - 1] ?? 0)) / total;
    out.set(c, [...(out.get(c) ?? []), { level: cat.level[item]!, rate }]);
  });
  return out;
}

/**
 * The work an era's goal takes in a scenario (see the top of this file).
 * Infinite when it can't be reached that way.
 */
export function eraBudget(cat: Catalog, era: number, scenario: Scenario, pace: Pace = PACE): Budget {
  const improved = new Set(cat.upgrades.filter((u) => u.on.type === "spawner" && u.out.type === "spawner").map((u) => u.out.kind));
  const rates = cat.spawners.map((_, k) => dropRates(cat, k));
  const builtBy = (ref: StructureRef) => cat.builds.find((b) => b.out.type === ref.type && b.out.kind === ref.kind);
  const upgradeTo = (ref: StructureRef) => cat.upgrades.find((u) => u.out.type === ref.type && u.out.kind === ref.kind);

  // What is there without making it: start spawners, and when fully built, earlier eras' fixed machines and improved spawners.
  const free: Option[] = [];
  cat.spawners.forEach((sp, k) => {
    if (sp.era > era) return;
    if (sp.start) free.push({ ref: { type: "spawner", kind: k }, item: -1 });
    else if (scenario === "built" && sp.era < era) free.push({ ref: { type: "spawner", kind: k }, item: -1 });
  });
  if (scenario === "built") {
    cat.machines.forEach((m, k) => {
      if (m.era < era && m.output >= 0 && m.inputs.length > 0) free.push({ ref: { type: "machine", kind: k }, item: -1 });
    });
  }
  // What may be made, each for what it is made of: basic spawners by hand; when fully built,
  // improved spawners, machines with an output, and machines made for one item (per item).
  const options: Option[] = [];
  cat.spawners.forEach((sp, k) => {
    if (sp.era > era || sp.start || (sp.era < era && scenario === "built")) return;
    if (scenario === "hand" && improved.has(k)) return;
    if (!builtBy({ type: "spawner", kind: k }) && !upgradeTo({ type: "spawner", kind: k })) return;
    options.push({ ref: { type: "spawner", kind: k }, item: -1 });
  });

  const goalMachine = cat.machines.findIndex((m) => m.goalRuns > 0 && cat.itemId(`goal:${m.key}`) === cat.goal[era]);
  const evaluate = (have: readonly Option[]): { work: Work; uses: Option[] } => {
    const spawners = new Set(have.filter((o) => o.ref.type === "spawner").map((o) => o.ref.kind));
    const fixed = new Map<number, number>(); // output item -> machine kind
    const perItem = new Map<number, number>(); // item -> machine kind made for it
    for (const o of have) {
      if (o.ref.type !== "machine") continue;
      const m = cat.machines[o.ref.kind]!;
      if (o.item >= 0) perItem.set(o.item, o.ref.kind);
      else if (m.output >= 0) fixed.set(m.output, o.ref.kind);
    }
    const memo = new Map<number, Work>();
    const item = (id: number): Work => {
      const known = memo.get(id);
      if (known) return known;
      memo.set(id, NONE); // a loop costs too much to take
      let best = NONE;
      // Each way on its own, as if its spawner were tapped for nothing else.
      const cost = (w: Work) => w.taps * pace.tap + w.merges * pace.merge + w.feeds * pace.feed;
      const take = (w: Work) => {
        if (cost(w) < cost(best)) best = w;
      };
      const c = cat.chain[id]!;
      const level = cat.level[id]!;
      // Tapped: the best spawner for the chain, its drops up to this level merged into it.
      if (c >= 0) {
        for (const k of spawners) {
          const drops = (rates[k]!.get(c) ?? []).filter((d) => d.level <= level);
          const worth = drops.reduce((s, d) => s + d.rate * 2 ** d.level, 0);
          if (worth <= 0) continue;
          const taps = 2 ** level / worth;
          const items = taps * drops.reduce((s, d) => s + d.rate, 0);
          take({ taps, merges: Math.max(0, items - 1), feeds: 0, drops: new Map([[dropKey(k, c), taps]]), runs: new Map() });
        }
      }
      // A level up by hand.
      if (level > 0) take(add(item(id - 1), item(id - 1), { ...nothing(), merges: 1 }));
      // A recipe by hand.
      for (const r of cat.recipes) if (r.out.item === id) take(add(item(r.a), item(r.b), { ...nothing(), merges: 1 }));
      // A machine making it: fixed, or made for this item.
      const machineRun = (kind: number, inputs: readonly number[], counts: readonly number[]) => {
        const parts = inputs.map((x, i) => scale(input(x), counts[i]!));
        take(add(...parts, { ...nothing(), runs: new Map([[kind, 1]]) }));
      };
      const f = fixed.get(id);
      if (f !== undefined) machineRun(f, cat.machines[f]!.inputs, cat.machines[f]!.counts);
      const p = perItem.get(id);
      if (p !== undefined) {
        const m = cat.machines[p]!;
        if (m.makes === "level" && level >= m.steps) machineRun(p, [id - m.steps], [2 ** m.steps]);
        if (m.makes === "recipe") {
          const r = cat.recipes.find((x) => x.out.item === id);
          if (r) machineRun(p, r.a === r.b ? [r.a] : [r.a, r.b], r.a === r.b ? [2] : [1, 1]);
        }
      }
      memo.set(id, best);
      return best;
    };
    // A machine's input: pulled from a spawner beside it that drops it, taken from a machine
    // beside it that makes it, else made and carried there.
    const input = (x: number): Work => {
      let pulled: Work | null = null;
      for (const k of spawners) {
        if (!cat.spawners[k]!.items.includes(x)) continue;
        pulled = { ...nothing(), drops: new Map([[dropKey(k, -1), 1]]) };
        break;
      }
      if (pulled) return pulled;
      if (fixed.has(x) || perItem.has(x)) return item(x);
      return add(item(x), { ...nothing(), feeds: 1 });
    };
    const structure = (ref: StructureRef, seen = new Set<string>()): Work => {
      const key = `${ref.type}:${ref.kind}`;
      if (seen.has(key)) return NONE;
      seen.add(key);
      const b = builtBy(ref);
      if (b) return add(item(b.a), item(b.b), { ...nothing(), merges: 1 });
      const u = upgradeTo(ref);
      if (u) return add(structure(u.on, seen), item(u.item), { ...nothing(), merges: 1 });
      return nothing(); // bought: its currency isn't counted
    };
    // The goal: an item, a structure, or a goal machine's runs in a row.
    let goal: Work;
    if (goalMachine >= 0) {
      const m = cat.machines[goalMachine]!;
      const runs = add(...m.inputs.map((x, i) => scale(input(x), m.counts[i]!)), { ...nothing(), runs: new Map([[goalMachine, 1]]) });
      goal = add(structure({ type: "machine", kind: goalMachine }), scale(runs, m.goalRuns));
    } else if (cat.goalBuild[era]) goal = structure(cat.goalBuild[era]!);
    else goal = item(cat.goal[era]!);
    // What this era's options cost to make, once; a machine that needs energy a camp beside it too.
    const store = cat.machines.findIndex((m) => m.store > 0 && m.era <= era);
    const made = have.filter((o) => !free.includes(o)).map((o) => {
      const w = structure(o.ref);
      const m = o.ref.type === "machine" ? cat.machines[o.ref.kind]! : null;
      return m && m.energy > 0 && store >= 0 ? add(w, structure({ type: "machine", kind: store })) : w;
    });
    return { work: add(goal, ...made), uses: have.filter((o) => !free.includes(o)) };
  };

  // Machines made for one item are worth considering for what the goal takes, by hand.
  if (scenario === "built") {
    const tree = new Set<number>();
    const walk = (id: number) => {
      if (id < 0 || tree.has(id)) return;
      tree.add(id);
      if (cat.level[id]! > 0) walk(id - 1);
      for (const r of cat.recipes) if (r.out.item === id) [walk(r.a), walk(r.b)];
      for (const m of cat.machines) if (m.output === id) for (const x of m.inputs) walk(x);
    };
    if (goalMachine >= 0) for (const x of cat.machines[goalMachine]!.inputs) walk(x);
    else if (cat.goal[era]! >= 0) walk(cat.goal[era]!);
    const goalRef = goalMachine >= 0 ? ({ type: "machine", kind: goalMachine } as StructureRef) : cat.goalBuild[era];
    if (goalRef) {
      const b = builtBy(goalRef);
      const u = upgradeTo(goalRef);
      for (const x of [b?.a, b?.b, u?.item]) if (x !== undefined) walk(x);
    }
    cat.machines.forEach((m, k) => {
      if (m.era > era || m.goalRuns > 0 || (!builtBy({ type: "machine", kind: k }) && !upgradeTo({ type: "machine", kind: k }))) return;
      if (m.output >= 0 && m.inputs.length > 0 && m.era === era) options.push({ ref: { type: "machine", kind: k }, item: -1 });
      if (m.makes) for (const id of tree) if (cat.level[id]! >= 0 && cat.chain[id]! >= 0) options.push({ ref: { type: "machine", kind: k }, item: id });
    });
  }

  // Greedy: add the option that saves the most time, while one does.
  let have = [...free];
  let best = evaluate(have);
  for (;;) {
    let pick: { have: Option[]; result: ReturnType<typeof evaluate> } | null = null;
    for (const o of options) {
      if (have.includes(o)) continue;
      const next = [...have, o];
      const result = evaluate(next);
      if (settle(cat, result.work, pace).seconds < settle(cat, (pick?.result ?? best).work, pace).seconds - 1e-9) pick = { have: next, result };
    }
    if (!pick) break;
    have = pick.have;
    best = pick.result;
  }

  const w = best.work;
  const done = settle(cat, w, pace);
  const refill = Math.max(0, ...[...done.taken].map(([k, n]) => (n * cat.spawners[k]!.refillTicks) / TICKS_PER_SECOND));
  const running = Math.max(0, ...[...w.runs].map(([k, n]) => (n * cat.machines[k]!.workTicks) / TICKS_PER_SECOND));
  const action = done.seconds;
  return {
    taps: done.taps,
    merges: w.merges,
    feeds: w.feeds,
    sells: done.sells,
    actionSeconds: action,
    refillSeconds: refill,
    machineSeconds: running,
    minutes: Math.max(action, refill, running) / 60,
    uses: best.uses.map((o) => optionKey(cat, o)),
  };
}
