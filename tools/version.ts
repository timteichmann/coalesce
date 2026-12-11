// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Release version for a deploy. package.json holds the major and minor
// version; the patch number is one more than the highest tag of that x.y,
// so every deploy is its own release, and bumping x.y starts again at 0.
// Usage: node tools/version.ts  (prints e.g. 0.1.4)

import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

export function nextVersion(pkgVersion: string, tags: readonly string[]): string {
  const match = /^(\d+)\.(\d+)/.exec(pkgVersion);
  if (!match) throw new Error(`package.json version "${pkgVersion}" has no x.y`);
  const prefix = `v${match[1]}.${match[2]}.`;
  let next = 0;
  for (const tag of tags) {
    if (!tag.startsWith(prefix)) continue;
    const rest = tag.slice(prefix.length);
    if (!/^\d+$/.test(rest)) continue;
    next = Math.max(next, Number(rest) + 1);
  }
  return `${match[1]}.${match[2]}.${next}`;
}

if (import.meta.main) {
  const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };
  const tags = execSync("git tag --list", { encoding: "utf8" }).split("\n").filter(Boolean);
  console.log(nextVersion(pkg.version, tags));
}
