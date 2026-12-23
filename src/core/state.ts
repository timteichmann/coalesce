// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The one serialisable game state, as saved. Everything lives here as plain
// data, including the random generator's state, so a loaded game resumes
// exactly. Items are stored by key ("stone:3"), not by number, so saves
// survive content changes. parseState() takes anything and returns a
// valid state: it drops what it doesn't know and repairs damage, so a bad
// save never crashes the game. Content checks (unknown items, overlaps)
// happen when the world is built from it (game/world.ts). A save of another
// version isn't read at all: the game starts fresh.

export const STATE_VERSION = 4;

export interface SavedSpawner {
  kind: string;
  x: number;
  y: number;
  stock: number;
  timer: number;
  /** Its level (see game/world.ts); left out when 0. */
  level?: number;
  /** Given, not made (see Spawner.given in game/world.ts); left out when made. */
  given?: boolean;
  /** The player locked it in place: it can't be moved or sold. Left out when unlocked. */
  locked?: boolean;
  /** Glowing (see Spawner.untapped in game/world.ts); left out otherwise. */
  untapped?: boolean;
}

export interface SavedMachine {
  kind: string;
  x: number;
  y: number;
  /** What a machine made for one item makes from, as "a+b" item keys (sorted), or "". */
  merge: string;
  /** Items held per input, in the machine's input order. */
  buffer: number[];
  /** Ticks into the current run; -1 when waiting for inputs. */
  progress: number;
  /** An energy store's stored energy; 0 for other machines. */
  energy: number;
  /** A belt's heading (see Machine.dir); left out when 0. */
  dir?: number;
  /** The item key a belt carries; left out when it carries nothing. */
  load?: string;
  /** What crosses a bridge up or down: its heading, item key and ticks gone; left out when nothing does. */
  cross?: { dir: number; load: string; progress: number };
  /** The item key a sorter hands ahead or an arm carries; left out when none is set. */
  pick?: string;
  /** Where an arm puts what it carries, in tiles right and down of its own; left out when not set. */
  to?: [number, number];
  /** The edge tile of the container it last put its output into (see Machine.last); left out when none. */
  last?: number;
  /** What it is set to came from an outline (see Machine.lent in game/world.ts); left out otherwise. */
  lent?: boolean;
  /** Its level (see game/world.ts); left out when 0. */
  level?: number;
  /** The player locked it in place: it can't be moved or sold. Left out when unlocked. */
  locked?: boolean;
}

export interface SavedContainer {
  kind: string;
  x: number;
  y: number;
  /** Key of the (first) item held, or "" when empty. */
  item: string;
  count: number;
  /** Further kinds held, for one holding several (a hopper): [item key, count]. Left out when none. */
  more?: [string, number][];
  /** Its level (see game/world.ts). */
  level: number;
  /** The player locked it in place: it can't be moved or sold. Left out when unlocked. */
  locked?: boolean;
}

export interface GameState {
  version: typeof STATE_VERSION;
  /** mulberry32 state of the game's random generator. */
  rng: number;
  /** Simulation ticks run so far. */
  tick: number;
  /** Index of the newest era reached. */
  era: number;
  /** Currency held, by era id. */
  currencies: Record<string, number>;
  /** Indices of owned plots (PLOT × PLOT tiles each, see game/world.ts); empty means a new game. */
  land: number[];
  /** Tile indices owned on their own, outside owned plots: where an era's start spawners came (see World.gifts). */
  gifts: number[];
  /** Foundations laid, by the id of the era they belong to: tile indices. */
  ground: Record<string, number[]>;
  /** Loose items: [tile index, item key]. */
  items: [number, string][];
  spawners: SavedSpawner[];
  machines: SavedMachine[];
  containers: SavedContainer[];
  /** Item keys the player has seen, for the journal. */
  discovered: string[];
  /** Recipes the player has made, as "a+b" with the item keys sorted. */
  recipes: string[];
  /** Recipes the player bought a hint for, keyed like `recipes`. */
  hints: string[];
  /** Structures the player has made by merging, as "type:key" (e.g. "spawner:scree"), for the journal. */
  built: string[];
  /** Guide lessons shown (see game/guide.ts lessonKey). Missing in a save from before the guide: then every lesson open on loading counts as shown. */
  guide?: string[];
  /** Spawner kinds the player has tapped at least once: a new spawner of one of these doesn't glow. */
  tapped: string[];
  /** Outlines a copied section left; left out when there are none. */
  outlines?: SavedOutline[];
}

/** Where a copied section still lacks a structure (see Outline in game/world.ts), and what that will be set to. */
export interface SavedOutline {
  x: number;
  y: number;
  /** The structure, as "type:key". */
  key: string;
  /** What it will be set to, as in SavedMachine; each left out when not set. */
  merge?: string;
  pick?: string;
  to?: [number, number];
}

export function newState(seed: number): GameState {
  return { version: STATE_VERSION, rng: seed >>> 0, tick: 0, era: 0, currencies: {}, land: [], gifts: [], ground: {}, items: [], spawners: [], machines: [], containers: [], discovered: [], recipes: [], hints: [], built: [], guide: [], tapped: [] };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function count(v: unknown, fallback = 0): number {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
}

/** `{ locked: true }` for a locked structure, else nothing, so unlocked ones save without the field. */
export function locked(v: { locked?: unknown }): { locked?: true } {
  return v.locked === true ? { locked: true } : {};
}

/** `{ level }` for a structure above level 0, else nothing, so level 0 saves without the field. */
export function level(v: { level?: unknown }): { level?: number } {
  const n = count(v.level);
  return n > 0 ? { level: n } : {};
}

function list(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

/** A pair of whole numbers, or null. */
function offset(v: unknown): [number, number] | null {
  return Array.isArray(v) && v.length === 2 && v.every((n) => Number.isInteger(n)) ? [v[0] as number, v[1] as number] : null;
}

/** A valid state from untrusted data, or null when nothing is usable or it is of another version. */
export function parseState(raw: unknown): GameState | null {
  if (!isRecord(raw) || raw["version"] !== STATE_VERSION) return null;
  const currencies: Record<string, number> = {};
  if (isRecord(raw["currencies"])) {
    for (const [k, v] of Object.entries(raw["currencies"])) currencies[k] = count(v);
  }
  const index = (p: unknown): p is number => typeof p === "number" && Number.isInteger(p) && p >= 0;
  const land = list(raw["land"]).filter(index);
  const ground: Record<string, number[]> = {};
  if (isRecord(raw["ground"])) {
    for (const [k, v] of Object.entries(raw["ground"])) {
      const tiles = [...new Set(list(v).filter(index))];
      if (tiles.length > 0) ground[k] = tiles;
    }
  }
  const items: [number, string][] = [];
  for (const it of list(raw["items"])) {
    if (Array.isArray(it) && typeof it[0] === "number" && Number.isInteger(it[0]) && it[0] >= 0 && typeof it[1] === "string") {
      items.push([it[0], it[1]]);
    }
  }
  const spawners: SavedSpawner[] = [];
  for (const s of list(raw["spawners"])) {
    if (!isRecord(s) || typeof s["kind"] !== "string") continue;
    spawners.push({ kind: s["kind"], x: count(s["x"]), y: count(s["y"]), stock: count(s["stock"]), timer: count(s["timer"]), ...level(s), ...(s["given"] === true ? { given: true } : {}), ...locked(s), ...(s["untapped"] === true ? { untapped: true } : {}) });
  }
  const machines: SavedMachine[] = [];
  for (const m of list(raw["machines"])) {
    if (!isRecord(m) || typeof m["kind"] !== "string") continue;
    const progress = typeof m["progress"] === "number" && Number.isInteger(m["progress"]) && m["progress"] >= -1 ? m["progress"] : -1;
    const merge = typeof m["merge"] === "string" ? m["merge"] : "";
    const optional: Partial<SavedMachine> = {};
    if (typeof m["dir"] === "number" && [1, 2, 3].includes(m["dir"])) optional.dir = m["dir"];
    if (typeof m["load"] === "string" && m["load"]) optional.load = m["load"];
    if (typeof m["pick"] === "string" && m["pick"]) optional.pick = m["pick"];
    const to = offset(m["to"]);
    if (to) optional.to = to;
    if (m["lent"] === true) optional.lent = true;
    const over = m["cross"];
    if (isRecord(over) && typeof over["load"] === "string" && over["load"]) optional.cross = { dir: over["dir"] === 3 ? 3 : 0, load: over["load"], progress: count(over["progress"]) };
    if (typeof m["last"] === "number" && Number.isInteger(m["last"]) && m["last"] >= 0) optional.last = m["last"];
    machines.push({ kind: m["kind"], x: count(m["x"]), y: count(m["y"]), merge, buffer: list(m["buffer"]).map((b) => count(b)), progress, energy: count(m["energy"]), ...level(m), ...optional, ...locked(m) });
  }
  const containers: SavedContainer[] = [];
  for (const c of list(raw["containers"])) {
    if (!isRecord(c) || typeof c["kind"] !== "string") continue;
    const item = typeof c["item"] === "string" ? c["item"] : "";
    const more = list(c["more"]).flatMap((e): [string, number][] => (Array.isArray(e) && typeof e[0] === "string" && e[0] && count(e[1]) > 0 ? [[e[0], count(e[1])]] : []));
    containers.push({ kind: c["kind"], x: count(c["x"]), y: count(c["y"]), item, count: item ? count(c["count"]) : 0, ...(more.length > 0 ? { more } : {}), level: count(c["level"]), ...locked(c) });
  }
  const outlines: SavedOutline[] = [];
  for (const o of list(raw["outlines"])) {
    if (!isRecord(o) || typeof o["key"] !== "string") continue;
    const to = offset(o["to"]);
    outlines.push({ x: count(o["x"]), y: count(o["y"]), key: o["key"], ...(typeof o["merge"] === "string" ? { merge: o["merge"] } : {}), ...(typeof o["pick"] === "string" ? { pick: o["pick"] } : {}), ...(to ? { to } : {}) });
  }
  return {
    version: STATE_VERSION,
    rng: typeof raw["rng"] === "number" && Number.isFinite(raw["rng"]) ? raw["rng"] >>> 0 : 1,
    tick: count(raw["tick"]),
    era: count(raw["era"]),
    currencies,
    land: [...new Set(land)],
    gifts: [...new Set(list(raw["gifts"]).filter(index))],
    ground,
    items,
    spawners,
    machines,
    containers,
    discovered: strings(raw["discovered"]),
    recipes: strings(raw["recipes"]),
    hints: strings(raw["hints"]),
    built: strings(raw["built"]),
    ...(Array.isArray(raw["guide"]) ? { guide: strings(raw["guide"]) } : {}),
    tapped: strings(raw["tapped"]),
    ...(outlines.length > 0 ? { outlines } : {}),
  };
}

function strings(v: unknown): string[] {
  return [...new Set(list(v).filter((x): x is string => typeof x === "string"))];
}
