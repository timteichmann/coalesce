// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The one serialisable game state. Everything a save needs lives here as
// plain data, including the random generator's state, so a loaded game
// resumes exactly. parseState() takes anything and returns a valid state:
// it drops what it doesn't know and repairs damage, so a bad save never
// crashes the game. Old formats are not handled here but upgraded first,
// in legacy.ts.

export const STATE_VERSION = 1;

export interface GameState {
  version: typeof STATE_VERSION;
  /** mulberry32 state of the game's random generator. */
  rng: number;
}

export function newState(seed: number): GameState {
  return { version: STATE_VERSION, rng: seed >>> 0 };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** A valid state from untrusted data, or null when nothing is usable. */
export function parseState(raw: unknown): GameState | null {
  if (!isRecord(raw)) return null;
  const rng = typeof raw["rng"] === "number" && Number.isFinite(raw["rng"]) ? raw["rng"] >>> 0 : 1;
  return { version: STATE_VERSION, rng };
}
