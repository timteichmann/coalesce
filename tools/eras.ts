// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Prints what reaching each era's goal asks of the player (see budget.ts):
// merges, taps, feeds, drops cleared away and estimated minutes, by hand
// (max), fully built (min) and their mean, and what the fully built way
// makes or uses.
// Usage: npm run eras

import { gameCatalog } from "../src/game/eras/index.ts";
import { eraBudget, type Budget } from "../src/game/budget.ts";

const cat = gameCatalog();
const n = (x: number, w: number) => (Number.isFinite(x) ? Math.round(x).toString() : "-").padStart(w);
const row = (era: string, label: string, b: Pick<Budget, "minutes" | "merges" | "taps" | "feeds" | "sells">) =>
  console.log(`  ${era.padEnd(7)} ${label.padEnd(6)} ${n(b.minutes, 6)} ${n(b.merges, 7)} ${n(b.taps, 7)} ${n(b.feeds, 6)} ${n(b.sells, 6)}`);
console.log("Era goals (estimated minutes, merges, taps, feeds, drops cleared):");
console.log(`  ${"era".padEnd(7)} ${"way".padEnd(6)} ${"min".padStart(6)} ${"merges".padStart(7)} ${"taps".padStart(7)} ${"feeds".padStart(6)} ${"clear".padStart(6)}`);
cat.eras.forEach((e, era) => {
  const hand = eraBudget(cat, era, "hand");
  const built = eraBudget(cat, era, "built");
  const mid = (k: "minutes" | "merges" | "taps" | "feeds" | "sells") => (hand[k] + built[k]) / 2;
  row(e.id, "max", hand);
  row("", "min", built);
  row("", "mean", { minutes: mid("minutes"), merges: mid("merges"), taps: mid("taps"), feeds: mid("feeds"), sells: mid("sells") });
  console.log(`  ${"".padEnd(7)} min uses: ${built.uses.join(", ") || "nothing"}`);
});
