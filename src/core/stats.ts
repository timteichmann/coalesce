// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Play stats, for balancing: every player action is logged with the time it
// happened, how long the finger was down and how far an item was dragged,
// so the era budget (npm run eras) can use how fast real people play. The
// log stays on the device and exports as CSV. It is kept apart from the
// save: resetting progress starts a new run in the same log instead of
// wiping it, so a fresh playthrough can be measured on its own.
//
// Rows are stored in segments of SEGMENT rows, so a save only rewrites the
// newest segment and the log can grow long without slowing saves down.

import type { Storage } from "../engine/storage.ts";

export type StatKind =
  | "session" // the game was opened
  | "spawn" // a spawner tap that made an item
  | "empty" // a tap on an empty spawner
  | "full" // a tap with no free tile around
  | "merge" // two same items merged by hand
  | "recipe" // two different items merged by hand
  | "spawner" // a merge that made a spawner
  | "move"
  | "swap"
  | "sell"
  | "plot" // land bought
  | "feed" // an item dragged into a machine
  | "build" // a machine or container bought and placed
  | "store" // an item dragged into a container
  | "take" // an item taken out of a container
  | "upgrade" // a container upgraded
  | "hint" // a recipe hint bought
  | "research" // a top item researched with instead of sold
  | "era"; // a new era reached

export interface StatRow {
  /** Playthrough number; resetting progress starts the next. */
  readonly run: number;
  /** Times the game was opened, counted over all runs. */
  readonly session: number;
  /** Wall-clock time, ms since 1970. */
  readonly at: number;
  readonly kind: StatKind;
  /** Item (or spawner) key, if any. */
  readonly item: string;
  /** Level of the item made, moved or sold; -1 when none. */
  readonly level: number;
  /** Tiles between where a drag started and where it ended. */
  readonly dist: number;
  /** Ms the finger was down for this action (0 for menu buttons). */
  readonly hold: number;
  /** Simulation tick when it happened. */
  readonly tick: number;
}

export type StatInput = Omit<StatRow, "run" | "session" | "at">;

const META_KEY = "stats";
const SEGMENT_PREFIX = "stats.";
export const SEGMENT = 1000;

/** Gaps between actions longer than this count as a break, not as play. */
export const IDLE_MS = 30_000;

interface Meta {
  run: number;
  session: number;
  segments: number;
}

type Packed = [number, number, number, string, string, number, number, number, number];

function pack(r: StatRow): Packed {
  return [r.run, r.session, r.at, r.kind, r.item, r.level, r.dist, r.hold, r.tick];
}

function unpack(p: unknown): StatRow | null {
  if (!Array.isArray(p) || p.length !== 9) return null;
  const [run, session, at, kind, item, level, dist, hold, tick] = p as unknown[];
  const nums = [run, session, at, level, dist, hold, tick];
  if (!nums.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
  if (typeof kind !== "string" || typeof item !== "string") return null;
  return { run, session, at, kind: kind as StatKind, item, level, dist, hold, tick } as StatRow;
}

export interface StatsOptions {
  now?: () => number;
  debounceMs?: number;
}

export class Stats {
  readonly rows: StatRow[] = [];
  private meta: Meta = { run: 1, session: 0, segments: 0 };
  private readonly storage: Storage;
  private readonly now: () => number;
  private readonly debounceMs: number;
  /** Index of the first segment with unsaved rows, or -1. */
  private dirtyFrom = -1;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private writing: Promise<void> = Promise.resolve();

  private constructor(storage: Storage, opts: StatsOptions) {
    this.storage = storage;
    this.now = opts.now ?? Date.now;
    this.debounceMs = opts.debounceMs ?? 2000;
  }

  /** Loads the log and starts a new session. A damaged log is dropped, never fatal. */
  static async open(storage: Storage, opts: StatsOptions = {}): Promise<Stats> {
    const s = new Stats(storage, opts);
    let damaged = false;
    try {
      const meta = JSON.parse((await storage.get(META_KEY)) ?? "null") as Partial<Meta> | null;
      if (meta && [meta.run, meta.session, meta.segments].every((n) => Number.isInteger(n) && (n as number) >= 0)) {
        s.meta = { run: Math.max(1, meta.run!), session: meta.session!, segments: meta.segments! };
      }
      for (let i = 0; i < s.meta.segments; i++) {
        const list = JSON.parse((await storage.get(SEGMENT_PREFIX + i)) ?? "[]") as unknown;
        const rows = Array.isArray(list) ? list.map(unpack).filter((r): r is StatRow => r !== null) : [];
        // Every segment but the last must be full, or the rows no longer line up with their segments.
        if (rows.length !== (Array.isArray(list) ? list.length : -1) || (i < s.meta.segments - 1 && rows.length !== SEGMENT)) damaged = true;
        s.rows.push(...rows);
      }
    } catch (e) {
      console.warn("stats unreadable, starting a new log", e);
      s.rows.length = 0;
      damaged = true;
    }
    // Rewrite everything once after damage, so segments line up again.
    if (damaged) s.dirtyFrom = 0;
    s.meta.session++;
    s.note({ kind: "session", item: "", level: -1, dist: 0, hold: 0, tick: 0 });
    return s;
  }

  get run(): number {
    return this.meta.run;
  }

  /** Logs an action now. */
  note(input: StatInput): void {
    const row: StatRow = { run: this.meta.run, session: this.meta.session, at: this.now(), ...input };
    const segment = Math.floor(this.rows.length / SEGMENT);
    this.rows.push(row);
    if (this.dirtyFrom < 0 || segment < this.dirtyFrom) this.dirtyFrom = segment;
    this.schedule();
  }

  /** Starts the next run (after progress is reset). */
  newRun(): void {
    this.meta.run++;
    this.note({ kind: "session", item: "", level: -1, dist: 0, hold: 0, tick: 0 });
  }

  /** Deletes the whole log. */
  async clear(): Promise<void> {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    await this.writing;
    const old = this.meta.segments;
    this.rows.length = 0;
    this.meta.segments = 0;
    this.dirtyFrom = -1;
    for (let i = 0; i < old; i++) await this.storage.delete(SEGMENT_PREFIX + i);
    await this.storage.set(META_KEY, JSON.stringify(this.meta));
  }

  private schedule(): void {
    if (this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.debounceMs);
  }

  /** Writes unsaved rows now. */
  flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    if (this.dirtyFrom < 0) return this.writing;
    const from = this.dirtyFrom;
    this.dirtyFrom = -1;
    const segments = Math.ceil(this.rows.length / SEGMENT);
    const writes: [string, string][] = [];
    for (let i = from; i < segments; i++) {
      writes.push([SEGMENT_PREFIX + i, JSON.stringify(this.rows.slice(i * SEGMENT, (i + 1) * SEGMENT).map(pack))]);
    }
    this.meta.segments = segments;
    writes.push([META_KEY, JSON.stringify(this.meta)]);
    this.writing = this.writing
      .then(async () => {
        for (const [k, v] of writes) await this.storage.set(k, v);
      })
      .catch((e: unknown) => console.warn("stats save failed", e));
    return this.writing;
  }

  /** Flushes when the page is hidden or unloaded. */
  attach(doc: Document, win: Window): void {
    doc.addEventListener("visibilitychange", () => {
      if (doc.visibilityState === "hidden") void this.flush();
    });
    win.addEventListener("pagehide", () => void this.flush());
  }
}

const COLUMNS = ["run", "session", "time", "ms", "kind", "item", "level", "dist", "hold_ms", "tick", "active_ms"] as const;

/**
 * The log as CSV, one row per action. `ms` is the time since the run's
 * first row; `active_ms` is the same but leaving out breaks (gaps over
 * IDLE_MS, and the time between sessions), which is the clock to time
 * play by.
 */
export function statsCsv(rows: readonly StatRow[]): string {
  const out: string[] = [COLUMNS.join(",")];
  const start = new Map<number, number>();
  const active = new Map<number, { last: number; session: number; total: number }>();
  for (const r of rows) {
    if (!start.has(r.run)) start.set(r.run, r.at);
    const a = active.get(r.run) ?? { last: r.at, session: r.session, total: 0 };
    const gap = r.at - a.last;
    if (r.session === a.session && gap > 0 && gap <= IDLE_MS) a.total += gap;
    a.last = r.at;
    a.session = r.session;
    active.set(r.run, a);
    out.push(
      [r.run, r.session, new Date(r.at).toISOString(), r.at - start.get(r.run)!, r.kind, csvText(r.item), r.level, r.dist, r.hold, r.tick, a.total].join(","),
    );
  }
  return out.join("\n") + "\n";
}

/** Reads back a CSV the game exported (see statsCsv). */
export function parseStatsCsv(text: string): StatRow[] {
  const lines = text.trim().split("\n");
  const head = lines[0]!.split(",");
  const col = (name: string) => head.indexOf(name);
  const rows: StatRow[] = [];
  for (const line of lines.slice(1)) {
    // Quoted fields may hold commas and doubled quotes.
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"'));
    rows.push({
      run: Number(cells[col("run")]),
      session: Number(cells[col("session")]),
      at: Date.parse(cells[col("time")]!),
      kind: cells[col("kind")] as StatKind,
      item: cells[col("item")]!,
      level: Number(cells[col("level")]),
      dist: Number(cells[col("dist")]),
      hold: Number(cells[col("hold_ms")]),
      tick: Number(cells[col("tick")]),
    });
  }
  return rows;
}

function csvText(s: string): string {
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export interface Summary {
  /** Ms of play, leaving out breaks. */
  activeMs: number;
  sessions: number;
  /** Actions per kind. */
  count: Partial<Record<StatKind, number>>;
  /** All hand merges: same, recipe and spawner-making. */
  merges: number;
  /** Spawner taps that made an item. */
  taps: number;
  /** Median ms from the previous action to a merge being dropped. */
  mergeGap: number;
  /** Median ms from the previous action to a spawner tap. */
  tapGap: number;
  /** Median ms the finger was down for a merge (the drag itself). */
  mergeHold: number;
  /** Median tiles dragged for a merge. */
  mergeDist: number;
  /** Active ms when each era was reached, in order. */
  eras: number[];
}

/** Key numbers of one run, the ones a pace estimate needs. */
export function summarize(rows: readonly StatRow[], run: number): Summary {
  const sessions = new Set<number>();
  const count: Partial<Record<StatKind, number>> = {};
  const mergeGaps: number[] = [];
  const tapGaps: number[] = [];
  const holds: number[] = [];
  const dists: number[] = [];
  const eras: number[] = [];
  let active = 0;
  let last = -1;
  let lastSession = -1;
  for (const r of rows) {
    if (r.run !== run) continue;
    count[r.kind] = (count[r.kind] ?? 0) + 1;
    // A gap counts only within one session and only if short enough to be
    // play; the time from opening the game to the first action counts too.
    const gap = last >= 0 && r.session === lastSession ? r.at - last : -1;
    const playing = gap >= 0 && gap <= IDLE_MS;
    if (playing) active += gap;
    last = r.at;
    lastSession = r.session;
    if (r.kind === "session") {
      sessions.add(r.session);
      continue;
    }
    if (r.kind === "merge" || r.kind === "recipe" || r.kind === "spawner") {
      if (playing) mergeGaps.push(gap);
      holds.push(r.hold);
      dists.push(r.dist);
    } else if (r.kind === "spawn" && playing) tapGaps.push(gap);
    if (r.kind === "era") eras.push(active);
  }
  return {
    activeMs: active,
    sessions: sessions.size,
    count,
    merges: (count.merge ?? 0) + (count.recipe ?? 0) + (count.spawner ?? 0),
    taps: count.spawn ?? 0,
    mergeGap: median(mergeGaps),
    tapGap: median(tapGaps),
    mergeHold: median(holds),
    mergeDist: median(dists),
    eras,
  };
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}
