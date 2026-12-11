// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Checks on the real content: it compiles, and every item and spawner can
// be reached in play from the start spawners.

import { describe, expect, it } from "vitest";
import { LEVELS } from "../content.ts";
import { gameCatalog, ERAS } from "./index.ts";

describe("eras", () => {
  const cat = gameCatalog();

  it("compile", () => {
    expect(cat.key.length).toBe(ERAS.reduce((n, e) => n + e.chains.length * LEVELS, 0));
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
      for (const s of spawners) for (const it of cat.spawners[s]!.items) add(it);
      const have = [...items];
      for (const a of have) {
        const up = cat.merge(a, a);
        if (up && "item" in up) add(up.item);
        for (const b of have) {
          const r = a === b ? null : cat.merge(a, b);
          if (!r) continue;
          if ("item" in r) add(r.item);
          else if (!spawners.has(r.spawner)) {
            spawners.add(r.spawner);
            changed = true;
          }
        }
      }
    }
    const missing = cat.key.filter((_, i) => !items.has(i));
    expect(missing).toEqual([]);
    expect(cat.spawners.filter((_, i) => !spawners.has(i)).map((s) => s.key)).toEqual([]);
  });
});
