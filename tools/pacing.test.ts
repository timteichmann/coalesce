// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { statsCsv, type StatRow } from "../src/core/stats.ts";
import { compile } from "../src/game/catalog.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { TEST_ERAS } from "../src/game/fixture.test-content.ts";
import { DEFAULT_PACE, handSeconds, hms, machineWork, parseStatsCsv, simulate, usefulItems } from "./pacing.ts";

const cat = compile(TEST_ERAS);
const id = (k: string) => cat.itemId(k)!;

describe("usefulItems", () => {
  it("marks what leads to the goal, through levels, recipes and useful spawners", () => {
    const useful = usefulItems(cat, id("tool:2"));
    const yes = (k: string) => useful[id(k)] === 1;
    // tool:2 ← tool:1 ← tool:0 ← rock:1 + wood:1 ← rock:0, wood:0.
    for (const k of ["tool:2", "tool:1", "tool:0", "rock:1", "wood:1", "rock:0", "wood:0"]) expect(yes(k)).toBe(true);
    // The quarry spawns rock:1, so its inputs count: rock:3 (and below) and tool:0;
    // a heap (two top rocks) drops rock:0, so every rock counts.
    expect(yes("rock:3")).toBe(true);
    expect(yes("rock:6")).toBe(true);
    expect(yes("wood:2")).toBe(false);
    expect(yes("clay:0")).toBe(false);
  });
});

describe("handSeconds", () => {
  it("prices a drop as a tap, a merge as two of the level below and a merge, a recipe by its inputs", () => {
    const hand = handSeconds(cat, DEFAULT_PACE);
    const { tap, merge } = DEFAULT_PACE;
    expect(hand[id("rock:0")]).toBeCloseTo(tap);
    expect(hand[id("rock:2")]).toBeCloseTo(4 * tap + 3 * merge);
    expect(hand[id("tool:0")]).toBeCloseTo(hand[id("rock:1")]! + hand[id("wood:1")]! + merge);
  });
});

/** Eras whose machines are balanced to the rule below; the others follow. */
const BALANCED = ["iron"];

describe("machines", () => {
  // A machine pulls its weight when it does more than the merges a player
  // would make anyway: its output takes a quarter more hand play than its inputs.
  it("save hand play: each run's output takes at least 1.25 times its inputs' to make by hand", () => {
    const game = gameCatalog();
    const hand = handSeconds(game, DEFAULT_PACE);
    const weak: string[] = [];
    game.machines.forEach((k, kind) => {
      if (!BALANCED.includes(game.eras[k.era]!.id) || k.inputs.length === 0 || k.workbench || k.store > 0 || k.cart > 0 || k.belt) return;
      const inputs = hand[k.output]! - machineWork(game, hand, kind, k.output);
      if (hand[k.output]! < 1.25 * inputs) weak.push(`${k.key} ×${(hand[k.output]! / inputs).toFixed(2)}`);
    });
    expect(weak).toEqual([]);
  });
});

describe("simulate", () => {
  it("reaches the goal, the same way for the same seed", () => {
    const opts = { pace: DEFAULT_PACE, seed: 3, maxSeconds: 3600 };
    const a = simulate(cat, opts);
    expect(a.goalAt).not.toBeNull();
    expect(a.firstAt[id("tool:2")]).toBe(a.goalAt);
    expect(a.counts.taps).toBeGreaterThan(0);
    expect(simulate(cat, opts)).toEqual(a);
  });

  it("takes longer when people are slower", () => {
    const fast = simulate(cat, { pace: DEFAULT_PACE, seed: 1, maxSeconds: 3600 });
    const slow = simulate(cat, { pace: { ...DEFAULT_PACE, tap: 3, merge: 6 }, seed: 1, maxSeconds: 3600 });
    expect(slow.goalAt!).toBeGreaterThan(fast.goalAt!);
  });

  it("buys a useful machine when it may and feeds it; not when told not to", () => {
    // With free quarries (a plan only) it has surplus to sell for machines on the way to tool:4; it leaves producers be.
    // Without the heap: top rocks would make one, so it would keep every rock.
    const [one, ...rest] = TEST_ERAS;
    const spawners = one!.spawners.filter((s) => s.id !== "heap").map((s) => (s.plan ? { ...s, price: 0 } : s));
    const free = compile([{ ...one!, spawners, goal: "tool:4" }, ...rest]);
    const opts = { pace: DEFAULT_PACE, seed: 2, maxSeconds: 3600 };
    const r = simulate(free, opts);
    expect(r.machines.map((m) => m.key)).toContain("press");
    expect(r.machines.map((m) => m.key)).not.toContain("digger");
    expect(r.counts.feeds).toBeGreaterThan(0);
    const off = simulate(free, { ...opts, machines: "off" });
    expect(off.machines).toEqual([]);
    expect(off.counts.made).toBe(0);
  });

  it("plays on into the next era up to the one asked for", () => {
    const game = gameCatalog();
    // Without improved spawners, which don't pay off within an era yet.
    const r = simulate(game, { pace: DEFAULT_PACE, seed: 1, maxSeconds: 4 * 3600, untilEra: 1, machines: "off", spawnersPerKind: 0 });
    expect(r.eraGoals[0]).not.toBeNull();
    expect(r.goalAt).toBe(r.eraGoals[1]);
    expect(r.goalAt!).toBeGreaterThan(r.eraGoals[0]!);
  });

  it("stops at the time limit", () => {
    const r = simulate(cat, { pace: DEFAULT_PACE, seed: 1, maxSeconds: 10 });
    expect(r.goalAt).toBeNull();
    expect(r.seconds).toBeGreaterThanOrEqual(10);
  });
});

describe("parseStatsCsv", () => {
  it("reads back what the game exports", () => {
    const rows: StatRow[] = [
      { run: 1, session: 1, at: 1000, kind: "session", item: "", level: -1, dist: 0, hold: 0, tick: 0 },
      { run: 1, session: 1, at: 2500, kind: "merge", item: 'odd, "name"', level: 2, dist: 1.4, hold: 350, tick: 30 },
    ];
    expect(parseStatsCsv(statsCsv(rows))).toEqual(rows);
  });
});

describe("hms", () => {
  it("formats game seconds", () => expect(hms(3725.4)).toBe("1:02:05"));
});
