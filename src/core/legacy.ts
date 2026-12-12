// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Save migrations, and only here. Each step upgrades the raw JSON of one
// version to the next, before parsing, and notes the date the format
// changed. Steps never import game code (they copy in what they need), so
// once no old saves remain they can be deleted one by one. The normal parse
// code never carries fallbacks for old formats.

type Raw = Record<string, unknown>;

export interface Step {
  /** The version this step produces from version `to - 1`. */
  readonly to: number;
  /** When the format changed (YYYY-MM-DD). */
  readonly date: string;
  readonly run: (raw: Raw) => Raw;
}

/**
 * 2026-12-12: the map shrank from 128 × 128 tiles to 60 × 60, the start land
 * and one ring of plots per era, keeping the start land in the middle. Every
 * plot that could be bought lies inside, so everything moves up and left by
 * 34 tiles (17 plots) and nothing is lost.
 */
const SMALL_MAP: Step = {
  to: 2,
  date: "2026-12-12",
  run: (raw) => {
    const OLD = 128;
    const NEW = 60;
    const SHIFT = (OLD - NEW) / 2;
    const num = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
    const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < NEW && y < NEW;
    /** A tile index on the old map to one on the new, or -1 off it. */
    const tile = (i: number) => {
      const x = (i % OLD) - SHIFT;
      const y = Math.floor(i / OLD) - SHIFT;
      return inside(x, y) ? y * NEW + x : -1;
    };
    const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
    const out: Raw = { ...raw };
    if (Array.isArray(raw["land"])) {
      const plots = OLD / 2;
      const span = NEW / 2;
      const shift = SHIFT / 2;
      out["land"] = raw["land"].filter(num).flatMap((p) => {
        const x = (p % plots) - shift;
        const y = Math.floor(p / plots) - shift;
        return x >= 0 && y >= 0 && x < span && y < span ? [y * span + x] : [];
      });
    }
    const ground = raw["ground"];
    if (typeof ground === "object" && ground !== null && !Array.isArray(ground)) {
      out["ground"] = Object.fromEntries(
        Object.entries(ground).map(([k, v]) => [k, list(v).filter(num).map(tile).filter((i) => i >= 0)]),
      );
    }
    if (Array.isArray(raw["items"])) {
      out["items"] = raw["items"].flatMap((it) => {
        if (!Array.isArray(it) || !num(it[0])) return [];
        const i = tile(it[0]);
        return i >= 0 ? [[i, it[1]]] : [];
      });
    }
    for (const key of ["spawners", "machines", "containers"]) {
      if (!Array.isArray(raw[key])) continue;
      out[key] = raw[key].flatMap((s: unknown) => {
        if (typeof s !== "object" || s === null) return [];
        const r = s as Raw;
        if (!num(r["x"]) || !num(r["y"])) return [];
        const x = r["x"] - SHIFT;
        const y = r["y"] - SHIFT;
        return inside(x, y) ? [{ ...r, x, y }] : [];
      });
    }
    return out;
  },
};

export const STEPS: readonly Step[] = [SMALL_MAP];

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
