// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { TAP_SLOP } from "./input.ts";
import { FRICTION, ListPress, Scroller, WHEEL_STEP } from "./scroller.ts";

function setup(content = 1000, view = 100) {
  const clock = { t: 0 };
  const s = new Scroller(() => clock.t);
  s.setRange(content, view);
  return { s, clock };
}

/** Runs glides to their end in 60 Hz steps. */
function settle(s: Scroller): void {
  for (let i = 0; i < 600 && s.busy; i++) s.update(1 / 60);
}

describe("Scroller", () => {
  it("follows the finger and stays in range", () => {
    const { s } = setup();
    s.grab(50);
    s.drag(20);
    expect(s.pos).toBe(30);
    s.drag(100);
    expect(s.pos).toBe(0);
    s.drag(-2000);
    expect(s.pos).toBe(900);
  });

  it("glides on after a flick and slows to a stop", () => {
    const { s, clock } = setup();
    s.grab(80);
    for (let i = 1; i <= 5; i++) {
      clock.t = i * 0.016;
      s.drag(80 - i * 8);
    }
    s.release();
    expect(s.busy).toBe(true);
    const at = s.pos;
    settle(s);
    expect(s.busy).toBe(false);
    expect(s.pos).toBeGreaterThan(at + 50);
  });

  it("doesn't glide when the finger rested before lifting", () => {
    const { s, clock } = setup();
    s.grab(80);
    clock.t = 0.016;
    s.drag(60);
    clock.t = 0.5;
    s.release();
    expect(s.busy).toBe(false);
  });

  it("a press stops a glide and says so", () => {
    const { s } = setup();
    s.wheel(2);
    expect(s.grab(10)).toBe(true);
    expect(s.busy).toBe(false);
    expect(s.grab(10)).toBe(false);
  });

  it("a wheel step glides one step, the same at any frame rate", () => {
    for (const dt of [1 / 30, 1 / 60, 1 / 120]) {
      const { s } = setup();
      s.wheel(1);
      for (let i = 0; i < 1000 && s.busy; i++) s.update(dt);
      expect(s.pos).toBeGreaterThan(WHEEL_STEP - 3);
      expect(s.pos).toBeLessThanOrEqual(WHEEL_STEP);
    }
    expect(FRICTION).toBeGreaterThan(0);
  });

  it("stops a glide at the ends", () => {
    const { s } = setup(150, 100);
    s.wheel(10);
    settle(s);
    expect(s.pos).toBe(50);
    s.wheel(-10);
    s.update(1);
    expect(s.pos).toBe(0);
    expect(s.busy).toBe(false);
  });
});

describe("ListPress", () => {
  const at = (y: number) => ({ x: 10, y, dx: 10, dy: y });

  it("is a tap while the finger stays within the tap slop", () => {
    const { s } = setup();
    const l = new ListPress(s);
    l.down(at(50));
    l.move(at(50 + TAP_SLOP));
    expect(l.up()).toBe(true);
    expect(s.pos).toBe(0);
  });

  it("scrolls, and is no tap, once the finger moves further", () => {
    const { s } = setup();
    const l = new ListPress(s);
    l.down(at(50));
    l.move(at(20));
    expect(s.pos).toBe(30);
    expect(l.up()).toBe(false);
  });

  it("only stops a glide when pressed during one", () => {
    const { s } = setup();
    s.wheel(3);
    const l = new ListPress(s);
    l.down(at(50));
    expect(s.busy).toBe(false);
    expect(l.up()).toBe(false);
  });
});
