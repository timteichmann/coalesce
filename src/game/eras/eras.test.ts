// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Checks on the real content: it compiles, and every item, spawner and
// machine can be reached in play from the start spawners, era by era.

import { describe, expect, it } from "vitest";
import { newState } from "../../core/state.ts";
import { LEVELS } from "../content.ts";
import type { StructureRef } from "../catalog.ts";
import { PACE } from "../budget.ts";
import { fullCost, relevance } from "../relevance.ts";
import { aimArm, drag, hintEra, hintables, step } from "../rules.ts";
import { MAP, World } from "../world.ts";
import { gameCatalog, ERAS } from "./index.ts";

describe("eras", () => {
  const cat = gameCatalog();

  it("compile", () => {
    // Blueprints come after the chains' items.
    const plans = ERAS.reduce((n, e) => n + (e.blueprints ?? []).length, 0);
    expect(cat.key.length).toBe(ERAS.reduce((n, e) => n + e.chains.length * LEVELS, 0) + plans);
  });

  it("make every machine but an energy store, a pole or a belt need energy", () => {
    expect(cat.machines.filter((m) => m.store === 0 && !m.belt && !m.pole && m.energy <= 0).map((m) => m.key)).toEqual([]);
    expect(cat.machines.some((m) => m.store > 0)).toBe(true);
  });

  it("have no producers: a machine that makes something takes inputs (spawners are tapped, or fed to machines)", () => {
    expect(cat.machines.filter((m) => m.output >= 0 && m.inputs.length === 0).map((m) => m.key)).toEqual([]);
  });

  it("keep era-only chains (no line) to three per era at most", () => {
    const eraOnly = cat.eras.map((_, e) => cat.chains.filter((c) => c.era === e && !c.line).length);
    expect(eraOnly.every((n) => n <= 3)).toBe(true);
  });

  it("use every chain of a line in a later era (but the last era's, for now)", () => {
    // Fuel burns in every later era; everything else needs a later era's use (see relevance).
    const rel = relevance(cat);
    const last = cat.eras.length - 1;
    const dead = cat.chains.flatMap((c, i) => (c.line && c.era < last && cat.fuel[c.first]! <= 0 && !rel[i]!.some((e) => e > c.era) ? [cat.key[c.first]!] : []));
    expect(dead).toEqual([]);
  });

  it("start every chain without a spawner of its own from level 1 items by hand", () => {
    // So a machine made for it, taking level 0 straight from spawners, halves the work.
    // An item of the chain itself may go in (fire:0 with fibre makes fire:1).
    const low = cat.recipes.filter((r) => cat.chain[r.out.item]! >= 0 && [r.a, r.b].some((i) => cat.level[i] === 0 && cat.chain[i] !== cat.chain[r.out.item]));
    expect(low.map((r) => r.key)).toEqual([]);
  });

  it("put every chain in one of three classes", () => {
    // 1. A spawner made without a plan drops it often.
    // 2. One drops it rarely or not at all, and an improved spawner (made from a
    //    spawner and a plan) drops it often.
    // 3. Nothing drops it at first: level 0 is merged by hand from level 1 items,
    //    and by the next era a spawner drops it often or a machine makes it from
    //    level 0 drops.
    const OFTEN = 0.3;
    const improved = new Set(cat.upgrades.filter((u) => u.on.type === "spawner" && u.out.type === "spawner").map((u) => u.out.kind));
    const rate = (sp: (typeof cat.spawners)[number], c: number): number =>
      sp.items.reduce((sum, item, i) => sum + (cat.chain[item] === c ? sp.cumulative[i]! - (sp.cumulative[i - 1] ?? 0) : 0), 0);
    const classOf = (c: number): number => {
      const { era, first } = cat.chains[c]!;
      if (cat.recipes.some((r) => r.out.item === first)) {
        const spawned = cat.spawners.some((sp) => sp.era <= era + 1 && rate(sp, c) >= OFTEN);
        const machined = cat.machines.some((m) => m.era <= era + 1 && m.output === first);
        return spawned || machined ? 3 : 0;
      }
      // A spawner made from the chain's own items (the Bramble) comes after it.
      const ownMade = (k: number): boolean => cat.builds.some((b) => b.out.type === "spawner" && b.out.kind === k && cat.chain[b.a] === c && cat.chain[b.b] === c);
      const basic = Math.max(0, ...cat.spawners.filter((sp, k) => !improved.has(k) && (sp.start || !ownMade(k))).map((sp) => rate(sp, c)));
      if (basic >= OFTEN) return 1;
      return cat.spawners.some((sp, k) => improved.has(k) && rate(sp, c) >= OFTEN) ? 2 : 0;
    };
    const none = cat.chains.filter((_, i) => classOf(i) === 0).map((c) => cat.key[c.first]!.split(":")[0]);
    // To do: machines for the Digital age's recipe chains in the Space age.
    expect(none).toEqual(["circuit", "computer", "drone"]);
  });

  it("let everything on the power grid reach as far as a Boiler", () => {
    const boiler = cat.machines[cat.machineId("boiler")!]!.reach;
    expect(cat.machines.filter((m) => m.link > 0).map((m) => [m.key, m.reach])).toEqual(["generator", "powerpole", "battery", "powerstation", "reactor"].map((k) => [k, boiler]));
  });

  it("lock no machine made by merging: it is there whenever its items are", () => {
    expect(cat.machines.filter((m) => m.made && m.unlock >= 0).map((m) => m.key)).toEqual([]);
  });

  it("make every machine save hand play: its output takes at least 1.25 times its inputs' to make by hand", () => {
    // An input some spawner of the machine's era or before drops is a tap; the rest, and the
    // output, cost what they take by hand (see fullCost), merges and taps.
    const hand = (id: number, era: number): number => {
      if (cat.spawners.some((s) => s.era <= era && s.items.includes(id))) return PACE.tap;
      const c = fullCost(cat, { item: id });
      return c.merges * PACE.merge + [...c.drops.values()].reduce((a, b) => a + b, 0) * PACE.tap;
    };
    const weak = cat.machines.filter((m) => {
      if (m.output < 0 || m.inputs.length === 0) return false;
      const inputs = m.inputs.reduce((s, x, i) => s + hand(x, m.era) * m.counts[i]!, 0);
      return hand(m.output, -1) < 1.25 * inputs;
    });
    expect(weak.map((m) => m.key)).toEqual([]);
  });

  it("make a machine of an item's own better at it than a Workbench", () => {
    // Faster, for no more energy, and from level 0 where the Workbench takes a recipe's level 1 items.
    const bench = cat.machines.find((m) => m.makes === "recipe")!;
    const worse = cat.machines.filter((m) => m.output >= 0 && cat.recipes.some((r) => r.out.item === m.output) && (m.workTicks >= bench.workTicks || m.energy > bench.energy));
    expect(worse.map((m) => m.key)).toEqual([]);
  });

  it("open an era by making its own new machine at the end of the one before", () => {
    const w = World.fromSave(cat, newState(1));
    const camp = cat.machineId("camp")!;
    const fire = cat.eras.findIndex((e) => e.id === "fire");
    w.era = fire;
    const c = { x: MAP / 2 + 2, y: MAP / 2 + 3 };
    w.addMachine(camp, c.x, c.y);
    const drop = (item: string) => {
      const from = { x: c.x + 1, y: c.y };
      w.setItem(from.x, from.y, cat.itemId(item)!);
      return drag(w, from, c);
    };
    // Fire & Clay: a great bell on a camp makes the Bronze furnace, which opens Bronze.
    expect(drop("bronze:6")).toMatchObject({ kind: "assembled", key: "machine:furnace", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("bronze");
    // Bronze: a shield on it makes the Forge, on a tile of Iron's paving laid for it; that opens Iron.
    expect(w.groundAt(c.x, c.y)).toBe(-1);
    expect(drop("arms:5")).toMatchObject({ kind: "assembled", key: "machine:forge", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("iron");
    expect(w.groundAt(c.x, c.y)).toBe(w.era);
    // Iron: a pulley block on a warehouse makes the Hopper, which opens Classical.
    const box = { x: c.x - 3, y: c.y };
    w.addContainer(cat.containerId("warehouse")!, box.x, box.y);
    w.setItem(box.x + 1, box.y, cat.itemId("rollers:3")!);
    expect(drag(w, { x: box.x + 1, y: box.y }, box)).toMatchObject({ kind: "assembled", key: "container:hopper", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("classical");
    // Classical: a gearbox on a Forge makes the Double forge, which opens the Medieval age.
    expect(drop("gears:4")).toMatchObject({ kind: "assembled", key: "machine:doubleforge", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("medieval");
    // Medieval: a cauldron on a camp makes the Boiler, on paving, which opens the Steam age.
    const boiler = { x: c.x + 1, y: c.y - 1 };
    w.addMachine(camp, boiler.x, boiler.y);
    w.ground[boiler.y * MAP + boiler.x] = cat.eras.findIndex((e) => e.id === "iron") + 1;
    w.setItem(boiler.x, boiler.y + 1, cat.itemId("plate:6")!);
    expect(drag(w, { x: boiler.x, y: boiler.y + 1 }, boiler)).toMatchObject({ kind: "assembled", key: "machine:boiler", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("steam");
    // Steam: a steam cylinder on it makes the Generator, which opens the Electric age.
    w.setItem(boiler.x, boiler.y + 1, cat.itemId("piston:3")!);
    expect(drag(w, { x: boiler.x, y: boiler.y + 1 }, boiler)).toMatchObject({ kind: "assembled", key: "machine:generator", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("electric");
    // Electric: a power drill on a Workbench, on paving, makes the Assembler, which opens the Industrial age.
    const bench = { x: c.x, y: c.y - 2 };
    w.ground[bench.y * MAP + bench.x] = cat.eras.findIndex((e) => e.id === "iron") + 1;
    w.addMachine(cat.machineId("workbench")!, bench.x, bench.y);
    w.setItem(bench.x, bench.y - 1, cat.itemId("motor:4")!);
    expect(drag(w, { x: bench.x, y: bench.y - 1 }, bench)).toMatchObject({ kind: "assembled", key: "machine:assembler", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("industrial");
    // Industrial: a control panel on it makes the Robot arm, which opens the Digital age.
    w.setItem(bench.x, bench.y - 1, cat.itemId("control:4")!);
    expect(drag(w, { x: bench.x, y: bench.y - 1 }, bench)).toMatchObject({ kind: "assembled", key: "machine:robotarm", newEra: true });
    expect(cat.eras[w.era]!.id).toBe("digital");
    // Digital: a laptop on it makes the Launch pad, the end of the content for now.
    w.setItem(bench.x, bench.y - 1, cat.itemId("computer:3")!);
    expect(drag(w, { x: bench.x, y: bench.y - 1 }, bench)).toMatchObject({ kind: "assembled", key: "machine:launchpad" });
  });

  it("hint every era's goal with that era's recipes", () => {
    const w = World.fromSave(cat, newState(1));
    cat.eras.forEach((_, era) => {
      const g = cat.goalBuild[era];
      if (!g) return;
      const r = hintables(w).find((h) => "type" in h.out && h.out.type === g.type && h.out.kind === g.kind);
      expect(r && hintEra(r), cat.eras[era]!.id).toBe(era);
    });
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
      // A structure made by merging: from two items reached, or from an item reached dropped on a structure that can be made.
      const makeable = (ref: StructureRef): boolean => {
        if (ref.type === "spawner" && spawners.has(ref.kind)) return true;
        const same = (o: StructureRef) => o.type === ref.type && o.kind === ref.kind;
        if (cat.builds.some((b) => same(b.out) && items.has(b.a) && items.has(b.b))) return true;
        return cat.upgrades.some((u) => same(u.out) && items.has(u.item) && makeable(u.on));
      };
      // Making an era's goal (an item, or a structure made by merging) opens the next one, with its start spawners.
      const goalMade = (era: number) => {
        const g = cat.goalBuild[era];
        if (!g) return cat.goal[era]! >= 0 && items.has(cat.goal[era]!);
        return makeable(g);
      };
      cat.goal.forEach((_, era) => {
        if (!goalMade(era) || era + 1 >= cat.eras.length) return;
        for (const s of [...cat.starts[era + 1]!, cat.fromGoal[era + 1]!]) {
          if (s >= 0 && !spawners.has(s)) {
            spawners.add(s);
            changed = true;
          }
        }
      });
      for (const s of spawners) for (const it of cat.spawners[s]!.items) add(it);
      // Spawners made by merging: from two items, or from a spawner and an item dropped on it.
      const raise = (kind: number) => {
        if (spawners.has(kind)) return;
        spawners.add(kind);
        changed = true;
      };
      for (const b of cat.builds) if (b.out.type === "spawner" && items.has(b.a) && items.has(b.b)) raise(b.out.kind);
      for (const u of cat.upgrades) if (u.out.type === "spawner" && u.on.type === "spawner" && spawners.has(u.on.kind) && items.has(u.item)) raise(u.out.kind);
      // An open machine makes its output from what it uses.
      for (const m of cat.machines) {
        const open = m.unlock >= 0 ? items.has(m.unlock) : cat.starts[m.era]!.some((s) => spawners.has(s));
        if (!open || m.inputs.some((i) => !items.has(i))) continue;
        if (m.output >= 0) add(m.output);
      }
      const have = [...items];
      for (const a of have) {
        const up = cat.merge(a, a);
        if (up) add(up.item);
        for (const b of have) {
          const r = a === b ? null : cat.merge(a, b);
          if (!r) continue;
          add(r.item);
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

  it("run the Iron Age's first chain on its own, into a warehouse", () => {
    // P B H   Ore pit, Bloomery on paving, Warehouse for the steel
    // . C     a camp
    const id = (k: string) => cat.itemId(k)!;
    const kind = (k: string) => cat.machineId(k)!;
    const w = World.fromSave(cat, newState(1));
    w.era = cat.eras.findIndex((e) => e.id === "iron");
    for (const k of ["iron:0", "iron:1", "ash:0", "ash:1", "steel:0", "steel:1"]) w.discover(id(k));
    const x = MAP / 2 - 4, y = MAP / 2 + 1; // clear of the start spawners
    w.ground[y * MAP + x + 1] = w.era + 1;
    w.addSpawner(cat.spawners.findIndex((s) => s.key === "orepit"), x, y, 8, 0);
    w.addMachine(kind("bloomery"), x + 1, y);
    w.machines[w.addMachine(kind("camp"), x + 1, y + 1)]!.energy = 10_000;
    const box = w.addContainer(cat.containers.findIndex((c) => c.key === "warehouse"), x + 2, y);
    let steel = 0;
    for (let t = 0; t < 5 * 60 * 20; t++) for (const e of step(w)) if (e.kind === "made" && e.item === id("steel:0")) steel++;
    // One pit feeds about eight runs a minute, and the steel goes into the warehouse.
    expect(steel).toBeGreaterThanOrEqual(30);
    expect(w.containers[box]!.held[0]?.count ?? 0).toBe(steel);
  });

  it("run the Steam Age's Boiler on coal brought over a bridge, for a Rolling mill two tiles off", () => {
    // P > + > B . M   Coal pit, fast belts and a bridge, Boiler, and a tile further on the Rolling mill
    const id = (k: string) => cat.itemId(k)!;
    const kind = (k: string) => cat.machineId(k)!;
    const w = World.fromSave(cat, newState(1));
    w.era = cat.eras.findIndex((e) => e.id === "steam");
    for (const k of ["coal:0", "plate:0", "plate:1"]) w.discover(id(k));
    const x = MAP / 2 - 4, y = MAP / 2 + 1; // clear of the start spawners
    w.addSpawner(cat.spawnerId("coalpit")!, x, y, 8, 0);
    for (const dx of [1, 3]) w.machines[w.addMachine(kind("fastbelt"), x + dx, y)]!.dir = 1;
    w.addMachine(kind("bridge"), x + 2, y);
    const boiler = w.machines[w.addMachine(kind("boiler"), x + 4, y)]!;
    const mill = w.machines[w.addMachine(kind("rollingmill"), x + 6, y)]!;
    mill.buffer = [1, 1];
    let plate = 0;
    for (let t = 0; t < 60 * 20; t++) for (const e of step(w)) if (e.kind === "made" && e.item === id("plate:0")) plate++;
    expect(plate).toBe(1);
    expect(boiler.energy).toBeGreaterThan(100);
  });

  it("run the Electric Age's Rail works on a Generator nine tiles off, and an Assembler that makes wire from spawner drops", () => {
    // G . . . . P . . . . P   Generator, two poles five tiles apart, and by the second the machines
    const id = (k: string) => cat.itemId(k)!;
    const w = World.fromSave(cat, newState(1));
    w.era = cat.eras.findIndex((e) => e.id === "electric");
    w.plots.fill(1);
    const x = MAP / 2 - 6, y = MAP / 2 - 5; // clear of the start spawners
    const put = (k: string, dx: number, dy: number) => w.machines[w.addMachine(cat.machineId(k)!, x + dx, y + dy)]!;
    const generator = put("generator", 0, 0);
    generator.energy = 400;
    put("powerpole", 5, 0);
    put("powerpole", 10, 0);
    const rails = put("railworks", 9, 1);
    rails.buffer = [1, 1];
    const assembler = put("assembler", 11, 1);
    w.recipes.add(cat.recipes.find((r) => r.out.item === id("wire:0"))!.key);
    w.setItem(x + 11, y + 2, id("wire:0"));
    drag(w, { x: x + 11, y: y + 2 }, { x: x + 11, y: y + 1 });
    // Four bog ore and two latex drops merge up to crushed ore and a rubber ball.
    expect([assembler.inputs, assembler.counts]).toEqual([[id("ore:0"), id("rubber:0")], [4, 2]]);
    assembler.buffer = [4, 2];
    const made: number[] = [];
    for (let t = 0; t < 8 * 20; t++) for (const e of step(w)) if (e.kind === "made") made.push(e.item);
    expect(made).toEqual([id("rail:0"), id("wire:0")]);
    expect(generator.energy).toBe(400 - 1 - 6);
  });

  it("run the Industrial Age's Wire mill and Robot arm on a Power station fed with oil through an Air tube", () => {
    // O > r r > S . W   Oil well, a tube under two rocks, Power station, Wire mill
    // . . . . . . A . B Robot arm, putting the wire into a warehouse
    const id = (k: string) => cat.itemId(k)!;
    const w = World.fromSave(cat, newState(1));
    w.era = cat.eras.findIndex((e) => e.id === "industrial");
    w.plots.fill(1);
    const x = MAP / 2 - 4, y = MAP / 2 + 3; // clear of the start spawners
    const put = (k: string, dx: number, dy: number, dir = 0) => Object.assign(w.machines[w.addMachine(cat.machineId(k)!, x + dx, y + dy)]!, { dir });
    w.addSpawner(cat.spawnerId("oilwell")!, x, y, 8, 0);
    put("airtube", 1, 0, 1);
    for (const dx of [2, 3]) w.setItem(x + dx, y, id("stone:0"));
    put("airtube", 4, 0, 1);
    const station = put("powerstation", 5, 0);
    const mill = put("wiremill", 7, 0);
    mill.buffer = [2, 2];
    const arm = put("robotarm", 6, 1);
    arm.pick = id("wire:0");
    expect(aimArm(w, { x: x + 6, y: y + 1 }, { x: x + 8, y: y + 1 }).kind).toBe("aimed");
    const box = w.addContainer(cat.containerId("warehouse")!, x + 8, y + 1);
    for (let t = 0; t < 60 * 20; t++) step(w);
    expect(w.containers[box]!.held).toEqual([{ item: id("wire:0"), count: 2 }]);
    expect(station.energy).toBeGreaterThan(200);
    expect([w.itemAt(x + 2, y), w.itemAt(x + 3, y)]).toEqual([id("stone:0"), id("stone:0")]);
  });

  it("run the Digital Age's Plastics works on a Reactor, a Launch pad sending the plastic across the land", () => {
    // U > R . W   Uranium mine, belt, Reactor, Plastics works
    // . . . P .   Launch pad; its warehouse is in the far corner
    const id = (k: string) => cat.itemId(k)!;
    const w = World.fromSave(cat, newState(1));
    w.era = cat.eras.findIndex((e) => e.id === "digital");
    w.plots.fill(1);
    const x = MAP / 2 - 4, y = MAP / 2 + 3; // clear of the start spawners
    const put = (k: string, dx: number, dy: number, dir = 0) => Object.assign(w.machines[w.addMachine(cat.machineId(k)!, x + dx, y + dy)]!, { dir });
    w.addSpawner(cat.spawnerId("uraniummine")!, x, y, 8, 0);
    put("belt", 1, 0, 1);
    const reactor = put("reactor", 2, 0);
    put("plasticsworks", 4, 0).buffer = [2, 2];
    put("launchpad", 3, 1).pick = id("plastic:0");
    expect(aimArm(w, { x: x + 3, y: y + 1 }, { x: 1, y: 1 }).kind).toBe("aimed");
    const box = w.addContainer(cat.containerId("warehouse")!, 1, 1);
    for (let t = 0; t < 60 * 20; t++) step(w);
    expect(w.containers[box]!.held).toEqual([{ item: id("plastic:0"), count: 2 }]);
    expect(reactor.energy).toBeGreaterThan(200);
  });
});
