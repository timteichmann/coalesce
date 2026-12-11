// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { Loop, STEP, type LoopHost } from "./loop.ts";

function harness(animating = () => false) {
  let pending: ((t: number) => void) | null = null;
  let clock = 0;
  let input = 0;
  const calls = { updates: 0, draws: 0 };
  const host: LoopHost = {
    update: () => void calls.updates++,
    draw: () => void calls.draws++,
    animating,
  };
  const loop = new Loop(host, {
    requestFrame: (cb) => ((pending = cb), 1),
    now: () => clock,
    lastInput: () => input,
  });
  const tick = (ms: number) => {
    clock += ms;
    const cb = pending;
    pending = null;
    cb?.(clock);
  };
  return { loop, calls, tick, input: () => (input = clock), hasPending: () => pending !== null };
}

describe("Loop", () => {
  it("runs fixed steps for the time that passed", () => {
    const h = harness();
    h.loop.start();
    h.tick(0);
    expect(h.calls.updates).toBe(1);
    h.tick(1000 * STEP * 3);
    expect(h.calls.updates).toBe(4);
    expect(h.calls.draws).toBe(2);
  });

  it("sleeps after the idle time when nothing animates, and wakes on demand", () => {
    const h = harness();
    h.loop.start();
    for (let i = 0; i < 200 && h.hasPending(); i++) h.tick(16);
    expect(h.loop.sleeping).toBe(true);
    const draws = h.calls.draws;
    h.input();
    h.loop.wake();
    h.tick(5000);
    expect(h.calls.draws).toBe(draws + 1);
    // A long sleep does not replay the missed time.
    expect(h.calls.updates).toBeLessThan(200);
  });

  it("stays awake while something animates", () => {
    const h = harness(() => true);
    h.loop.start();
    for (let i = 0; i < 300; i++) h.tick(16);
    expect(h.loop.sleeping).toBe(false);
  });

  it("skips refreshes under a frame cap", () => {
    const h = harness(() => true);
    h.loop.setMaxFps(60);
    h.loop.start();
    for (let i = 0; i < 120; i++) h.tick(1000 / 120);
    expect(h.calls.draws).toBeGreaterThanOrEqual(59);
    expect(h.calls.draws).toBeLessThanOrEqual(61);
  });
});

describe("Loop wake timer", () => {
  function timed(wakeIn: () => number) {
    let pending: ((t: number) => void) | null = null;
    const timers: { ms: number; cb: () => void; cancelled: boolean }[] = [];
    const loop = new Loop(
      { update: () => {}, draw: () => {}, animating: () => false, wakeIn },
      {
        requestFrame: (cb) => ((pending = cb), 1),
        now: () => 1e6,
        lastInput: () => 0,
        timer: (ms, cb) => {
          const t = { ms, cb, cancelled: false };
          timers.push(t);
          return () => void (t.cancelled = true);
        },
      },
    );
    const frame = () => {
      const cb = pending;
      pending = null;
      cb?.(1e6);
    };
    return { loop, timers, frame, hasPending: () => pending !== null };
  }

  it("sets a timer for the host's next motion when it sleeps, and wakes on it", () => {
    const h = timed(() => 2.5);
    h.loop.start();
    h.frame();
    expect(h.loop.sleeping).toBe(true);
    expect(h.timers.map((t) => t.ms)).toEqual([2500]);
    h.timers[0]!.cb();
    expect(h.hasPending()).toBe(true);
  });

  it("sets no timer when nothing will move", () => {
    const h = timed(() => Infinity);
    h.loop.start();
    h.frame();
    expect(h.loop.sleeping).toBe(true);
    expect(h.timers).toEqual([]);
  });

  it("cancels the timer when woken early", () => {
    const h = timed(() => 5);
    h.loop.start();
    h.frame();
    h.loop.wake();
    expect(h.timers[0]!.cancelled).toBe(true);
  });
});
