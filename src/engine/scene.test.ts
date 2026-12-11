// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { fit } from "./display.ts";
import { FADE, SceneManager, type Scene } from "./scene.ts";

function scene(name: string, log: string[]): Scene {
  return {
    enter: () => void log.push(`${name} enter`),
    exit: () => void log.push(`${name} exit`),
    update: () => {},
    draw: () => {},
    pointerDown: () => void log.push(`${name} down`),
  };
}

describe("SceneManager", () => {
  it("enters the first scene at once and fades to the next", () => {
    const log: string[] = [];
    const m = new SceneManager(fit(180, 320, 1));
    m.go(scene("a", log));
    expect(log).toEqual(["a enter"]);
    m.go(scene("b", log));
    expect(m.fading).toBe(true);
    m.update(FADE / 2);
    expect(log).toEqual(["a enter"]);
    m.update(FADE / 2);
    expect(log).toEqual(["a enter", "a exit", "b enter"]);
    expect(m.fading).toBe(true);
    m.update(FADE);
    expect(m.fading).toBe(false);
  });

  it("holds input back while fading", () => {
    const log: string[] = [];
    const m = new SceneManager(fit(180, 320, 1));
    m.go(scene("a", log));
    m.go(scene("b", log));
    const p = { x: 1, y: 1, dx: 1, dy: 1 };
    expect(m.pointerDown(p)).toBe(true);
    for (let i = 0; i < 10; i++) m.update(FADE);
    m.pointerDown(p);
    expect(log.at(-1)).toBe("b down");
  });
});
