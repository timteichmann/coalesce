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

  it("tells the host what woke it", () => {
    const woke: string[] = [];
    let pending: ((t: number) => void) | null = null;
    let fire: (() => void) | null = null;
    const loop = new Loop(
      { update: () => {}, draw: () => {}, animating: () => false, wakeIn: () => 1, woke: (c) => void woke.push(c) },
      { requestFrame: (cb) => ((pending = cb), 1), now: () => 1e6, lastInput: () => 0, timer: (_ms, cb) => ((fire = cb), () => {}) },
    );
    const frame = () => {
      const cb = pending;
      pending = null;
      cb?.(1e6);
    };
    loop.start();
    frame();
    fire!();
    frame();
    loop.wake("input");
    frame();
    loop.wake();
    frame();
    expect(woke).toEqual(["timer", "input", "other"]);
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

describe("Loop time asleep", () => {
  function host() {
    let pending: ((t: number) => void) | null = null;
    let clock = 0;
    const resumed: number[] = [];
    const loop = new Loop(
      { update: () => {}, draw: () => {}, animating: () => false, resumed: (s) => void resumed.push(s) },
      { requestFrame: (cb) => ((pending = cb), 1), now: () => clock, lastInput: () => -1e9 },
    );
    const at = (ms: number) => (clock = ms);
    const frame = () => {
      const cb = pending;
      pending = null;
      cb?.(clock);
    };
    return { loop, resumed, at, frame };
  }

  it("passes the time asleep, less the step the next frame runs, to the host", () => {
    const h = host();
    h.loop.start();
    h.frame();
    expect(h.loop.sleeping).toBe(true);
    h.at(5000);
    h.loop.wake();
    h.frame();
    expect(h.resumed).toHaveLength(1);
    expect(h.resumed[0]).toBeCloseTo(5 - STEP, 9);
  });

  it("leaves out the time the page was hidden", () => {
    const h = host();
    h.loop.start();
    h.frame();
    h.at(1000);
    h.loop.setHidden(true);
    h.at(61000);
    h.loop.setHidden(false);
    h.at(63000);
    h.loop.wake();
    h.frame();
    expect(h.resumed[0]).toBeCloseTo(3 - STEP, 9);
  });

  it("counts nothing after a wake while hidden that runs once the page is back", () => {
    const h = host();
    h.loop.start();
    h.frame();
    h.at(2000);
    h.loop.setHidden(true);
    h.loop.wake();
    h.at(90000);
    h.loop.setHidden(false);
    h.frame();
    expect(h.resumed[0]).toBeCloseTo(2 - STEP, 9);
  });

  it("reports nothing after a restart", () => {
    const h = host();
    h.loop.start();
    h.frame();
    h.loop.stop();
    h.at(5000);
    h.loop.start();
    h.frame();
    expect(h.resumed).toEqual([]);
  });
});
