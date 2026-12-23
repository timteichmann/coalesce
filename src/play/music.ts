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

const FIRE: Theme = {
  // D dorian, a little quicker and busier: the first workshops.
  root: 62,
  scale: [0, 2, 3, 5, 7, 9, 10],
  bpm: 84,
  beats: 4,
  chords: [0, 3, 4, 0, 5, 3, 4, 0],
  density: 0.65,
  drum: true,
};

const BRONZE: Theme = {
  // E phrygian dominant, brighter and quicker still: furnaces, hammers and trade.
  root: 64,
  scale: [0, 1, 4, 5, 7, 8, 10],
  bpm: 92,
  beats: 4,
  chords: [0, 1, 0, 6, 5, 1, 0, 0],
  density: 0.7,
  drum: true,
};

const IRON: Theme = {
  // G aeolian, steady and heavier: hammers on anvils, a march rather than a dance.
  root: 55,
  scale: [0, 2, 3, 5, 7, 8, 10],
  bpm: 96,
  beats: 4,
  chords: [0, 5, 3, 4, 0, 5, 6, 4],
  density: 0.72,
  drum: true,
};

const CLASSICAL: Theme = {
  // D mixolydian, bright and measured: lyres and processions, the first tune in a major mode.
  root: 62,
  scale: [0, 2, 4, 5, 7, 9, 10],
  bpm: 88,
  beats: 3,
  chords: [0, 3, 4, 0, 6, 3, 4, 0],
  density: 0.6,
  drum: true,
};

const MEDIEVAL: Theme = {
  // D dorian, slow and stately: chant and a drone of fiddles over a tabor.
  root: 50,
  scale: [0, 2, 3, 5, 7, 9, 10],
  bpm: 80,
  beats: 3,
  chords: [0, 0, 6, 0, 3, 4, 6, 0],
  density: 0.55,
  drum: true,
};

const STEAM: Theme = {
  // G mixolydian, brisk: a brass band over a wheel's steady beat.
  root: 43,
  scale: [0, 2, 4, 5, 7, 9, 10],
  bpm: 108,
  beats: 4,
  chords: [0, 0, 3, 0, 6, 3, 4, 0],
  density: 0.6,
  drum: true,
};

const ELECTRIC: Theme = {
  // C major, quick and light: a ragtime piano in a hall with the lights on.
  root: 60,
  scale: [0, 2, 4, 5, 7, 9, 11],
  bpm: 116,
  beats: 4,
  chords: [0, 5, 1, 4, 0, 5, 3, 4],
  density: 0.68,
  drum: true,
};

const INDUSTRIAL: Theme = {
  // A dorian, driving: machines in step, a bass that never lets go.
  root: 45,
  scale: [0, 2, 3, 5, 7, 9, 10],
  bpm: 120,
  beats: 4,
  chords: [0, 0, 6, 6, 3, 3, 0, 4],
  density: 0.72,
  drum: true,
};

const DIGITAL: Theme = {
  // E minor, quick and even: a synthesizer counting, notes like blinking lamps.
  root: 52,
  scale: [0, 2, 3, 5, 7, 8, 10],
  bpm: 126,
  beats: 4,
  chords: [0, 5, 2, 6, 0, 5, 3, 4],
  density: 0.78,
  drum: true,
};

const THEMES: Readonly<Record<string, Theme>> = { stone: STONE, fire: FIRE, bronze: BRONZE, iron: IRON, classical: CLASSICAL, medieval: MEDIEVAL, steam: STEAM, electric: ELECTRIC, industrial: INDUSTRIAL, digital: DIGITAL };

export function eraTheme(eraId: string): Theme {
  return THEMES[eraId] ?? STONE;
}
