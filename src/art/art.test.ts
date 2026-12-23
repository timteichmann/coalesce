// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { RAMPS } from "../engine/palette.ts";
import { shadeMask } from "../engine/shade.ts";
import { allSprites, parseRows } from "../engine/sprites.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { CONTAINER_ART, MACHINE_ART } from "./fire-clay-structures.ts";
import { OVERHANG, shaded, type ItemArt } from "./mask.ts";
import { SPAWNER_ART } from "./spawners.ts";
import { ITEM_ART, UNDER_REACH, beltArt, beltRows, beltSprite, centred, dividerRows, facing, hoodSprite, itemFoot, itemSprite, tubeRows, underRows } from "./index.ts";
import { TUBE_DOWN_ART } from "./industrial-structures.ts";
import { ARM_LEFT, ARM_RIGHT, END_BACK, END_FRONT, JOIN_BEND, JOIN_LEFT, JOIN_RIGHT, TUBE_OUT } from "../game/rules.ts";
import "./icons.ts";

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

  it("draws grown spawners as they are, lit already", () => {
    const art = SPAWNER_ART["oakwood"]!;
    expect(art.lit).toBe(true);
    expect(shaded(art)).toEqual([...art.rows]);
  });

  it("exists for every machine, a tile wide and at most OVERHANG taller", () => {
    expect(cat.machines.map((m) => m.key).filter((k) => !MACHINE_ART[k])).toEqual([]);
    for (const m of cat.machines) {
      const art = MACHINE_ART[m.key]!;
      const p = parseRows(m.key, shadeMask(art.rows, art.mats));
      expect(p.width, m.key).toBe(16);
      expect(p.height, m.key).toBeGreaterThanOrEqual(16);
      expect(p.height, m.key).toBeLessThanOrEqual(16 + (m.belt ? 0 : OVERHANG));
    }
  });

  it("draws spawners and containers a tile wide and at most OVERHANG taller", () => {
    const sized: [string, ItemArt, number][] = [
      ...Object.entries(SPAWNER_ART).map(([k, a]): [string, ItemArt, number] => [k, a, 16]),
      ...cat.containers.map((c): [string, ItemArt, number] => [c.key, CONTAINER_ART[c.key]!, 16]),
    ];
    for (const [key, art, span] of sized) {
      const p = parseRows(key, shadeMask(art.rows, art.mats));
      expect(p.width, key).toBe(span);
      expect(p.height, key).toBeGreaterThanOrEqual(span);
      expect(p.height, key).toBeLessThanOrEqual(span + OVERHANG);
    }
  });

  // An upgrade must never look smaller than what it came from: no level is
  // smaller in size (the geometric mean of pixel count and bounding box, so
  // a see-through spoked wheel counts by its outline too) or shorter in its
  // longest extent than the one before. Size has a floor per level, so a
  // level looks about as big in every chain, also for thin items like
  // blades; the first level is at least 5 × 5.
  it("grows with every level of a chain", () => {
    const FLOOR = [0, 45, 60, 75, 90, 110, 130];
    const measure = (key: string) => {
      let n = 0, x0 = 16, x1 = -1, y0 = 16, y1 = -1;
      ITEM_ART[key]!.rows.forEach((r, y) =>
        [...r].forEach((c, x) => {
          if (c === ".") return;
          n++;
          x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
        }),
      );
      const w = x1 - x0 + 1, h = y1 - y0 + 1;
      return { w, h, extent: Math.max(w, h), size: Math.sqrt(n * w * h) };
    };
    const problems: string[] = [];
    for (const ch of cat.chains) {
      let prev: ReturnType<typeof measure> | null = null;
      for (let l = 0; l < FLOOR.length; l++) {
        const key = cat.key[ch.first + l]!;
        const m = measure(key);
        if (l === 0 && (m.w < 5 || m.h < 5)) problems.push(`${key} is ${m.w} × ${m.h}, under 5 × 5`);
        if (m.size < FLOOR[l]!) problems.push(`${key} size ${Math.round(m.size)} < ${FLOOR[l]}`);
        if (prev && m.size < prev.size) problems.push(`${key} size ${Math.round(m.size)}, level before ${Math.round(prev.size)}`);
        if (prev && m.extent < prev.extent) problems.push(`${key} spans ${m.extent}, level before ${prev.extent}`);
        prev = m;
      }
    }
    expect(problems).toEqual([]);
  });

  // Two items must not look alike: not a level and the next one or two of
  // its chain, nor items of the same or about the same level in chains of
  // the same or a neighbouring era. Items are laid over each other as drawn
  // and centred (no stretching, so a bigger upgrade differs by its size);
  // shape is the share of pixels both draw, colour the share of pixels in
  // the same colour ramp. A chain may keep its colours if its shape
  // changes, and two chains may share a shape in different colours.
  it("never draws two items alike", () => {
    const rampOf = new Map<string, number>();
    RAMPS.forEach((r, i) => [...r.keys].forEach((k) => rampOf.set(k, i)));
    const look = (key: string) => {
      const art = ITEM_ART[key]!;
      const rows = centred(art.mats.length > 0 ? shadeMask(art.rows, art.mats) : art.rows);
      const drawn = new Set<number>();
      const ramps = new Array<number>(RAMPS.length + 1).fill(0);
      rows.forEach((r, y) =>
        [...r].forEach((c, x) => {
          if (c === ".") return;
          drawn.add(y * 16 + x);
          ramps[rampOf.get(c) ?? RAMPS.length]!++;
        }),
      );
      return { drawn, ramps: ramps.map((n) => n / drawn.size) };
    };
    const looks = new Map(cat.key.map((k) => [k, look(k)]));
    const alike = (a: string, b: string, maxShape: number, maxColour: number) => {
      const la = looks.get(a)!, lb = looks.get(b)!;
      let both = 0;
      for (const p of la.drawn) if (lb.drawn.has(p)) both++;
      const shape = both / (la.drawn.size + lb.drawn.size - both);
      const colour = la.ramps.reduce((s, v, i) => s + Math.min(v, lb.ramps[i]!), 0);
      return shape >= maxShape && colour >= maxColour ? [`${a} ~ ${b}: shape ${shape.toFixed(2)}, colour ${colour.toFixed(2)}`] : [];
    };
    const problems: string[] = [];
    for (const ch of cat.chains) {
      for (let l = 0; l < 7; l++) {
        for (const d of [1, 2]) if (l + d < 7) problems.push(...alike(cat.key[ch.first + l]!, cat.key[ch.first + l + d]!, 0.9, 0.8));
      }
    }
    cat.chains.forEach((a, i) =>
      cat.chains.forEach((b, j) => {
        if (j <= i || Math.abs(a.era - b.era) > 1) return;
        for (let l = 0; l < 7; l++) {
          for (let m = Math.max(0, l - 1); m <= Math.min(6, l + 1); m++) {
            problems.push(...alike(cat.key[a.first + l]!, cat.key[b.first + m]!, 0.88, 0.85));
          }
        }
      }),
    );
    expect(problems).toEqual([]);
  });

  it("shades into valid 16 × 16 sprites", () => {
    for (const [key, art] of Object.entries(ITEM_ART)) {
      const rows = art.mats.length > 0 ? shadeMask(art.rows, art.mats) : art.rows;
      const p = parseRows(key, rows);
      expect([p.width, p.height], key).toEqual([16, 16]);
    }
  });
});

describe("plan art", () => {
  const cat = gameCatalog();

  it("draws every plan on the same sheet, each one different", () => {
    const plans = cat.key.flatMap((_, id) => (cat.blueprint[id] ? [id] : []));
    expect(plans.length).toBe(cat.upgrades.filter((u) => u.out.type === "spawner" && cat.blueprint[u.item]).length);
    const rows = plans.map((id) => (itemSprite(cat, id) as unknown as { rows: string[] }).rows);
    expect(new Set(rows.map((r) => r.join(""))).size).toBe(plans.length);
    const outline = (r: string[]) => r.map((row) => row.replace(/[^.]/g, "#")).join("");
    expect(new Set(rows.map(outline)).size).toBe(1);
  });
});

describe("centred item art", () => {
  it("moves the drawn pixels to the middle, an odd spare row below and column to the right", () => {
    expect(centred(["....", "....", "..#.", "..##"])).toEqual(["....", ".#..", ".##.", "...."]);
    expect(centred([".....", ".....", ".....", "...##"])).toEqual([".....", ".##..", ".....", "....."]);
  });

  it("keeps blank and full art as it is", () => {
    expect(centred(["..", ".."])).toEqual(["..", ".."]);
    expect(centred(["ab", "cd"])).toEqual(["ab", "cd"]);
  });

  it("puts every item's middle within half a pixel of its cell's middle", () => {
    const cat = gameCatalog();
    for (let id = 0; id < cat.key.length; id++) {
      const rows = centred(ITEM_ART[cat.key[id]!]!.rows);
      const ys = rows.flatMap((r, y) => (/[^.]/.test(r) ? [y] : []));
      const mid = (ys[0]! + ys[ys.length - 1]! + 1) / 2;
      expect(Math.abs(mid - 8), cat.key[id]).toBeLessThanOrEqual(0.5);
      expect(itemFoot(cat, id), cat.key[id]).toBe(ys[ys.length - 1]! + 1);
      expect(itemSprite(cat, id).height).toBe(16);
    }
  });
});

describe("declared sprites", () => {
  it("all parse: icons, badges and coins", () => {
    const all = allSprites();
    expect(all.length).toBeGreaterThan(0);
    for (const s of all) expect(() => s.parse(), s.name).not.toThrow();
  });
});

describe("belt art", () => {
  const cat = gameCatalog();
  const plain = cat.machines.filter((k) => k.belt && !k.split && !k.cross && k.tube === 0);
  // The heading of the side to a belt's left and right, and the heading pointing back at a side.
  const LEFT_OF = [1, 3, 0, 2];
  const RIGHT_OF = [2, 0, 3, 1];
  const BACK = [3, 2, 1, 0];
  /** The pixels along a mask's edge on `side` (a heading). */
  const edge = (rows: readonly string[], side: number) =>
    Array.from({ length: 16 }, (_, i) => rows[side === 0 ? 15 : side === 3 ? 0 : i]![side === 1 ? 15 : side === 2 ? 0 : i]!);
  /** Whether `got` draws every pixel `want` does, the same. */
  const meets = (got: readonly string[], want: readonly string[]) => want.every((c, i) => c === "." || got[i] === c);

  it("puts an air tube's hood over the end where it goes under, the other end open to the belt there", () => {
    const tube = cat.machineId("airtube")!;
    const shapes = new Set<string>();
    for (let dir = 0; dir < 4; dir++) {
      for (const out of [false, true]) {
        const hood = hoodSprite(cat, tube, dir, out);
        const all = beltSprite(cat, tube, dir, 0, out ? END_BACK | TUBE_OUT : END_FRONT);
        expect(hood).toBe(hoodSprite(cat, tube, out ? BACK[dir]! : dir, false));
        shapes.add(all.name);
        const rows = tubeRows(beltArt("fastbelt"), { right: MACHINE_ART["airtube"]!.rows, down: TUBE_DOWN_ART["airtube"]!.rows }, dir, 0, out);
        const open = out ? dir : BACK[dir]!;
        expect(meets(edge(rows, open), edge(facing(beltArt("fastbelt"), dir), open)), `${dir} ${out}`).toBe(true);
      }
    }
    expect(shapes.size).toBe(8);
  });

  it("meets straight belts on both ends of every bend and on every join", () => {
    for (const m of plain) {
      const rows = beltArt(m.key);
      for (let dir = 0; dir < 4; dir++) {
        for (const [bit, side] of [[JOIN_LEFT, LEFT_OF[dir]!], [JOIN_RIGHT, RIGHT_OF[dir]!]] as const) {
          const from = facing(rows, BACK[side]!);
          for (const joined of [beltRows(rows, dir, bit | JOIN_BEND), beltRows(rows, dir, bit)]) {
            expect(meets(edge(joined, dir), edge(facing(rows, dir), dir)), `${m.key} ${dir} ${bit} ahead`).toBe(true);
            expect(meets(edge(joined, side), edge(from, side)), `${m.key} ${dir} ${bit} side`).toBe(true);
          }
        }
      }
    }
  });

  /** The first and last drawn rows of a mask. */
  const band = (rows: readonly string[]) => {
    const drawn = rows.map((r) => /[^.]/.test(r));
    return [drawn.indexOf(true), drawn.lastIndexOf(true)] as const;
  };

  it("lies across the middle of its tile, so what it carries runs down its middle every way", () => {
    for (const m of plain) {
      const [lo, hi] = band(MACHINE_ART[m.key]!.rows);
      expect(lo, m.key).toBe(15 - hi);
    }
  });

  it("closes an end nothing joins inside its band: an outline across, its corners rounded off", () => {
    for (const m of plain) {
      const rows = beltArt(m.key);
      for (let dir = 0; dir < 4; dir++) {
        for (const [bit, side] of [[END_FRONT, dir], [END_BACK, BACK[dir]!]] as const) {
          const end = edge(beltRows(rows, dir, 0, bit), side);
          const open = edge(facing(rows, dir), side);
          expect(end.every((c, i) => c === "." || (c === "h" && open[i] !== ".")), `${m.key} ${dir} ${bit}`).toBe(true);
          expect(end.filter((c) => c === ".").length, `${m.key} ${dir} ${bit}`).toBe(open.filter((c) => c === ".").length + 2);
        }
      }
    }
  });

  it("runs on under a structure only a few pixels from the edge it shares with it", () => {
    const rows = beltArt("belt");
    for (let dir = 0; dir < 4; dir++) {
      for (const ahead of [true, false]) {
        const piece = underRows(rows, dir, ahead);
        // The edge shared with the belt: the back of the tile ahead, or the front of the tile behind.
        const shared = ahead ? BACK[dir]! : dir;
        expect(meets(edge(piece, shared), edge(facing(rows, dir), shared)), `${dir} ${ahead}`).toBe(true);
        piece.forEach((r, y) =>
          [...r].forEach((c, x) => {
            if (c === ".") return;
            const from = shared === 1 ? 15 - x : shared === 2 ? x : shared === 0 ? 15 - y : y;
            expect(from, `${dir} ${ahead} ${x},${y}`).toBeLessThan(UNDER_REACH);
          }),
        );
      }
    }
  });

  it("gives a divider arms as wide as the belts it hands to, only on the sides it hands to", () => {
    const rows = beltArt("belt");
    const disc = MACHINE_ART["divider"]!.rows;
    for (let dir = 0; dir < 4; dir++) {
      const both = dividerRows(rows, disc, dir, ARM_LEFT | ARM_RIGHT);
      const none = dividerRows(rows, disc, dir, 0);
      for (const side of [LEFT_OF[dir]!, RIGHT_OF[dir]!]) {
        expect(meets(edge(both, side), edge(facing(rows, side), side)), `${dir} ${side}`).toBe(true);
        expect(edge(none, side).every((c) => c === "."), `${dir} ${side}`).toBe(true);
      }
      // Ahead and behind, the belt straight through it meets the belts there.
      expect(meets(edge(both, dir), edge(facing(rows, dir), dir)), `${dir}`).toBe(true);
      expect(meets(edge(both, BACK[dir]!), edge(facing(rows, dir), BACK[dir]!)), `${dir}`).toBe(true);
    }
  });

  it("is its art for the heading where nothing joins", () => {
    const rows = beltArt("belt");
    for (let dir = 0; dir < 4; dir++) expect(beltRows(rows, dir, 0)).toEqual(facing(rows, dir));
  });

  it("has its own art running up and down, its band in the columns its band across takes as rows", () => {
    for (const m of plain) {
      const art = beltArt(m.key);
      const [lo, hi] = band(art.right);
      // Columns drawn facing down: the same span across as the rows drawn facing right.
      const columns = Array.from({ length: 16 }, (_, x) => art.down.map((r) => r[x]!).join(""));
      expect(band(columns), m.key).toEqual([lo, hi]);
      // Down its whole length, every row is drawn across the band, so it joins on above and below.
      for (const r of art.down) expect([...r].every((c, x) => (x >= lo && x <= hi) === (c !== ".")), m.key).toBe(true);
    }
  });
});
