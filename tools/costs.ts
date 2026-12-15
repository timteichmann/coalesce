// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Prints what the content asks of the player, for checking content changes:
// every structure made by merging with its full cost (hand merges and
// spawner drops, everything it is made of expanded, see fullCost), and the
// chains that go stale (see staleChains), with the eras they miss.
// Usage: npm run costs

import { gameCatalog } from "../src/game/eras/index.ts";
import { tr } from "../src/engine/i18n.ts";
import { fullCost, staleChains } from "../src/game/relevance.ts";

const cat = gameCatalog();
const made = [...cat.builds.map((b) => b.out), ...cat.upgrades.map((u) => u.out)];
console.log("Structures made by merging (era, merges, drops by chain):");
if (made.length === 0) console.log("  none yet");
for (const ref of made.sort((a, b) => cat.structure(a).era - cat.structure(b).era)) {
  const s = cat.structure(ref);
  const cost = fullCost(cat, ref);
  const byChain = new Map<string, number>();
  for (const [item, n] of cost.drops) {
    const k = cat.key[item]!;
    const chain = k.slice(0, k.lastIndexOf(":"));
    byChain.set(chain, (byChain.get(chain) ?? 0) + n);
  }
  const drops = [...byChain].sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c} ${n}`).join(", ");
  console.log(`  ${cat.eras[s.era]!.id.padEnd(7)} ${tr(s.name).padEnd(18)} ${String(cost.merges).padStart(6)}  ${drops}`);
}
const stale = staleChains(cat);
console.log(`\nStale chains (${stale.length}):`);
for (const s of stale) console.log(`  ${s.chain.padEnd(14)} not needed in era ${s.missing.map((e) => cat.eras[e]!.id).join(", ")}`);
