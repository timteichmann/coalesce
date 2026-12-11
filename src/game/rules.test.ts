// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState } from "../core/state.ts";
import { TICKS_PER_SECOND, compile } from "./catalog.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";
import { buyPlot, canBuyPlot, drag, dropKind, nearestFree, plotPrice, sell, step, tap } from "./rules.ts";
import { MAP, PLOTS, World } from "./world.ts";

const cat = compile(TEST_ERAS);
const id = (k: string) => cat.itemId(k)!;
const mid = MAP / 2;

function world(seed = 1): World {
  return World.fromSave(cat, newState(seed));
}

/** A world with items placed by key at tiles relative to the centre. */
function withItems(items: [number, number, string][]): World {
  const w = world();
  for (const [dx, dy, k] of items) w.setItem(mid + dx, mid + dy, id(k));
  return w;
}

const at = (dx: number, dy: number) => ({ x: mid + dx, y: mid + dy });

describe("a new game", () => {
  it("owns the middle 8 × 8 tiles and has the start spawner", () => {
    const w = world();
    expect(w.ownedPlots()).toBe(4);
    expect(w.owned(mid - 4, mid - 4)).toBe(true);
    expect(w.owned(mid + 3, mid + 3)).toBe(true);
    expect(w.owned(mid + 4, mid)).toBe(false);
    expect(w.spawners).toHaveLength(1);
    expect(w.spawnerAt(mid - 1, mid - 1)).toBe(0);
  });
});

describe("drag", () => {
  it("moves an item onto a free tile", () => {
    const w = withItems([[0, 0, "rock:0"]]);
    expect(drag(w, at(0, 0), at(1, 0)).kind).toBe("move");
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:0"));
    expect(w.itemAt(mid, mid)).toBe(-1);
  });

  it("merges same items one level up and frees the source", () => {
    const w = withItems([[0, 0, "rock:2"], [1, 0, "rock:2"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", item: id("rock:3"), recipe: false });
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:3"));
    expect(w.itemAt(mid, mid)).toBe(-1);
  });

  it("merges different items by recipe", () => {
    const w = withItems([[0, 0, "wood:1"], [1, 0, "rock:1"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", item: id("tool:0"), recipe: true });
  });

  it("swaps items that don't merge, including two level-6 items", () => {
    const w = withItems([[0, 0, "rock:0"], [1, 0, "wood:0"], [2, 0, "rock:6"], [3, 0, "rock:6"]]);
    expect(drag(w, at(0, 0), at(1, 0)).kind).toBe("swap");
    expect(w.itemAt(mid, mid)).toBe(id("wood:0"));
    expect(w.itemAt(mid + 1, mid)).toBe(id("rock:0"));
    expect(drag(w, at(2, 0), at(3, 0)).kind).toBe("swap");
  });

  it("makes a spawner from a recipe", () => {
    const w = withItems([[0, 0, "rock:3"], [1, 0, "tool:0"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "spawner-made", spawner: cat.spawnerId("quarry") });
    expect(w.spawnerAt(mid + 1, mid)).toBe(1);
    expect(w.spawners[1]!.stock).toBe(6);
  });

  it("moves spawners onto free tiles only", () => {
    const w = withItems([[1, 1, "rock:0"]]);
    expect(drag(w, at(-1, -1), at(1, 1)).kind).toBe("none");
    expect(drag(w, at(-1, -1), at(2, 2)).kind).toBe("move");
    expect(w.spawners[0]).toMatchObject({ x: mid + 2, y: mid + 2 });
    expect(w.spawnerAt(mid - 1, mid - 1)).toBe(-1);
  });

  it("does nothing off owned land or onto a spawner", () => {
    const w = withItems([[0, 0, "rock:0"]]);
    expect(drag(w, at(0, 0), at(10, 0)).kind).toBe("none");
    expect(drag(w, at(0, 0), at(-1, -1)).kind).toBe("none");
    expect(w.itemAt(mid, mid)).toBe(id("rock:0"));
  });

  it("opens the next era when the goal item is merged, once", () => {
    const w = withItems([[0, 0, "tool:1"], [1, 0, "tool:1"]]);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", newEra: true });
    expect(w.era).toBe(1);
  });
});

describe("dropKind", () => {
  it("previews every drag outcome without changing the world", () => {
    const w = withItems([[0, 0, "rock:2"], [1, 0, "rock:2"], [2, 0, "wood:0"], [3, 0, "wood:1"], [3, 1, "rock:1"]]);
    const before = [...Array(6)].map((_, i) => w.itemAt(mid + i - 1, mid));
    expect(dropKind(w, at(0, 0), at(1, 0))).toBe("merge");
    expect(dropKind(w, at(3, 0), at(3, 1))).toBe("merge"); // a recipe
    expect(dropKind(w, at(0, 0), at(2, 0))).toBe("swap");
    expect(dropKind(w, at(0, 0), at(0, 1))).toBe("move");
    expect(dropKind(w, at(0, 0), at(0, 0))).toBe("none");
    expect(dropKind(w, at(0, 0), at(-1, -1))).toBe("none"); // a spawner
    expect(dropKind(w, at(0, 0), at(10, 0))).toBe("none"); // not owned
    expect(dropKind(w, at(-1, -1), at(0, 1))).toBe("move"); // spawner onto free land
    expect(dropKind(w, at(-1, -1), at(0, 0))).toBe("none"); // spawner onto an item
    expect(dropKind(w, at(0, 2), at(0, 1))).toBe("none"); // nothing to drag
    expect([...Array(6)].map((_, i) => w.itemAt(mid + i - 1, mid))).toEqual(before);
    expect(w.spawners[0]).toMatchObject({ x: mid - 1, y: mid - 1 });
  });

  it("agrees with what drag then does", () => {
    const w = withItems([[0, 0, "rock:2"], [1, 0, "rock:2"], [2, 0, "wood:0"], [3, 0, "rock:0"]]);
    for (const [from, to] of [[at(0, 0), at(1, 0)], [at(1, 0), at(2, 0)], [at(2, 0), at(2, 2)], [at(3, 0), at(-1, -1)]] as const) {
      const kind = dropKind(w, from, to);
      expect(drag(w, from, to).kind).toBe(kind);
    }
  });
});

describe("spawners", () => {
  it("drop items on the nearest free tile until their stock runs out", () => {
    const w = world();
    const events = Array.from({ length: 5 }, () => tap(w, at(-1, -1)));
    expect(events.slice(0, 4).every((e) => e.kind === "spawn")).toBe(true);
    expect(events[4]!.kind).toBe("empty");
    // The four nearest tiles: up, left, right, down (reading order on ties).
    const spots = events.slice(0, 4).map((e) => (e.kind === "spawn" ? [e.to.x - mid, e.to.y - mid] : null));
    expect(spots).toEqual([[-1, -2], [-2, -1], [0, -1], [-1, 0]]);
  });

  it("pick items by weight, reproducibly from the seed", () => {
    const pick = (seed: number) => {
      const w = world(seed);
      const out: string[] = [];
      for (let i = 0; i < 200; i++) {
        w.spawners[0]!.stock = 1;
        const e = tap(w, at(-1, -1));
        if (e.kind === "spawn") {
          out.push(cat.key[e.item]!);
          w.setItem(e.to.x, e.to.y, -1);
        }
      }
      return out;
    };
    const a = pick(9);
    expect(pick(9)).toEqual(a);
    const rocks = a.filter((k) => k === "rock:0").length;
    expect(rocks).toBeGreaterThan(130);
    expect(rocks).toBeLessThan(170);
  });

  it("refill one item per refill time while the game runs", () => {
    const w = world();
    tap(w, at(-1, -1));
    tap(w, at(-1, -1));
    expect(w.spawners[0]!.stock).toBe(2);
    for (let i = 0; i < 2 * TICKS_PER_SECOND; i++) step(w);
    expect(w.spawners[0]!.stock).toBe(3);
    for (let i = 0; i < 10 * TICKS_PER_SECOND; i++) step(w);
    expect(w.spawners[0]!.stock).toBe(4);
  });

  it("report a full map", () => {
    const w = world();
    for (let y = mid - 4; y < mid + 4; y++) for (let x = mid - 4; x < mid + 4; x++) if (w.free(x, y)) w.setItem(x, y, id("rock:0"));
    expect(tap(w, at(-1, -1)).kind).toBe("full");
    expect(nearestFree(w, at(0, 0))).toBeNull();
  });
});

describe("selling and land", () => {
  it("sells items for their era's currency", () => {
    const w = withItems([[0, 0, "rock:3"], [1, 0, "clay:0"]]);
    expect(sell(w, at(0, 0))).toMatchObject({ kind: "sold", amount: 8 });
    sell(w, at(1, 0));
    expect(w.currencies).toEqual([8, 10]);
    expect(w.itemAt(mid, mid)).toBe(-1);
  });

  it("buys plots next to owned land, each dearer than the last", () => {
    const w = world();
    const c = PLOTS / 2;
    w.currencies[0] = 1000;
    expect(canBuyPlot(w, c + 1, c)).toBe(true);
    expect(canBuyPlot(w, c + 2, c)).toBe(false);
    expect(canBuyPlot(w, c, c)).toBe(false);
    const first = plotPrice(w);
    expect(buyPlot(w, c + 1, c)).toMatchObject({ kind: "plot", cost: first });
    expect(plotPrice(w)).toBeGreaterThan(first);
    expect(w.owned(mid + 4, mid)).toBe(true);
    w.currencies[0] = 0;
    expect(buyPlot(w, c + 2, c).kind).toBe("none");
  });
});

describe("saving", () => {
  it("round-trips a world exactly", () => {
    const w = withItems([[0, 0, "rock:3"], [2, 1, "tool:0"]]);
    tap(w, at(-1, -1));
    for (let i = 0; i < 7; i++) step(w);
    w.currencies[1] = 5;
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(w.toSave())));
    expect(again.toSave()).toEqual(w.toSave());
  });

  it("drops unknown items and spawners, and overlaps, from a stale save", () => {
    const w = world();
    const s = w.toSave();
    s.items.push([mid * MAP + mid, "gone:1"], [(mid - 1) * MAP + (mid - 1), "rock:0"], [0, "rock:0"]);
    s.spawners.push({ kind: "gone", x: mid, y: mid, stock: 1, timer: 0 });
    const loaded = World.fromSave(cat, s);
    expect(loaded.itemAt(mid, mid)).toBe(-1);
    expect(loaded.spawnerAt(mid - 1, mid - 1)).toBe(0);
    expect(loaded.itemAt(0, 0)).toBe(-1);
    expect(loaded.spawners).toHaveLength(1);
  });
});

describe("journal", () => {
  it("records discovered items and recipes, once, and saves them", () => {
    const w = withItems([[0, 0, "wood:1"], [1, 0, "rock:1"], [2, 0, "rock:0"], [3, 0, "rock:0"]]);
    expect(w.discovered[id("rock:1")]).toBe(1);
    expect(w.discovered[id("tool:0")]).toBe(0);
    expect(drag(w, at(0, 0), at(1, 0))).toMatchObject({ kind: "merge", found: true });
    expect(w.discovered[id("tool:0")]).toBe(1);
    expect([...w.recipes]).toEqual(["rock:1+wood:1"]);
    const e = drag(w, at(2, 0), at(3, 0));
    expect(e).toMatchObject({ kind: "merge", found: false }); // rock:1 was already known
    const saved = w.toSave();
    expect(saved.recipes).toEqual(["rock:1+wood:1"]);
    const again = World.fromSave(cat, JSON.parse(JSON.stringify(saved)));
    expect(again.discovered[id("tool:0")]).toBe(1);
    expect(again.recipes.has("rock:1+wood:1")).toBe(true);
  });

  it("lists recipes and chains in the catalog", () => {
    expect(cat.recipes.map((r) => r.key)).toEqual(["rock:1+wood:1", "rock:3+tool:0"]);
    expect(cat.chains.map((c) => cat.key[c.first])).toEqual(["rock:0", "wood:0", "tool:0", "clay:0"]);
  });
});
