// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { newState, parseState } from "../core/state.ts";
import { compile } from "./catalog.ts";
import { TEST_ERAS } from "./fixture.test-content.ts";
import { aimArm, drag, sets, step, takeApart, type GameEvent } from "./rules.ts";
import { SECTION_MAX, copySection, eraseOutline, sectionArea, sectionBlocked, sectionCost, stampSection } from "./section.ts";
import { World } from "./world.ts";

const cat = compile(
  TEST_ERAS.map((e, i) =>
    i > 0
      ? e
      : {
          ...e,
          copy: true,
          machines: [
            ...(e.machines ?? []),
            { id: "belt", name: e.name, inputs: [], belt: true, time: 0.5, price: 2, items: [{ item: "rock:1", count: 1 }] },
            { id: "sorter", name: e.name, inputs: [], belt: true, sort: true, time: 0.5, price: 3 },
            { id: "arm", name: e.name, inputs: [], arm: 3, time: 1, made: { a: "rock:5", b: "wood:4" } },
            { id: "pad", name: e.name, inputs: [], arm: 3, far: true, time: 1, made: { a: "rock:5", b: "wood:5" } },
          ],
        },
  ),
);
const rock = (l: number) => cat.itemId(`rock:${l}`)!;
const fresh = () => {
  const w = World.fromSave(cat, newState(1));
  w.plots.fill(1);
  w.currencies[0] = 100;
  return w;
};
const add = (w: World, key: string, x: number, y: number) => w.machines[w.addMachine(cat.machineId(key)!, x, y)]!;

/** A belt, a sorter and an arm in a row from (4, 4), a box below the arm. */
function row(): World {
  const w = fresh();
  add(w, "belt", 4, 4).dir = 1;
  Object.assign(add(w, "sorter", 5, 4), { dir: 3, pick: rock(2) });
  Object.assign(add(w, "arm", 6, 4), { pick: rock(0), to: { dx: 0, dy: 1 } });
  w.addContainer(cat.containerId("box")!, 6, 5);
  return w;
}
const area = { x: 4, y: 4, w: 3, h: 2 };

describe("copying a section", () => {
  it("marks from corner to corner either way, cut to its most", () => {
    expect(sectionArea({ x: 5, y: 9 }, { x: 3, y: 9 })).toEqual({ x: 3, y: 9, w: 3, h: 1 });
    expect(sectionArea({ x: 20, y: 9 }, { x: 0, y: 30 })).toEqual({ x: 21 - SECTION_MAX, y: 9, w: SECTION_MAX, h: SECTION_MAX });
    expect(copySection(fresh(), { x: 2, y: 2, w: 3, h: 3 })).toBeNull();
  });

  it("buys what is bought, turned and set alike, and outlines the rest", () => {
    const w = row();
    const s = copySection(w, area)!;
    const at = { x: 10, y: 10 };
    // The second belt costs an item, as when bought alone.
    expect(sectionCost(w, s, at)).toMatchObject({ items: [{ item: rock(1), count: 1 }] });
    expect(stampSection(w, s, at)).toMatchObject({ kind: "refused", reason: { why: "short" } });
    expect([w.machines.length, w.outlines.length]).toEqual([3, 0]);
    w.setItem(20, 20, rock(1));
    expect(stampSection(w, s, at)).toMatchObject({ kind: "stamped", at });
    expect([w.currencies[0], w.itemAt(20, 20)]).toEqual([95, -1]);
    expect(w.machines.slice(3)).toMatchObject([{ x: 10, y: 10, dir: 1 }, { x: 11, y: 10, dir: 3, pick: rock(2) }]);
    expect(w.outlines.map((o) => [o.ref.type, o.x, o.y])).toEqual([["machine", 12, 10], ["container", 12, 11]]);
  });

  it("goes nowhere a structure stands, an item lies in a belt's way or the land isn't the player's", () => {
    const w = row();
    w.setItem(20, 20, rock(1));
    const s = copySection(w, area)!;
    w.setItem(10, 10, rock(3));
    // An item may lie where an outline goes.
    w.setItem(12, 10, rock(3));
    expect(sectionBlocked(w, s, { x: 10, y: 10 })).toEqual([{ x: 10, y: 10 }]);
    expect(stampSection(w, s, { x: 10, y: 10 })).toMatchObject({ kind: "refused", reason: { why: "taken" } });
    expect(sectionBlocked(w, s, { x: 5, y: 4 }).length).toBeGreaterThan(0);
    expect(sectionBlocked(w, s, { x: -1, y: 0 })).toContainEqual({ x: -1, y: 0 });
    expect([w.machines.length, w.currencies[0]]).toEqual([3, 100]);
  });

  /** The row copied to (10, 10). */
  function stamped(): World {
    const w = row();
    w.setItem(20, 20, rock(1));
    stampSection(w, copySection(w, area)!, { x: 10, y: 10 });
    return w;
  }

  it("fills an outline with a structure of its kind, which takes over its settings; another only hides it", () => {
    const w = stamped();
    const eater = add(w, "eater", 0, 0);
    drag(w, { x: 0, y: 0 }, { x: 12, y: 10 });
    expect([eater.x, w.outlines.length]).toEqual([12, 2]);
    drag(w, { x: 12, y: 10 }, { x: 0, y: 0 });
    const arm = add(w, "arm", 1, 1);
    drag(w, { x: 1, y: 1 }, { x: 12, y: 10 });
    expect(arm).toMatchObject({ x: 12, y: 10, pick: rock(0), to: { dx: 0, dy: 1 }, lent: true });
    expect(w.outlineAt(12, 10)).toBeNull();
    // One made right on its outline fills it too.
    w.addContainer(cat.containerId("box")!, 12, 11);
    expect(w.outlines).toEqual([]);
  });

  it("leaves a machine set already as it is", () => {
    const w = stamped();
    Object.assign(add(w, "arm", 1, 1), { pick: rock(4), to: { dx: 1, dy: 0 } });
    drag(w, { x: 1, y: 1 }, { x: 12, y: 10 });
    expect(w.machines.at(-1)).toMatchObject({ x: 12, pick: rock(4), to: { dx: 1, dy: 0 }, lent: false });
    expect(w.outlineAt(12, 10)).toBeNull();
  });

  it("never turns settings into items: taken apart, only an item dropped on it comes back", () => {
    const w = stamped();
    const arm = add(w, "arm", 12, 10);
    expect(arm.lent).toBe(true);
    expect(takeApart(w, { x: 12, y: 10 })).toMatchObject({ kind: "parted", items: [] });
    expect(arm).toMatchObject({ pick: -1, lent: false });
    w.setItem(13, 10, rock(1));
    drag(w, { x: 13, y: 10 }, { x: 12, y: 10 });
    expect(takeApart(w, { x: 12, y: 10 })).toMatchObject({ kind: "parted", items: [{ item: rock(1) }] });
  });

  it("keeps outlines and what came from them in a save, and lets the player take one off", () => {
    const w = stamped();
    const saved = w.toSave();
    expect(saved.outlines).toHaveLength(2);
    const back = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(saved)))!);
    expect(back.toSave()).toEqual(saved);
    add(back, "arm", 12, 10);
    const again = World.fromSave(cat, parseState(JSON.parse(JSON.stringify(back.toSave())))!);
    expect(again.machines.at(-1)).toMatchObject({ pick: rock(0), lent: true });
    expect(eraseOutline(again, { x: 12, y: 11 })).toMatchObject({ kind: "erased" });
    expect(again.outlines).toEqual([]);
    expect(again.toSave().outlines).toBeUndefined();
    expect(eraseOutline(again, { x: 12, y: 11 }).kind).toBe("none");
  });

  it("puts things far off with a pad, on the same tile wherever it moves and from its copy", () => {
    const w = fresh();
    const pad = add(w, "pad", 6, 6);
    pad.pick = rock(0);
    expect(aimArm(w, { x: 6, y: 6 }, { x: 40, y: 50 }).kind).toBe("aimed");
    w.setItem(7, 7, rock(0));
    const out: GameEvent[] = [];
    for (let i = 0; i < 60; i++) out.push(...step(w));
    expect(w.itemAt(40, 50)).toBe(rock(0));
    drag(w, { x: 6, y: 6 }, { x: 9, y: 8 });
    expect(pad.to).toEqual({ dx: 31, dy: 42 });
    expect(World.fromSave(cat, w.toSave()).machines[0]!.to).toEqual({ dx: 31, dy: 42 });
    stampSection(w, copySection(w, { x: 9, y: 8, w: 1, h: 1 })!, { x: 20, y: 20 });
    expect(add(w, "pad", 20, 20).to).toEqual({ dx: 20, dy: 30 });
    // Moved onto that tile, it has none.
    w.setItem(40, 50, -1);
    drag(w, { x: 9, y: 8 }, { x: 40, y: 50 });
    expect(pad.to).toBeNull();
    expect(sets(w, 0, rock(1))).toBe(true);
  });
});
