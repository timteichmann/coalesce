// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Deterministic randomness for game logic: mulberry32, whose whole state is
// one 32-bit number kept inside the game state, so a saved game resumes
// exactly and a simulation can be replayed. Logic never calls Math.random;
// purely visual effects may. hash2() gives fixed noise per position, for
// textures that must not flicker between frames.

export interface Seeded {
  rng: number;
}

/** Next float in [0, 1), advancing `s.rng`. */
export function random(s: Seeded): number {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/** Integer in [0, n). */
export function randomInt(s: Seeded, n: number): number {
  return Math.floor(random(s) * n);
}

/** One element of a non-empty list. */
export function pick<T>(s: Seeded, list: readonly T[]): T {
  if (list.length === 0) throw new Error("pick from an empty list");
  return list[randomInt(s, list.length)]!;
}

/** Fixed pseudo-random value in [0, 1) for a pair of integers. */
export function hash2(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
