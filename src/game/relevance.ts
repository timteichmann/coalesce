// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Two views of the content, for content tests and the cost tool: in which
// eras each chain is still needed (so no chain goes stale), and what a
// structure costs in all when everything it is made of is expanded down
// to spawner drops and hand merges (so structures that grow out of others
// don't get out of hand). Both work on the catalog alone.

import type { Catalog, StructureRef } from "./catalog.ts";

/** The key of a structure kind for maps: "type:kind". */
function refKey(ref: StructureRef): string {
  return `${ref.type}:${ref.kind}`;
}

/**
 * Per chain: the eras in which something new of that era needs it, sorted.
 * An era needs: its recipes' ingredients, the parts of the structures it
 * brings (the items, and the structure they grow out of, followed all the
 * way back), its machines' inputs and item costs, its containers' item
 * costs, its foundation, its fuel and its goal. An item needed needs its
 * chain; an item of a chain no spawner drops needs the ingredients of the
 * recipes that start that chain, so a chain made from others keeps those
 * in use too.
 */
export function relevance(cat: Catalog): number[][] {
  const eras = cat.eras.map(() => new Set<number>());
  const dropped = new Set<number>();
  for (const sp of cat.spawners) for (const it of sp.items) if (cat.chain[it]! >= 0) dropped.add(cat.chain[it]!);
  // How a chain without a spawner starts: the recipes making any of its items.
  const starts = cat.chains.map(() => [] as [number, number][]);
  for (const r of cat.recipes) {
    const c = cat.chain[r.out.item]!;
    if (c >= 0 && !dropped.has(c)) starts[c]!.push([r.a, r.b]);
  }
  const recipeFor = new Map<number, [number, number]>();
  for (const r of cat.recipes) if (!recipeFor.has(r.out.item)) recipeFor.set(r.out.item, [r.a, r.b]);
  const madeOf = new Map<string, { items: number[]; on: StructureRef | null }>();
  for (const b of cat.builds) madeOf.set(refKey(b.out), { items: [b.a, b.b], on: null });
  for (const u of cat.upgrades) madeOf.set(refKey(u.out), { items: [u.item], on: u.on });

  for (let era = 0; era < cat.eras.length; era++) {
    const needed = eras[era]!;
    const seenItems = new Set<number>();
    const seenStructures = new Set<string>();
    const item = (id: number): void => {
      if (id < 0 || seenItems.has(id)) return;
      seenItems.add(id);
      const c = cat.chain[id]!;
      if (c >= 0) {
        if (!needed.has(c)) {
          needed.add(c);
          for (const [a, b] of starts[c]!) {
            item(a);
            item(b);
          }
        }
        return;
      }
      // A blueprint or plan: what its recipe takes.
      const r = recipeFor.get(id);
      if (r) {
        item(r[0]);
        item(r[1]);
      }
    };
    const structure = (ref: StructureRef): void => {
      const k = refKey(ref);
      if (seenStructures.has(k)) return;
      seenStructures.add(k);
      const m = madeOf.get(k);
      if (!m) return;
      m.items.forEach(item);
      if (m.on) structure(m.on);
    };
    for (const r of cat.recipes) if (r.era === era) [r.a, r.b].forEach(item);
    for (const b of cat.builds) if (b.era === era) structure(b.out);
    for (const u of cat.upgrades) if (u.era === era) structure(u.out);
    cat.machines.forEach((m) => {
      if (m.era !== era) return;
      m.inputs.forEach(item);
      m.items.forEach((c) => item(c.item));
    });
    cat.containers.forEach((k) => {
      if (k.era !== era) return;
      k.items.forEach((c) => item(c.item));
      k.upgradeItems.flat().forEach((c) => item(c.item));
    });
    const floor = cat.foundation[era];
    if (floor) item(floor.unlock);
    item(cat.goal[era]!);
    const goal = cat.goalBuild[era];
    if (goal) structure(goal);
    for (const f of cat.eras[era]!.fuel ?? []) item(cat.itemId(`${f.chain}:0`)!);
  }
  return cat.chains.map((_, c) => eras.flatMap((s, e) => (s.has(c) ? [e] : [])));
}

/**
 * Chains that go stale: a chain of a line not needed in some era from its
 * own to `last` (the last era built), or an era-only chain not needed in
 * its own era and the next (up to `last`). Named by their level 0 key, with
 * the eras missing.
 */
export function staleChains(cat: Catalog, last = cat.eras.length - 1): { chain: string; missing: number[] }[] {
  const rel = relevance(cat);
  const out: { chain: string; missing: number[] }[] = [];
  cat.chains.forEach((c, i) => {
    const until = c.line ? last : Math.min(last, c.era + 1);
    const missing: number[] = [];
    for (let e = c.era; e <= until; e++) if (!rel[i]!.includes(e)) missing.push(e);
    if (missing.length > 0) out.push({ chain: cat.key[c.first]!, missing });
  });
  return out;
}

/** What something costs in all: spawner drops (by item id) and hand merges. */
export interface FullCost {
  readonly drops: ReadonlyMap<number, number>;
  readonly merges: number;
}

/**
 * The full cost of an item or a structure kind, everything it is made of
 * expanded: an item a given spawner (an era's start spawner) of its era
 * or before drops costs one drop (spawners made or bought on the way are
 * left out: they have to be made first), a level up two of the
 * level below and a merge, a recipe its ingredients and a merge (the
 * cheaper way in merges where there are two); a structure made by merging
 * its parts and a merge. Given and bought structures cost nothing here
 * (their currency isn't counted). Infinity merges for what can't be made.
 */
export function fullCost(cat: Catalog, what: { readonly item: number } | StructureRef): FullCost {
  const memo = new Map<string, FullCost>();
  const NONE: FullCost = { drops: new Map(), merges: Infinity };
  const add = (a: FullCost, b: FullCost, merges: number): FullCost => {
    const drops = new Map(a.drops);
    for (const [k, n] of b.drops) drops.set(k, (drops.get(k) ?? 0) + n);
    return { drops, merges: a.merges + b.merges + merges };
  };
  const twice = (a: FullCost): FullCost => add(a, a, 1);
  const era = "item" in what ? cat.era[what.item]! : cat.structure(what).era;
  const droppedBy = new Set<number>();
  for (const sp of cat.spawners) if (sp.start && sp.era <= era) for (const it of sp.items) droppedBy.add(it);
  const recipes = new Map<number, [number, number][]>();
  for (const r of cat.recipes) recipes.set(r.out.item, [...(recipes.get(r.out.item) ?? []), [r.a, r.b]]);
  const madeOf = new Map<string, FullCost | null>();
  const item = (id: number): FullCost => {
    const k = `i${id}`;
    const known = memo.get(k);
    if (known) return known;
    memo.set(k, NONE); // a loop through recipes costs too much to take
    let best: FullCost = droppedBy.has(id) ? { drops: new Map([[id, 1]]), merges: 0 } : NONE;
    if (best.merges > 0 && cat.level[id]! > 0) {
      const up = twice(item(id - 1));
      if (up.merges < best.merges) best = up;
    }
    for (const [a, b] of recipes.get(id) ?? []) {
      const r = add(item(a), item(b), 1);
      if (r.merges < best.merges) best = r;
    }
    memo.set(k, best);
    return best;
  };
  const structure = (ref: StructureRef): FullCost => {
    const k = refKey(ref);
    if (madeOf.has(k)) return madeOf.get(k) ?? NONE;
    madeOf.set(k, null);
    const b = cat.builds.find((x) => refKey(x.out) === k);
    const u = cat.upgrades.find((x) => refKey(x.out) === k);
    const cost = b ? add(item(b.a), item(b.b), 1) : u ? add(structure(u.on), item(u.item), 1) : { drops: new Map(), merges: 0 };
    madeOf.set(k, cost);
    return cost;
  };
  return "item" in what ? item(what.item) : structure(what);
}
