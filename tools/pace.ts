// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Runs the pacing simulator (pacing.ts) over several seeds and prints how
// long the current content takes a person: the era goal, milestones on the
// way, spawners made, land bought and time spent waiting.
// Usage: npm run pace -- [--stats file.csv] [--tap s] [--merge s] [--sell s]
//          [--plot s] [--build s] [--seeds n] [--hours h] [--era n]
//          [--machines off|spare|first] [--grant n]
// --era plays on through the eras up to that one's goal (0 is the Stone
// Age); --machines sets how the bot uses machines (see pacing.ts);
// --grant hands over n of the new currency when each later era opens, to
// see what machines would do if they were affordable.
// --stats takes a CSV exported from the game's Play stats page and uses its
// newest run's medians for tap and merge times; flags override it.

import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { summarize } from "../src/core/stats.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { DEFAULT_PACE, hms, parseStatsCsv, simulate, type MachineUse, type Pace, type SimReport } from "./pacing.ts";

const { values } = parseArgs({
  options: {
    stats: { type: "string" },
    tap: { type: "string" },
    merge: { type: "string" },
    sell: { type: "string" },
    plot: { type: "string" },
    build: { type: "string" },
    era: { type: "string", default: "0" },
    machines: { type: "string", default: "spare" },
    grant: { type: "string", default: "0" },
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
for (const k of ["tap", "merge", "sell", "plot", "build"] as const) {
  const v = values[k];
  if (v !== undefined) pace[k] = Number(v);
}

const cat = gameCatalog();
const seeds = Number(values.seeds);
const reports: SimReport[] = [];
const untilEra = Math.min(Number(values.era), cat.eras.length - 1);
const machines = values.machines as MachineUse;
if (!["off", "spare", "first"].includes(machines)) throw new Error("--machines takes off, spare or first");
for (let seed = 1; seed <= seeds; seed++) reports.push(simulate(cat, { pace, seed, maxSeconds: Number(values.hours) * 3600, untilEra, machines, grant: Number(values.grant) }));

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length === 0 ? NaN : s.length % 2 ? s[s.length >> 1]! : (s[s.length / 2 - 1]! + s[s.length / 2]!) / 2;
};
const span = (xs: number[]) => (xs.length === 0 ? "never" : `${hms(median(xs))}  (${hms(Math.min(...xs))} to ${hms(Math.max(...xs))})`);

console.log(`Pace from ${source}`);
console.log(`  tap ${pace.tap} s, merge ${pace.merge} s, sell ${pace.sell} s, plot ${pace.plot} s, build ${pace.build} s; machines ${machines}${values.grant !== "0" ? `, grant ${values.grant}` : ""}; ${seeds} seeds\n`);
for (let e = 0; e <= untilEra; e++) {
  const at = reports.map((r) => r.eraGoals[e]).filter((t): t is number => t !== null);
  // Time spent in the era itself: from the previous goal to this one.
  const own = reports.filter((r) => r.eraGoals[e] !== null).map((r) => r.eraGoals[e]! - (e > 0 ? r.eraGoals[e - 1]! : 0));
  const missed = seeds - at.length;
  console.log(`${cat.eras[e]!.id}: goal ${cat.goalBuild[e] ? `${cat.goalBuild[e]!.type}:${cat.structure(cat.goalBuild[e]!).key}` : cat.key[cat.goal[e]!]} at ${span(at)}${missed ? `, missed in ${missed} runs` : ""}`);
  if (e > 0 && own.length > 0) console.log(`  in the era itself: ${span(own)}`);
}
const sum = (f: (r: SimReport) => number) => Math.round(median(reports.map(f)));
console.log(`  actions (median): ${sum((r) => r.counts.taps)} taps, ${sum((r) => r.counts.merges)} merges, ${sum((r) => r.counts.recipes)} recipes, ${sum((r) => r.counts.feeds)} feeds, ${sum((r) => r.counts.sells)} sells`);
console.log(`  machine output (median): ${sum((r) => r.counts.made)} items`);
console.log(`  camp energy (median): in ${sum((r) => r.energy.pulled)} from food beside them, ${sum((r) => r.energy.fed)} fed by hand; out ${sum((r) => r.energy.runs)} on machine runs, ${sum((r) => r.energy.boosts)} on boosts (and food lost over a full camp), ${sum((r) => r.energy.left)} left`);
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

console.log("\nMachines bought:");
const machineKinds = new Set(reports.flatMap((r) => r.machines.map((m) => m.key)));
if (machineKinds.size === 0) console.log("  none");
for (const key of machineKinds) {
  const firsts = reports.map((r) => r.machines.find((m) => m.key === key)?.at).filter((t): t is number => t !== undefined);
  console.log(`  ${key.padEnd(10)} at ${hms(median(firsts))} in ${firsts.length} of ${seeds} runs`);
}
