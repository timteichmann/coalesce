// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStorage } from "../engine/storage.ts";
import { IDLE_MS, SEGMENT, Stats, parseStatsCsv, statsCsv, summarize, type StatInput, type StatKind, type StatRow } from "./stats.ts";

const row = (kind: StatKind, more: Partial<StatInput> = {}): StatInput => ({ kind, item: "", level: -1, dist: 0, hold: 0, tick: 0, ...more });

describe("Stats", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("logs a session row on open and actions after it", async () => {
    let now = 1000;
    const s = await Stats.open(new MemoryStorage(), { now: () => now });
    now = 1500;
    s.note(row("spawn", { item: "pebble:0", level: 0, hold: 90 }));
    expect(s.rows.map((r) => [r.kind, r.at, r.run, r.session])).toEqual([
      ["session", 1000, 1, 1],
      ["spawn", 1500, 1, 1],
    ]);
  });

  it("survives a reload, counting sessions and keeping runs", async () => {
    const storage = new MemoryStorage();
    const a = await Stats.open(storage, { now: () => 1 });
    a.note(row("merge"));
    a.newRun();
    a.note(row("spawn"));
    await a.flush();
    const b = await Stats.open(storage, { now: () => 2 });
    expect(b.rows.map((r) => [r.kind, r.run, r.session])).toEqual([
      ["session", 1, 1],
      ["merge", 1, 1],
      ["session", 2, 1],
      ["spawn", 2, 1],
      ["session", 2, 2],
    ]);
  });

  it("saves after a pause and rewrites only the newest segment", async () => {
    const storage = new MemoryStorage();
    const s = await Stats.open(storage, { now: () => 0 });
    for (let i = 0; i < SEGMENT + 5; i++) s.note(row("spawn"));
    const set = vi.spyOn(storage, "set");
    await vi.advanceTimersByTimeAsync(2000);
    expect(set.mock.calls.map((c) => c[0])).toEqual(["stats.0", "stats.1", "stats"]);
    set.mockClear();
    s.note(row("move"));
    await s.flush();
    expect(set.mock.calls.map((c) => c[0])).toEqual(["stats.1", "stats"]);
    expect((await Stats.open(storage)).rows.length).toBe(SEGMENT + 8);
  });

  it("drops a damaged log instead of failing", async () => {
    const storage = new MemoryStorage();
    await storage.set("stats", '{"run":3,"session":4,"segments":2}');
    await storage.set("stats.0", "not json");
    const s = await Stats.open(storage, { now: () => 5 });
    expect(s.rows.map((r) => [r.kind, r.run, r.session])).toEqual([["session", 3, 5]]);
  });

  it("clears everything", async () => {
    const storage = new MemoryStorage();
    const s = await Stats.open(storage, { now: () => 0 });
    s.note(row("spawn"));
    await s.flush();
    await s.clear();
    expect(s.rows).toEqual([]);
    expect((await Stats.open(storage)).rows.length).toBe(1);
    expect(await storage.keys()).toEqual(["stats"]);
  });
});

function rows(list: [number, StatKind, Partial<StatRow>?][]): StatRow[] {
  return list.map(([at, kind, more]) => ({ run: 1, session: 1, at, kind, item: "", level: -1, dist: 0, hold: 0, tick: 0, ...more }));
}

describe("summarize", () => {
  it("counts play time without breaks and takes medians", () => {
    const log = rows([
      [0, "session"],
      [1000, "spawn"],
      [2000, "spawn"],
      [5000, "merge", { hold: 400, dist: 2 }],
      [5000 + IDLE_MS + 1, "spawn"], // after a break: no gap counted
      [5000 + IDLE_MS + 2001, "recipe", { hold: 600, dist: 1 }],
      [5000 + IDLE_MS + 2001, "era"],
    ]);
    const s = summarize(log, 1);
    expect(s.activeMs).toBe(5000 + 2000);
    expect(s.sessions).toBe(1);
    expect(s.merges).toBe(2);
    expect(s.taps).toBe(3);
    expect(s.mergeGap).toBe(2500);
    expect(s.tapGap).toBe(1000);
    expect(s.mergeHold).toBe(500);
    expect(s.mergeDist).toBe(1.5);
    expect(s.eras).toEqual([7000]);
  });

  it("counts no gap across sessions and keeps runs apart", () => {
    const log = [...rows([[0, "session"], [1000, "spawn"]]), ...rows([[1500, "session"], [2000, "spawn"]]).map((r) => ({ ...r, session: 2 })), ...rows([[2100, "spawn"]]).map((r) => ({ ...r, run: 2 }))];
    const s = summarize(log, 1);
    expect(s.activeMs).toBe(1000 + 500);
    expect(s.sessions).toBe(2);
    expect(s.taps).toBe(2);
  });
});

describe("statsCsv", () => {
  it("writes one line per row with run time and active time", () => {
    const csv = statsCsv(rows([[0, "session"], [1000, "spawn", { item: "a,b" }], [1000 + IDLE_MS + 1, "merge"]]));
    expect(csv.split("\n")).toEqual([
      "run,session,time,ms,kind,item,level,dist,hold_ms,tick,active_ms",
      "1,1,1970-01-01T00:00:00.000Z,0,session,,-1,0,0,0,0",
      '1,1,1970-01-01T00:00:01.000Z,1000,spawn,"a,b",-1,0,0,0,1000',
      "1,1,1970-01-01T00:00:31.001Z,31001,merge,,-1,0,0,0,1000",
      "",
    ]);
  });

  it("reads back what it writes", () => {
    const back: StatRow[] = [
      { run: 1, session: 1, at: 1000, kind: "session", item: "", level: -1, dist: 0, hold: 0, tick: 0 },
      { run: 1, session: 1, at: 2500, kind: "merge", item: 'odd, "name"', level: 2, dist: 1.4, hold: 350, tick: 30 },
    ];
    expect(parseStatsCsv(statsCsv(back))).toEqual(back);
  });
});
