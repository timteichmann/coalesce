// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Music themes per era (engine/composer.ts renders them).

import type { Theme } from "../engine/composer.ts";

const STONE: Theme = {
  // A minor pentatonic, slow, with a soft frame drum.
  root: 57,
  scale: [0, 3, 5, 7, 10],
  bpm: 72,
  beats: 4,
  chords: [0, 3, 2, 0, 0, 3, 4, 2],
  density: 0.55,
  drum: true,
};

const THEMES: Readonly<Record<string, Theme>> = { stone: STONE };

export function eraTheme(eraId: string): Theme {
  return THEMES[eraId] ?? STONE;
}
