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

/**
 * 2026-12-13: the Bronze Age's copper chain merged into Fire & Clay's ore
 * (malachite) chain, and the Smelter, which looked like a machine, was
 * dropped: the Green hill is the Furnace's copper source. Copper items
 * become ore items of the same level, wherever they are; a Smelter on the
 * map becomes a Green hill (a parked one is gone); copper research counts
 * for ore. The Copper mine's recipe, made or hinted, is kept under its new
 * inputs.
 */
const ONE_COPPER: Step = {
  to: 3,
  date: "2026-12-13",
  run: (raw) => {
    const key = (k: unknown) => (typeof k === "string" && k.startsWith("copper:") ? `ore:${k.slice(7)}` : k);
    // "a+b" with the keys sorted, as recipes and workbench merges are kept.
    // The Copper mine's recipe took a clay coil; now an oak plank.
    const pair = (v: unknown) => {
      if (v === "clay:3+copper:6") return "oak:3+ore:6";
      if (typeof v !== "string" || !v.includes("+")) return v;
      const [a, b] = v.split("+").map((k) => key(k) as string) as [string, string];
      return a < b ? `${a}+${b}` : `${b}+${a}`;
    };
    const record = (v: unknown): Raw | null => (typeof v === "object" && v !== null && !Array.isArray(v) ? (v as Raw) : null);
    const out: Raw = { ...raw };
    if (Array.isArray(raw["items"])) out["items"] = raw["items"].map((it) => (Array.isArray(it) ? [it[0], key(it[1])] : it));
    for (const k of ["discovered", "recipes", "hints"]) {
      if (Array.isArray(raw[k])) out[k] = [...new Set(raw[k].map(k === "discovered" ? key : pair))];
    }
    if (Array.isArray(raw["spawners"])) out["spawners"] = raw["spawners"].map((s) => (record(s)?.["kind"] === "smelter" ? { ...record(s), kind: "greenhill" } : s));
    if (Array.isArray(raw["machines"])) {
      out["machines"] = raw["machines"].map((m) => {
        const r = record(m);
        if (!r) return m;
        const next: Raw = { ...r };
        if ("merge" in r) next["merge"] = pair(r["merge"]);
        if ("load" in r) next["load"] = key(r["load"]);
        return next;
      });
    }
    if (Array.isArray(raw["containers"])) out["containers"] = raw["containers"].map((c) => (record(c) ? { ...record(c), item: key(record(c)!["item"]) } : c));
    const parked = record(raw["parked"]);
    if (parked) out["parked"] = Object.fromEntries(Object.entries(parked).filter(([k]) => k !== "smelter"));
    const research = record(raw["research"]);
    if (research && typeof research["copper"] === "number") {
      const { copper, ...rest } = research;
      out["research"] = { ...rest, ore: (typeof rest["ore"] === "number" ? rest["ore"] : 0) + (copper as number) };
    }
    return out;
  },
};

export const STEPS: readonly Step[] = [SMALL_MAP, ONE_COPPER];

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
