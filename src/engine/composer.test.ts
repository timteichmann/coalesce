// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { compose, degreeNote, newComposer, type Theme } from "./composer.ts";

const THEME: Theme = { root: 57, scale: [0, 3, 5, 7, 10], bpm: 76, beats: 4, chords: [0, 3, 2, 0], density: 0.6, drum: true };

describe("composer", () => {
  it("maps scale degrees to notes across octaves", () => {
    expect(degreeNote(THEME, 0)).toBe(57);
    expect(degreeNote(THEME, 2)).toBe(62);
    expect(degreeNote(THEME, 5)).toBe(69);
    expect(degreeNote(THEME, 0, -1)).toBe(45);
  });

  it("repeats exactly from the same seed", () => {
    const a = newComposer(5, THEME);
    const b = newComposer(5, THEME);
    for (let i = 0; i < 40; i++) expect(compose(b, THEME)).toEqual(compose(a, THEME));
  });

  it("keeps every melodic note in the key and inside the bar", () => {
    const s = newComposer(9, THEME);
    for (let bar = 0; bar < 64; bar++) {
      for (const e of compose(s, THEME)) {
        expect(e.at).toBeGreaterThanOrEqual(0);
        expect(e.at + e.length).toBeLessThanOrEqual(THEME.beats + 1e-9);
        if (e.voice !== "drum") expect(THEME.scale).toContain((((e.midi - THEME.root) % 12) + 12) % 12);
      }
    }
  });

  it("leaves the lead silent in regular bars so it never drones", () => {
    const s = newComposer(3, THEME);
    const leadBars = Array.from({ length: 16 }, () => compose(s, THEME).some((e) => e.voice === "lead"));
    expect(leadBars.filter((x) => !x).length).toBeGreaterThanOrEqual(4);
    expect(leadBars[3]).toBe(false);
  });
});
