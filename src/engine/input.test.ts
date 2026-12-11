// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { Gestures, type InputHandler } from "./input.ts";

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
    g.move(2, 200, 0);
    expect(log).toEqual(["down 0,0 @0,0", "cancel", "pinch 100,0 x2 pan 50,0"]);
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
    g.move(3, 0, 50);
    expect(log).toEqual(["pinch 0,25 x0.5 pan 0,-25"]);
  });

  it("reports wheel steps, clamped", () => {
    const { log, g } = setup();
    g.wheel(5, 6, 100);
    g.wheel(5, 6, -1000);
    expect(log).toEqual(["wheel 5,6 1", "wheel 5,6 -3"]);
  });
});
