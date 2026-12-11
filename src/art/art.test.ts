// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { shadeMask } from "../engine/shade.ts";
import { parseRows } from "../engine/sprites.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { STONE_AGE_ART } from "./stone-age.ts";

describe("item art", () => {
  const cat = gameCatalog();

  it("exists for every item, and only for items", () => {
    const missing = cat.key.filter((k) => !STONE_AGE_ART[k]);
    expect(missing).toEqual([]);
    const extra = Object.keys(STONE_AGE_ART).filter((k) => cat.itemId(k) === undefined);
    expect(extra).toEqual([]);
  });

  it("shades into valid 16 × 16 sprites", () => {
    for (const [key, art] of Object.entries(STONE_AGE_ART)) {
      const rows = art.mats.length > 0 ? shadeMask(art.rows, art.mats) : art.rows;
      const p = parseRows(key, rows);
      expect([p.width, p.height], key).toEqual([16, 16]);
    }
  });
});
