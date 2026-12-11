// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { shadeMask } from "../engine/shade.ts";
import { parseRows } from "../engine/sprites.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { MACHINE_ART } from "./fire-clay-structures.ts";
import { SPAWNER_ART } from "./spawners.ts";
import { ITEM_ART } from "./index.ts";

describe("item art", () => {
  const cat = gameCatalog();

  it("exists for every item, and only for items", () => {
    const missing = cat.key.filter((k) => !ITEM_ART[k]);
    expect(missing).toEqual([]);
    const extra = Object.keys(ITEM_ART).filter((k) => cat.itemId(k) === undefined);
    expect(extra).toEqual([]);
  });

  it("exists for every spawner", () => {
    expect(cat.spawners.map((s) => s.key).filter((k) => !SPAWNER_ART[k])).toEqual([]);
  });

  it("exists for every machine, as big as its footprint", () => {
    expect(cat.machines.map((m) => m.key).filter((k) => !MACHINE_ART[k])).toEqual([]);
    for (const m of cat.machines) {
      const art = MACHINE_ART[m.key]!;
      const p = parseRows(m.key, shadeMask(art.rows, art.mats));
      expect([p.width, p.height], m.key).toEqual([m.size * 16, m.size * 16]);
    }
  });

  it("shades into valid 16 × 16 sprites", () => {
    for (const [key, art] of [...Object.entries(ITEM_ART), ...Object.entries(SPAWNER_ART)]) {
      const rows = art.mats.length > 0 ? shadeMask(art.rows, art.mats) : art.rows;
      const p = parseRows(key, rows);
      expect([p.width, p.height], key).toEqual([16, 16]);
    }
  });
});
