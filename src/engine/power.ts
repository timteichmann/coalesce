// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The power meter: what keeps the phone busy during normal play, summed into
// one row per minute for the power log (core/power.ts). Unlike the ?perf
// overlay it runs in every build, so it is built to cost next to nothing:
// no timers of its own (it never wakes a sleeping loop), a handful of
// additions per frame, and the probe's section times summed, not stored.
//
// Battery and heat come mostly from how long the CPU and GPU are kept busy,
// so a row records:
// - how long the loop was awake (frames running) versus asleep, and *why* it
//   stayed awake: the reason the scene gave (see Scene.busyReason), or
//   "input" while a recent touch keeps it up;
// - our own work per frame (update + draw) and each probed section's total;
// - frames run, sleeps, and janky frames (lag).
// Hosts add their own figures (frames presented, area repainted, items on
// the map, battery level…) when the row is taken.

import type { ProbeSink } from "./debug.ts";

/** One row per this many ms of visible play. */
export const ROW_MS = 60_000;
/** A frame gap above this counts as janky (1.5 frames at 60 Hz). */
export const JANK_MS = 25;
/** The loop's reason while it is kept up by recent input. */
export const INPUT = "input";

export type PowerRow = Record<string, number>;

export class PowerMeter implements ProbeSink {
  /** Start of the current row (ms, page clock); -1 while hidden. */
  private visibleSince = -1;
  /** Visible ms in the current row before the last time it was hidden. */
  private visibleMs = 0;
  private lastFrame = -1;
  private asleep = false;
  private reason = INPUT;
  private frames = 0;
  private sleeps = 0;
  private janks = 0;
  private gapMax = 0;
  private awakeMs = 0;
  private workMs = 0;
  private workMax = 0;
  /** Awake ms per reason; keys stay across rows so columns keep their order. */
  private readonly awake = new Map<string, number>();
  /** Per section: total ms and the longest single run. */
  private readonly sections = new Map<string, { sum: number; max: number }>();

  constructor(now: number) {
    this.visibleSince = now;
  }

  /** Whether the current row is due to be taken. */
  due(now: number): boolean {
    return this.visibleSince >= 0 && this.visibleMs + now - this.visibleSince >= ROW_MS;
  }

  /** A frame started at `t` (ms, page clock); the time since the last one counts as awake unless the loop slept. */
  frameStart(t: number): void {
    if (this.lastFrame >= 0 && !this.asleep) {
      const gap = t - this.lastFrame;
      if (gap > 0) {
        this.awakeMs += gap;
        this.awake.set(this.reason, (this.awake.get(this.reason) ?? 0) + gap);
        if (gap > this.gapMax) this.gapMax = gap;
        if (gap > JANK_MS) this.janks++;
      }
    }
    this.lastFrame = t;
    this.asleep = false;
    this.reason = INPUT;
    this.frames++;
  }

  /** Why the loop keeps running after this frame (null: nothing; it sleeps). Not called while input keeps it up. */
  because(reason: string | null): void {
    this.reason = reason ?? "none";
  }

  /** The loop went to sleep after this frame. */
  slept(): void {
    this.asleep = true;
    this.sleeps++;
  }

  section(name: string, ms: number): void {
    let s = this.sections.get(name);
    if (!s) this.sections.set(name, (s = { sum: 0, max: 0 }));
    s.sum += ms;
    if (ms > s.max) s.max = ms;
  }

  /** The frame's own work took `ms`. */
  frameEnd(ms: number): void {
    this.workMs += ms;
    if (ms > this.workMax) this.workMax = ms;
  }

  /** The page was hidden at `now`: time stops counting. */
  hide(now: number): void {
    if (this.visibleSince < 0) return;
    this.visibleMs += now - this.visibleSince;
    this.visibleSince = -1;
    this.lastFrame = -1;
  }

  /** The page is visible again at `now`. */
  show(now: number): void {
    if (this.visibleSince >= 0) return;
    this.visibleSince = now;
    this.lastFrame = -1;
  }

  /** Visible ms in the current row so far. */
  visible(now: number): number {
    return this.visibleMs + (this.visibleSince >= 0 ? now - this.visibleSince : 0);
  }

  /** The current row's figures so far, without starting a new row. */
  peek(now: number): PowerRow {
    const awakeS = this.awakeMs / 1000;
    const row: PowerRow = {
      visible_s: this.visible(now) / 1000,
      awake_s: awakeS,
      frames: this.frames,
      fps_awake: awakeS > 0 ? this.frames / awakeS : 0,
      sleeps: this.sleeps,
      janks: this.janks,
      gap_max_ms: this.gapMax,
      work_ms: this.workMs,
      work_avg_ms: this.frames > 0 ? this.workMs / this.frames : 0,
      work_max_ms: this.workMax,
    };
    for (const [reason, ms] of this.awake) row[`awake_${reason}_s`] = ms / 1000;
    for (const [name, s] of this.sections) {
      row[`${name}_ms`] = s.sum;
      row[`${name}_max_ms`] = s.max;
    }
    return row;
  }

  /** The current row's figures, then starts the next row. */
  take(now: number): PowerRow {
    const row = this.peek(now);
    for (const reason of this.awake.keys()) this.awake.set(reason, 0);
    for (const s of this.sections.values()) {
      s.sum = 0;
      s.max = 0;
    }
    this.visibleMs = 0;
    if (this.visibleSince >= 0) this.visibleSince = now;
    this.frames = 0;
    this.sleeps = 0;
    this.janks = 0;
    this.gapMax = 0;
    this.awakeMs = 0;
    this.workMs = 0;
    this.workMax = 0;
    return row;
  }
}

/** Sends probe sections to several sinks (the power meter and the ?perf overlay). */
export function fanOut(sinks: readonly ProbeSink[]): ProbeSink | null {
  if (sinks.length === 0) return null;
  if (sinks.length === 1) return sinks[0]!;
  return { section: (name, ms) => sinks.forEach((s) => s.section(name, ms)) };
}

/** CSV of number rows with `#` comment lines first; columns in first-seen order, empty where a row lacks one. */
export function numberCsv(rows: readonly Record<string, number>[], comments: readonly string[] = []): string {
  const cols: string[] = [];
  const seen = new Set<string>();
  for (const r of rows) {
    for (const k of Object.keys(r)) {
      if (!seen.has(k)) {
        seen.add(k);
        cols.push(k);
      }
    }
  }
  const lines = comments.map((c) => `# ${c.replace(/\n/g, " ")}`);
  lines.push(cols.join(","));
  for (const r of rows) lines.push(cols.map((c) => (r[c] === undefined ? "" : csvNumber(r[c]!))).join(","));
  return lines.join("\n") + "\n";
}

/** A number for CSV: integers as they are, others to three places without trailing zeros. */
export function csvNumber(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/\.?0+$/, "");
}
