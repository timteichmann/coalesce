// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Runs the pacing simulator (pacing.ts) over several seeds and prints how
// long the current content takes a person: the era goal, milestones on the
// way, spawners made, land bought and time spent waiting.
// Usage: npm run pace -- [--stats file.csv] [--tap s] [--merge s] [--sell s]
//          [--plot s] [--seeds n] [--hours h]
// --stats takes a CSV exported from the game's Play stats page and uses its
// newest run's medians for tap and merge times; flags override it.

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { summarize } from "../src/core/stats.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { DEFAULT_PACE, hms, parseStatsCsv, simulate, type Pace, type SimReport } from "./pacing.ts";

const { values } = parseArgs({
  options: {
    stats: { type: "string" },
    tap: { type: "string" },
    merge: { type: "string" },
    sell: { type: "string" },
    plot: { type: "string" },
    seeds: { type: "string", default: "5" },
    hours: { type: "string", default: "24" },
  },
});

const pace: Pace = { ...DEFAULT_PACE };
let source = "default guesses";
if (values.stats) {
  const rows = parseStatsCsv(readFileSync(values.stats, "utf8"));
  const run = Math.max(...rows.map((r) => r.run));
  const s = summarize(rows, run);
  if (s.mergeGap > 0) pace.merge = s.mergeGap / 1000;
  if (s.tapGap > 0) pace.tap = s.tapGap / 1000;
  source = `${values.stats}, run ${run}: ${s.merges} merges, ${s.taps} taps in ${hms(s.activeMs / 1000)}`;
}
for (const k of ["tap", "merge", "sell", "plot"] as const) {
  const v = values[k];
  if (v !== undefined) pace[k] = Number(v);
}

const cat = gameCatalog();
const seeds = Number(values.seeds);
const reports: SimReport[] = [];
for (let seed = 1; seed <= seeds; seed++) reports.push(simulate(cat, { pace, seed, maxSeconds: Number(values.hours) * 3600 }));

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? NaN : s.length % 2 ? s[s.length >> 1]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const span = (xs: number[]) => (xs.length === 0 ? "never" : `${hms(median(xs))}  (${hms(Math.min(...xs))} to ${hms(Math.max(...xs))})`);

const era = cat.eras[0]!;
console.log(`Pace from ${source}`);
console.log(`  tap ${pace.tap} s, merge ${pace.merge} s, sell ${pace.sell} s, plot ${pace.plot} s; ${seeds} seeds\n`);
const goals = reports.map((r) => r.goalAt).filter((t): t is number => t !== null);
console.log(`${era.id}: goal ${cat.key[cat.goal[0]!]} median ${span(goals)}${goals.length < seeds ? `, missed in ${seeds - goals.length} runs` : ""}`);
const sum = (f: (r: SimReport) => number) => Math.round(median(reports.map(f)));
console.log(`  actions (median): ${sum((r) => r.counts.taps)} taps, ${sum((r) => r.counts.merges)} merges, ${sum((r) => r.counts.recipes)} recipes, ${sum((r) => r.counts.sells)} sells`);
console.log(`  waiting for refills: ${hms(median(reports.map((r) => r.idle)))} of ${hms(median(reports.map((r) => r.seconds)))}`);
console.log(`  land bought (median): ${sum((r) => r.plots.length)} plots\n`);

console.log("First made (median over the runs that made it):");
const firsts = cat.key
  .map((key, id) => ({ key, name: cat.name[id]!, times: reports.map((r) => r.firstAt[id]!).filter((t) => t > 0) }))
  .filter((f) => f.times.length > 0 && cat.level[cat.itemId(f.key)!]! >= 2)
  .sort((a, b) => median(a.times) - median(b.times));
for (const f of firsts) console.log(`  ${hms(median(f.times))}  ${f.key.padEnd(10)} ${f.name}`);

console.log("\nSpawners made:");
const kinds = new Set(reports.flatMap((r) => r.spawners.map((s) => s.key)));
for (const key of kinds) {
  const firsts = reports.map((r) => r.spawners.find((s) => s.key === key)?.at).filter((t): t is number => t !== undefined);
  const total = reports.reduce((n, r) => n + r.spawners.filter((s) => s.key === key).length, 0);
  console.log(`  ${key.padEnd(10)} first at ${hms(median(firsts))} in ${firsts.length} of ${seeds} runs, ${total} made in all`);
}
