// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Save migrations, and only here. Each step upgrades the raw JSON of one
// version to the next, before parsing, and notes the date the format
// changed. Steps never import game code (they copy in what they need), so
// once no old saves remain they can be deleted one by one. The normal parse
// code never carries fallbacks for old formats. There are none yet.

type Raw = Record<string, unknown>;

export interface Step {
  /** The version this step produces from version `to - 1`. */
  readonly to: number;
  /** When the format changed (YYYY-MM-DD). */
  readonly date: string;
  readonly run: (raw: Raw) => Raw;
}

export const STEPS: readonly Step[] = [];

/** Upgrades raw save data as far as the steps reach. Leaves newer or unknown data alone. */
export function migrate(raw: unknown, steps: readonly Step[] = STEPS): unknown {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return raw;
  let cur = raw as Raw;
  for (;;) {
    const v = typeof cur["version"] === "number" ? cur["version"] : 1;
    const step = steps.find((s) => s.to === v + 1);
    if (!step) return cur;
    cur = { ...step.run(cur), version: step.to };
  }
}
