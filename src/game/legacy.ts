// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Temporary code for saves from older builds, kept in one place so it is
// easy to delete once those saves are gone.

import type { GameState } from "../core/state.ts";
import { skipOpenLessons } from "./guide.ts";
import { World } from "./world.ts";

/** A world from a save; one from before the guide counts every lesson open on loading as shown. */
export function loadWorld(cat: World["cat"], s: GameState): World {
  const w = World.fromSave(cat, s);
  if (s.guide === undefined && s.land.length > 0) skipOpenLessons(w);
  return w;
}
