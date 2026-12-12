// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Checks on the real content: it compiles, and every item, spawner and
// machine can be reached in play from the start spawners, era by era.

import { describe, expect, it } from "vitest";
import { LEVELS } from "../content.ts";
import { gameCatalog, ERAS } from "./index.ts";

describe("eras", () => {
  const cat = gameCatalog();

  it("compile", () => {
    const plans = ERAS.reduce((n, e) => n + e.spawners.filter((s) => s.plan).length, 0);
    expect(cat.key.length).toBe(ERAS.reduce((n, e) => n + e.chains.length * LEVELS, 0) + plans);
  });

  it("make every machine but an energy store or a belt need energy", () => {
    expect(cat.machines.filter((m) => m.store === 0 && !m.belt && m.energy <= 0).map((m) => m.key)).toEqual([]);
    expect(cat.machines.some((m) => m.store > 0)).toBe(true);
  });

  it("keep era-only chains (no line) to three per era at most", () => {
    const eraOnly = cat.eras.map((_, e) => cat.chains.filter((c) => c.era === e && !c.line).length);
    expect(eraOnly.every((n) => n <= 3)).toBe(true);
  });

  it("use every chain of a line in a later era (but the last era's, for now)", () => {
    // Where each chain's items are used, by the era of the use.
    const later = cat.chains.map(() => false);
    const use = (item: number, era: number) => {
      const c = cat.chain[item]!;
      if (c >= 0 && era > cat.chains[c]!.era) later[c] = true;
    };
    for (const r of cat.recipes) for (const i of [r.a, r.b]) use(i, r.era);
    for (const m of cat.machines) for (const i of [...m.inputs, ...m.items.map((c) => c.item)]) use(i, m.era);
    for (const k of cat.containers) for (const c of [...k.items, ...k.upgradeItems.flat()]) use(c.item, k.era);
    cat.foundation.forEach((f, e) => f >= 0 && use(f, e));
    cat.chains.forEach((c, i) => {
      // Fuel burns in every later era; an era's goal turns into the next one's spawner.
      if (cat.fuel[c.first]! > 0 || cat.chain[cat.goal[c.era]!] === i) later[i] = true;
    });
    const last = cat.eras.length - 1;
    const dead = cat.chains.flatMap((c, i) => (c.line && c.era < last && !later[i] ? [cat.key[c.first]!] : []));
    expect(dead).toEqual([]);
  });

  it("give every chain a perk for researching with its top item", () => {
    expect(cat.chains.filter((c) => !c.perk).map((c) => cat.key[c.first])).toEqual([]);
  });

  it("make every item and spawner reachable from the start", () => {
    const items = new Set<number>();
    const spawners = new Set<number>(cat.start);
    for (let changed = true; changed; ) {
      changed = false;
      const add = (id: number) => {
        if (!items.has(id)) {
          items.add(id);
          changed = true;
        }
      };
      // Merging an era's goal opens the next one, with its start spawners.
      cat.goal.forEach((goal, era) => {
        if (goal < 0 || !items.has(goal) || era + 1 >= cat.eras.length) return;
        for (const s of [...cat.starts[era + 1]!, cat.fromGoal[era + 1]!]) {
          if (s >= 0 && !spawners.has(s)) {
            spawners.add(s);
            changed = true;
          }
        }
      });
      for (const s of spawners) for (const it of cat.spawners[s]!.items) add(it);
      const have = [...items];
      for (const a of have) {
        const up = cat.merge(a, a);
        if (up) add(up.item);
        for (const b of have) {
          const r = a === b ? null : cat.merge(a, b);
          if (!r) continue;
          add(r.item);
          // A plan lets the player buy its spawner.
          const kind = cat.plan[r.item]!;
          if (kind >= 0 && !spawners.has(kind)) {
            spawners.add(kind);
            changed = true;
          }
        }
      }
    }
    const missing = cat.key.filter((_, i) => !items.has(i));
    // Machines need what they use, and what opens them.
    const closed = cat.machines.filter((m) => m.inputs.some((i) => !items.has(i)) || (m.unlock >= 0 && !items.has(m.unlock))).map((m) => m.key);
    expect(closed).toEqual([]);
    expect(missing).toEqual([]);
    expect(cat.spawners.filter((_, i) => !spawners.has(i)).map((s) => s.key)).toEqual([]);
  });
});
