// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Scans the source for texts passed to t() and msg(). Each must be a single
// string literal, so the texts can be found for translation; once more
// languages exist, this is also where their tables are checked for gaps.

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return sources(p);
    // Tests and test-only helpers (".test" anywhere in the name) are not shipped texts.
    return p.endsWith(".ts") && !name.includes(".test") ? [p] : [];
  });
}

describe("translatable texts", () => {
  it("are passed to t() and msg() as plain string literals", () => {
    const bad: string[] = [];
    for (const file of sources("src")) {
      if (file.endsWith(join("engine", "i18n.ts"))) continue;
      const text = readFileSync(file, "utf8");
      // A quoted text is read to its closing quote (it may hold commas); anything else up to the first comma.
      for (const m of text.matchAll(/\b(?:t|msg)\(\s*("(?:[^"\\]|\\.)*"(?=\s*[,)])|[^)\s][^,)]*)/g)) {
        const arg = m[1]!.trim();
        if (!/^"(?:[^"\\]|\\.)*"$/.test(arg)) bad.push(`${file}: ${m[0]}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
