// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { Gestures, PINCH_DEAD_ZONE, type InputHandler } from "./input.ts";

const EDGE = 1 + PINCH_DEAD_ZONE;

function setup() {
  const log: string[] = [];
  const handler: InputHandler = {
    pointerDown: (p) => void log.push(`down ${p.x},${p.y} @${p.dx},${p.dy}`),
    pointerMove: (p) => void log.push(`move ${p.x},${p.y}`),
    pointerUp: (p) => void log.push(`up ${p.x},${p.y}`),
    pointerCancel: () => void log.push("cancel"),
    pinch: (cx, cy, ratio, px, py) => void log.push(`pinch ${cx},${cy} x${ratio} pan ${px},${py}`),
    wheel: (cx, cy, steps) => void log.push(`wheel ${cx},${cy} ${steps}`),
  };
  return { log, g: new Gestures(() => handler, () => 2) };
}

describe("Gestures", () => {
  it("passes a single press through in logical and device pixels", () => {
    const { log, g } = setup();
    g.down(1, 10, 20);
    g.move(1, 12, 20);
    g.up(1, 12, 20);
    expect(log).toEqual(["down 5,10 @10,20", "move 6,10", "up 6,10"]);
  });

  it("turns a second finger into a pinch and cancels the press", () => {
    const { log, g } = setup();
    g.down(1, 0, 0);
    g.down(2, 100, 0);
    g.move(2, 230, 0);
    expect(log).toEqual(["down 0,0 @0,0", "cancel", `pinch 115,0 x${230 / (100 * EDGE)} pan 65,0`]);
  });

  it("only pans while the finger spread stays inside the dead zone", () => {
    const { log, g } = setup();
    g.down(1, 0, 0);
    g.down(2, 100, 0);
    log.length = 0;
    g.move(1, 10, 10);
    g.move(2, 112, 10);
    expect(log).toEqual(["pinch 55,5 x1 pan 5,5", "pinch 61,10 x1 pan 6,5"]);
  });

  it("zooms on from the edge of the dead zone without a jump, then keeps zooming", () => {
    const { log, g } = setup();
    g.down(1, 0, 0);
    g.down(2, 100, 0);
    g.move(2, 230, 0); // past the dead zone: zooms by the spread beyond its edge
    log.length = 0;
    g.move(2, 220, 0); // now inside the dead zone again, but zooming stays on
    expect(log).toEqual([`pinch 110,0 x${220 / 230} pan -5,0`]);
  });

  it("ignores the leftover finger until all are up", () => {
    const { log, g } = setup();
    g.down(1, 0, 0);
    g.down(2, 100, 0);
    g.up(2, 100, 0);
    log.length = 0;
    g.move(1, 50, 50);
    g.up(1, 50, 50);
    expect(log).toEqual([]);
    g.down(3, 4, 4);
    expect(log).toEqual(["down 2,2 @4,4"]);
  });

  it("resumes pinching when a second finger returns", () => {
    const { log, g } = setup();
    g.down(1, 0, 0);
    g.down(2, 100, 0);
    g.up(2, 100, 0);
    g.down(3, 0, 100);
    log.length = 0;
    g.move(3, 0, 57.5);
    expect(log).toEqual([`pinch 0,28.75 x${57.5 / (100 * (1 / EDGE))} pan 0,-21.25`]);
  });

  it("reports wheel steps, clamped", () => {
    const { log, g } = setup();
    g.wheel(5, 6, 100);
    g.wheel(5, 6, -1000);
    expect(log).toEqual(["wheel 5,6 1", "wheel 5,6 -3"]);
  });

  it("marks presses from a mouse, and tells the handler when a pinch starts", () => {
    const got: string[] = [];
    const g = new Gestures(
      () => ({
        pointerDown: (p) => void got.push(`down ${p.mouse}`),
        pointerUp: (p) => void got.push(`up ${p.mouse}`),
        pinchStart: () => void got.push("pinch start"),
      }),
      () => 1,
    );
    g.down(1, 0, 0, true);
    g.up(1, 0, 0);
    g.down(2, 0, 0);
    g.down(3, 50, 0);
    expect(got).toEqual(["down true", "up true", "down false", "pinch start"]);
  });
});
