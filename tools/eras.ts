// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Prints what reaching each era's goal asks of the player (see budget.ts):
// merges, taps, feeds, drops cleared away and estimated minutes, by hand
// (max), fully built (min) and their mean, and what the fully built way
// makes or uses.
// Usage: npm run eras -- [--stats file.csv] [--tap s] [--merge s] [--feed s] [--sell s]
// --stats takes a CSV exported from the game's Play stats page and uses its
// newest run's medians for tap and merge times (a feed is a drag, as a
// merge); flags override it.

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { parseStatsCsv, summarize } from "../src/core/stats.ts";
import { eraBudget, PACE, type Budget, type Pace } from "../src/game/budget.ts";
import { gameCatalog } from "../src/game/eras/index.ts";

const { values } = parseArgs({
  options: {
    stats: { type: "string" },
    tap: { type: "string" },
    merge: { type: "string" },
    feed: { type: "string" },
    sell: { type: "string" },
  },
});

const pace: { -readonly [K in keyof Pace]: number } = { ...PACE };
let source = "default guesses";
if (values.stats) {
  const rows = parseStatsCsv(readFileSync(values.stats, "utf8"));
  const run = Math.max(...rows.map((r) => r.run));
  const s = summarize(rows, run);
  if (s.mergeGap > 0) pace.merge = pace.feed = s.mergeGap / 1000;
  if (s.tapGap > 0) pace.tap = s.tapGap / 1000;
  source = `${values.stats}, run ${run}`;
}
for (const k of ["tap", "merge", "feed", "sell"] as const) {
  const v = values[k];
  if (v !== undefined) pace[k] = Number(v);
}

const cat = gameCatalog();
const n = (x: number, w: number) => (Number.isFinite(x) ? Math.round(x).toString() : "-").padStart(w);
const row = (era: string, label: string, b: Pick<Budget, "minutes" | "merges" | "taps" | "feeds" | "sells">) =>
  console.log(`  ${era.padEnd(7)} ${label.padEnd(6)} ${n(b.minutes, 6)} ${n(b.merges, 7)} ${n(b.taps, 7)} ${n(b.feeds, 6)} ${n(b.sells, 6)}`);
console.log(`Pace from ${source}: tap ${pace.tap} s, merge ${pace.merge} s, feed ${pace.feed} s, clear ${pace.sell} s\n`);
console.log("Era goals (estimated minutes, merges, taps, feeds, drops cleared):");
console.log(`  ${"era".padEnd(7)} ${"way".padEnd(6)} ${"min".padStart(6)} ${"merges".padStart(7)} ${"taps".padStart(7)} ${"feeds".padStart(6)} ${"clear".padStart(6)}`);
cat.eras.forEach((e, era) => {
  const hand = eraBudget(cat, era, "hand", pace);
  const built = eraBudget(cat, era, "built", pace);
  const mid = (k: "minutes" | "merges" | "taps" | "feeds" | "sells") => (hand[k] + built[k]) / 2;
  row(e.id, "max", hand);
  row("", "min", built);
  row("", "mean", { minutes: mid("minutes"), merges: mid("merges"), taps: mid("taps"), feeds: mid("feeds"), sells: mid("sells") });
  console.log(`  ${"".padEnd(7)} min uses: ${built.uses.join(", ") || "nothing"}`);
});
