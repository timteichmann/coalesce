// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { PerfWindow } from "./perf.ts";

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
