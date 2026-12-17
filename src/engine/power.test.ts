// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { PowerMeter, ROW_MS, fanOut, numberCsv } from "./power.ts";

/** Runs `n` frames 16 ms apart from `t`, kept up by `reason` (undefined: input); returns the next frame time. */
function frames(m: PowerMeter, t: number, n: number, reason?: string): number {
  for (let i = 0; i < n; i++) {
    m.frameStart(t);
    m.frameEnd(2);
    if (reason !== undefined) m.because(reason);
    t += 16;
  }
  return t;
}

describe("PowerMeter", () => {
  it("counts awake time per reason and not the time asleep", () => {
    const m = new PowerMeter(0);
    let t = frames(m, 0, 11);
    t = frames(m, t, 10, "animals");
    // The last frame puts the loop to sleep for ten seconds.
    m.frameStart(t);
    m.because(null);
    m.slept();
    frames(m, t + 10_000, 1);
    const row = m.take(t + 10_016);
    expect(row["awake_input_s"]).toBeCloseTo(0.176);
    expect(row["awake_animals_s"]).toBeCloseTo(0.16);
    expect(row["awake_s"]).toBeCloseTo(0.336);
    expect(row["sleeps"]).toBe(1);
    expect(row["frames"]).toBe(23);
    expect(row["janks"]).toBe(0);
    expect(row["visible_s"]).toBeCloseTo(10.352);
    expect(row["work_avg_ms"]).toBeCloseTo((22 * 2) / 23);
  });

  it("counts only frames that follow an awake frame towards the frame rate awake", () => {
    const m = new PowerMeter(0);
    // Ten wakes from a timer, one frame each, between sleeps.
    for (let i = 0; i < 10; i++) {
      m.frameStart(i * 1000);
      m.woke("bar");
      m.because(null);
      m.slept();
    }
    // Then a second at 60 fps.
    frames(m, 10_000, 61);
    const row = m.take(11_000);
    expect(row["frames"]).toBe(71);
    expect(row["awake_s"]).toBeCloseTo(0.96);
    expect(row["fps_awake"]).toBeCloseTo(60 / 0.96);
    expect(row["wakes_bar"]).toBe(10);
  });

  it("splits presented frames and their repaint by kind, keeping the columns in later rows", () => {
    const m = new PowerMeter(0);
    m.painted("pan", 1);
    m.painted("pan", 0.5);
    m.painted("drag", 0.1);
    m.woke("input");
    const a = m.take(1000);
    expect(a["drawn_pan"]).toBe(2);
    expect(a["painted_pan"]).toBe(0.75);
    expect(a["drawn_drag"]).toBe(1);
    expect(a["painted_drag"]).toBeCloseTo(0.1);
    expect(a["wakes_input"]).toBe(1);
    const b = m.take(2000);
    expect([b["drawn_pan"], b["painted_pan"], b["drawn_drag"], b["wakes_input"]]).toEqual([0, 0, 0, 0]);
  });

  it("counts janky frames and the worst gap", () => {
    const m = new PowerMeter(0);
    m.frameStart(0);
    m.frameStart(16);
    m.frameStart(66);
    const row = m.take(70);
    expect(row["janks"]).toBe(1);
    expect(row["gap_max_ms"]).toBe(50);
  });

  it("judges gaps by the frame cap in effect", () => {
    const m = new PowerMeter(0);
    m.frameStart(0, 1000 / 30);
    m.frameStart(33, 1000 / 30);
    m.frameStart(66, 1000 / 30);
    m.frameStart(126, 1000 / 30);
    expect(m.take(130)["janks"]).toBe(1);
  });

  it("sums sections and keeps their columns in later rows", () => {
    const m = new PowerMeter(0);
    m.section("tiles", 1.5);
    m.section("tiles", 0.5);
    m.section("sim", 3);
    const a = m.take(1000);
    expect(a["tiles_ms"]).toBe(2);
    expect(a["tiles_max_ms"]).toBe(1.5);
    const b = m.take(2000);
    expect(b["tiles_ms"]).toBe(0);
    expect(b["sim_ms"]).toBe(0);
  });

  it("leaves hidden time out and is due after a minute of visible time", () => {
    const m = new PowerMeter(0);
    m.hide(20_000);
    m.show(500_000);
    expect(m.due(500_000 + ROW_MS - 20_001)).toBe(false);
    expect(m.due(500_000 + ROW_MS - 20_000)).toBe(true);
    // A frame before and after the hidden stretch doesn't count it as awake.
    const n = new PowerMeter(0);
    n.frameStart(10);
    n.hide(20);
    n.show(90_000);
    n.frameStart(90_016);
    expect(n.take(90_020)["awake_s"]).toBe(0);
  });

  it("peeks without starting a new row", () => {
    const m = new PowerMeter(0);
    frames(m, 0, 3);
    expect(m.peek(100)["frames"]).toBe(3);
    expect(m.take(100)["frames"]).toBe(3);
    expect(m.take(200)["frames"]).toBe(0);
  });
});

describe("fanOut", () => {
  it("passes sections to every sink", () => {
    const got: string[] = [];
    expect(fanOut([])).toBeNull();
    fanOut([{ section: (n) => got.push(`a ${n}`) }, { section: (n) => got.push(`b ${n}`) }])!.section("x", 1);
    expect(got).toEqual(["a x", "b x"]);
  });
});

describe("numberCsv", () => {
  it("writes comments, the union of columns and rounded numbers", () => {
    expect(numberCsv([{ a: 1, b: 0.12345 }, { a: 2, c: 3 }], ["v1"])).toBe("# v1\na,b,c\n1,0.123,\n2,,3\n");
  });
});
