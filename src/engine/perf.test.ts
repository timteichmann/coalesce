// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { JANK_MS, PerfLog, PerfWindow, logRow } from "./perf.ts";

describe("PerfWindow", () => {
  it("summarises frames, gaps, input delay and timer lateness", () => {
    const w = new PerfWindow();
    w.frameStart(0);
    w.frameWork(2);
    w.input(10);
    w.input(12);
    w.frameStart(16);
    w.frameWork(4);
    w.frameStart(50);
    w.frameWork(3);
    w.timerLate(7);
    const s = w.take(0.5);
    expect(s.fps).toBe(6);
    expect(s.gapMax).toBe(34);
    expect(s.workAvg).toBe(3);
    expect(s.workMax).toBe(4);
    expect(s.inputMax).toBe(6);
    expect(s.lateMax).toBe(7);
    expect(w.take(0.5).fps).toBe(0);
  });

  it("does not count a sleep as a frame gap", () => {
    const w = new PerfWindow();
    w.frameStart(0);
    w.resetGap();
    w.frameStart(5000);
    expect(w.take(1).gapMax).toBe(0);
  });
});

describe("PerfWindow sections and janks", () => {
  it("sums a section per frame and averages over all frames", () => {
    const w = new PerfWindow();
    w.frameStart(0);
    w.section("draw", 2);
    w.section("draw", 1);
    w.frameWork(4);
    w.frameStart(16);
    w.frameWork(1);
    const s = w.take(1);
    expect(s.sections.get("draw")).toEqual({ avg: 1.5, max: 3 });
    // A later window keeps the section, at zero.
    expect(w.take(1).sections.get("draw")).toEqual({ avg: 0, max: 0 });
  });

  it("counts gaps above JANK_MS as janks", () => {
    const w = new PerfWindow();
    w.frameStart(0);
    w.frameStart(16);
    w.frameStart(16 + JANK_MS + 1);
    w.frameStart(100);
    expect(w.take(1).janks).toBe(2);
  });
});

describe("PerfLog", () => {
  it("writes CSV with comments, union columns and blanks", () => {
    const log = new PerfLog(10);
    log.add({ t_s: 5, fps: 59.5 });
    log.add({ t_s: 10, fps: 60, bake_avg_ms: 1.25 });
    expect(log.csv(["v1", "a\nb"])).toBe("# v1\n# a b\nt_s,fps,bake_avg_ms\n5,59.5,\n10,60,1.25\n");
  });

  it("drops the oldest rows past its limit and says so", () => {
    const log = new PerfLog(2);
    for (let i = 0; i < 5; i++) log.add({ i });
    expect(log.rows.map((r) => r["i"])).toEqual([3, 4]);
    expect(log.csv()).toBe("# 3 oldest rows dropped\ni\n3\n4\n");
  });

  it("turns a window into a row with sections and gauges", () => {
    const w = new PerfWindow();
    w.frameStart(0);
    w.section("ground", 2);
    w.frameWork(3);
    const row = logRow(5, w.take(1), { frames: 1, presented: 1, sleeps: 0 }, { items: 7 });
    expect(row).toMatchObject({ t_s: 5, fps: 1, work_avg_ms: 3, ground_avg_ms: 2, ground_max_ms: 2, items: 7, drawn: 1 });
  });
});
