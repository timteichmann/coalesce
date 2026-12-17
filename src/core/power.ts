// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The power log: one row per minute of play from the power meter
// (engine/power.ts), kept on the device across sessions and exported as
// CSV, so players can share what makes their phone hot or the game lag.
// Like the play stats it is kept apart from the save. Rows are stored in
// segments of SEGMENT rows, so a write only touches the newest segment;
// past MAX_SEGMENTS the oldest segment is dropped.

import type { Storage } from "../engine/storage.ts";
import { numberCsv, type PowerRow } from "../engine/power.ts";

const META_KEY = "power";
const SEGMENT_PREFIX = "power.";
export const SEGMENT = 100;
/** 50 hours of play at one row a minute. */
export const MAX_SEGMENTS = 30;
/** Rows added before they are written without waiting for the page to hide. */
const WRITE_EVERY = 5;

interface Meta {
  session: number;
  /** Index of the oldest kept segment. */
  first: number;
  /** Segments written, counting dropped ones. */
  next: number;
}

/** A stored row: when it ended (ms since 1970) and in which session, then the meter's figures. */
export type LoggedRow = PowerRow & { at: number; session: number };

function valid(r: unknown): r is LoggedRow {
  if (!r || typeof r !== "object" || Array.isArray(r)) return false;
  return Object.values(r).every((v) => typeof v === "number" && Number.isFinite(v)) && typeof (r as LoggedRow).at === "number";
}

export class PowerLog {
  /** Kept rows, oldest first; rows[0] is the first row of segment meta.first. */
  readonly rows: LoggedRow[] = [];
  private meta: Meta = { session: 0, first: 0, next: 0 };
  private readonly storage: Storage;
  private unsaved = 0;
  private writing: Promise<void> = Promise.resolve();

  private constructor(storage: Storage) {
    this.storage = storage;
  }

  /** Loads the log and starts a new session. A damaged log starts over, never fatal. */
  static async open(storage: Storage): Promise<PowerLog> {
    const log = new PowerLog(storage);
    try {
      const meta = JSON.parse((await storage.get(META_KEY)) ?? "null") as Partial<Meta> | null;
      if (meta && [meta.session, meta.first, meta.next].every((n) => Number.isInteger(n) && (n as number) >= 0) && meta.first! <= meta.next!) {
        log.meta = { session: meta.session!, first: meta.first!, next: meta.next! };
      }
      for (let i = log.meta.first; i < log.meta.next; i++) {
        const list = JSON.parse((await storage.get(SEGMENT_PREFIX + i)) ?? "[]") as unknown;
        // A short segment in the middle would shift every later row: start over.
        if (!Array.isArray(list) || !list.every(valid) || (i < log.meta.next - 1 && list.length !== SEGMENT)) throw new Error(`power log segment ${i} damaged`);
        log.rows.push(...list);
      }
    } catch (e) {
      console.warn("power log unreadable, starting a new one", e);
      log.rows.length = 0;
      for (let i = log.meta.first; i < log.meta.next; i++) await storage.delete(SEGMENT_PREFIX + i).catch(() => {});
      log.meta = { session: log.meta.session, first: log.meta.next, next: log.meta.next };
    }
    log.meta.session++;
    return log;
  }

  get session(): number {
    return this.meta.session;
  }

  /** Adds a row that ended `at` (ms since 1970). */
  add(row: PowerRow, at: number): void {
    this.rows.push({ at, session: this.meta.session, ...row });
    this.unsaved++;
    if (this.unsaved >= WRITE_EVERY) void this.flush();
  }

  /** Writes unsaved rows now. */
  flush(): Promise<void> {
    if (this.unsaved === 0) return this.writing;
    const fresh = this.unsaved;
    this.unsaved = 0;
    const writes: [string, string][] = [];
    const deletes: string[] = [];
    // The segments the fresh rows fall into.
    const total = this.rows.length;
    const firstSeg = Math.floor((total - fresh) / SEGMENT);
    const segs = Math.ceil(total / SEGMENT);
    for (let s = firstSeg; s < segs; s++) writes.push([SEGMENT_PREFIX + (this.meta.first + s), JSON.stringify(this.rows.slice(s * SEGMENT, (s + 1) * SEGMENT))]);
    this.meta.next = this.meta.first + segs;
    // Over the cap: drop whole segments from the front.
    while (this.meta.next - this.meta.first > MAX_SEGMENTS) {
      deletes.push(SEGMENT_PREFIX + this.meta.first);
      this.meta.first++;
      this.rows.splice(0, SEGMENT);
    }
    writes.push([META_KEY, JSON.stringify(this.meta)]);
    this.writing = this.writing
      .then(async () => {
        for (const [k, v] of writes) await this.storage.set(k, v);
        for (const k of deletes) await this.storage.delete(k);
      })
      .catch((e: unknown) => console.warn("power log save failed", e));
    return this.writing;
  }

  /** The log as CSV, with `about` lines (version, device…) as comments. */
  csv(about: readonly string[]): string {
    const rows = this.rows.map(({ at, session, ...rest }) => ({ session, at_s: Math.round(at / 1000), ...rest }));
    return numberCsv(rows, [
      ...about,
      "one row per minute of visible play; at_s = when it ended (s since 1970)",
      "awake_*_s = seconds the loop ran because of *; *_ms = total ms in a probed part (bake runs inside ground and items_layer, items_layer inside tiles, diff inside replay)",
    ]);
  }
}

export interface PowerSummary {
  /** Visible seconds logged. */
  seconds: number;
  /** Share of that time the loop was awake, 0–1. */
  awake: number;
  /** Frames per awake second. */
  fps: number;
  /** Average ms of our own work per frame. */
  work: number;
  /** Janky frames per minute. */
  janks: number;
  /** The probed part with the most ms in total, or "". */
  busiest: string;
  /** The reason the loop stayed awake longest, or "". */
  awakeFor: string;
}

/** Key figures over the given rows (e.g. the current session). */
export function summarizePower(rows: readonly PowerRow[]): PowerSummary {
  let seconds = 0;
  let awake = 0;
  let frames = 0;
  let work = 0;
  let janks = 0;
  const parts = new Map<string, number>();
  const reasons = new Map<string, number>();
  for (const r of rows) {
    seconds += r["visible_s"] ?? 0;
    awake += r["awake_s"] ?? 0;
    frames += r["frames"] ?? 0;
    work += r["work_ms"] ?? 0;
    janks += r["janks"] ?? 0;
    for (const [k, v] of Object.entries(r)) {
      const reason = /^awake_(.+)_s$/.exec(k);
      if (reason) reasons.set(reason[1]!, (reasons.get(reason[1]!) ?? 0) + v);
      else if (k.endsWith("_ms") && !k.endsWith("_max_ms") && !k.startsWith("work") && !k.startsWith("gap")) {
        parts.set(k.slice(0, -3), (parts.get(k.slice(0, -3)) ?? 0) + v);
      }
    }
  }
  return {
    seconds,
    awake: seconds > 0 ? Math.min(1, awake / seconds) : 0,
    fps: awake > 0 ? frames / awake : 0,
    work: frames > 0 ? work / frames : 0,
    janks: seconds > 0 ? janks / (seconds / 60) : 0,
    busiest: top(parts),
    awakeFor: top(reasons),
  };
}

function top(m: Map<string, number>): string {
  let best = "";
  let most = 0;
  for (const [k, v] of m) {
    if (v > most) {
      most = v;
      best = k;
    }
  }
  return best;
}
