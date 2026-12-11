// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The ?perf tools (debug builds only, see debug.ts):
// - An overlay with frame rate, worst gap between frames, janky frames
//   (more than JANK_MS apart), our own work per frame, the time of each
//   probed section (avg/max per frame), frames presented vs. skipped as
//   unchanged, sleeps, input delay, timer lateness (how late a 100 ms
//   timer fires: a sign the main thread is blocked) and gauges such as
//   items on the map, draw calls or cached chunk memory. Figures cover the
//   last half second.
// - A session log: the same figures every LOG_MS for the whole session, to
//   see what changes as a game goes on. "Save log" downloads it as CSV.
// The overlay is an HTML element over the canvas, so it never changes what
// the game draws.

import type { ProbeSink } from "./debug.ts";
import { downloadText } from "./files.ts";

export interface Counters {
  /** Frames the loop ran (update + draw). */
  frames: number;
  /** Of those, frames whose drawing reached the canvas. */
  presented: number;
  /** Times the loop went to sleep. */
  sleeps: number;
}

/** A frame gap above this counts as janky (1.5 frames at 60 Hz). */
export const JANK_MS = 25;

export interface SectionStat {
  /** Average ms per frame (frames without the section count as 0). */
  avg: number;
  /** Most ms in one frame. */
  max: number;
}

export interface WindowStats {
  fps: number;
  gapMax: number;
  janks: number;
  workAvg: number;
  workMax: number;
  inputMax: number;
  lateMax: number;
  sections: Map<string, SectionStat>;
}

/** Collects one window of measurements; pure, so it can be tested. */
export class PerfWindow implements ProbeSink {
  private frames = 0;
  private workSum = 0;
  private workMax = 0;
  private gapMax = 0;
  private janks = 0;
  private lastFrame = -1;
  private inputMax = 0;
  private pendingInput = -1;
  private lateMax = 0;
  /** Section times of the frame in progress. */
  private readonly current = new Map<string, number>();
  /** Section totals and per-frame maxima of the window; kept across windows so the order stays put. */
  private readonly totals = new Map<string, { sum: number; max: number }>();

  /** A frame started at `t` (ms). */
  frameStart(t: number): void {
    if (this.lastFrame >= 0) {
      const gap = t - this.lastFrame;
      this.gapMax = Math.max(this.gapMax, gap);
      if (gap > JANK_MS) this.janks++;
    }
    this.lastFrame = t;
    if (this.pendingInput >= 0) {
      this.inputMax = Math.max(this.inputMax, t - this.pendingInput);
      this.pendingInput = -1;
    }
  }

  /** Section `name` took `ms` in the frame in progress (it may run several times). */
  section(name: string, ms: number): void {
    this.current.set(name, (this.current.get(name) ?? 0) + ms);
  }

  /** The frame's own work took `ms`; ends the frame. */
  frameWork(ms: number): void {
    this.frames++;
    this.workSum += ms;
    this.workMax = Math.max(this.workMax, ms);
    for (const [name, v] of this.current) {
      let t = this.totals.get(name);
      if (!t) this.totals.set(name, (t = { sum: 0, max: 0 }));
      t.sum += v;
      t.max = Math.max(t.max, v);
    }
    this.current.clear();
  }

  /** Input arrived at `t` (ms); the next frame start measures the delay. */
  input(t: number): void {
    if (this.pendingInput < 0) this.pendingInput = t;
  }

  /** A timer fired `ms` late. */
  timerLate(ms: number): void {
    this.lateMax = Math.max(this.lateMax, ms);
  }

  /** Summarises `seconds` of measurements and starts a new window. */
  take(seconds: number): WindowStats {
    const sections = new Map<string, SectionStat>();
    for (const [name, t] of this.totals) {
      sections.set(name, { avg: this.frames > 0 ? t.sum / this.frames : 0, max: t.max });
      t.sum = 0;
      t.max = 0;
    }
    const out = {
      fps: this.frames / seconds,
      gapMax: this.gapMax,
      janks: this.janks,
      workAvg: this.frames > 0 ? this.workSum / this.frames : 0,
      workMax: this.workMax,
      inputMax: this.inputMax,
      lateMax: this.lateMax,
      sections,
    };
    this.frames = 0;
    this.workSum = 0;
    this.workMax = 0;
    this.gapMax = 0;
    this.janks = 0;
    this.inputMax = 0;
    this.lateMax = 0;
    return out;
  }

  /** Forgets the last frame time, so a sleep doesn't count as a gap. */
  resetGap(): void {
    this.lastFrame = -1;
  }
}

/** Rows of named numbers over a session, kept up to a limit (oldest dropped); pure. */
export class PerfLog {
  readonly rows: Record<string, number>[] = [];
  private readonly limit: number;
  /** Rows dropped for the limit. */
  dropped = 0;

  constructor(limit: number) {
    this.limit = limit;
  }

  add(row: Record<string, number>): void {
    this.rows.push(row);
    while (this.rows.length > this.limit) {
      this.rows.shift();
      this.dropped++;
    }
  }

  /** CSV with `#` comment lines first; columns in first-seen order, empty where a row lacks one. */
  csv(comments: readonly string[] = []): string {
    const cols: string[] = [];
    const seen = new Set<string>();
    for (const r of this.rows) {
      for (const k of Object.keys(r)) {
        if (!seen.has(k)) {
          seen.add(k);
          cols.push(k);
        }
      }
    }
    const lines = comments.map((c) => `# ${c.replace(/\n/g, " ")}`);
    if (this.dropped > 0) lines.push(`# ${this.dropped} oldest rows dropped`);
    lines.push(cols.join(","));
    for (const r of this.rows) lines.push(cols.map((c) => (r[c] === undefined ? "" : round(r[c]!))).join(","));
    return lines.join("\n") + "\n";
  }
}

function round(v: number): string {
  return Number.isInteger(v) ? String(v) : v.toFixed(3).replace(/\.?0+$/, "");
}

/** A window's figures as one log row. */
export function logRow(seconds: number, w: WindowStats, counts: Counters, gauges: Record<string, number>): Record<string, number> {
  const row: Record<string, number> = {
    t_s: seconds,
    fps: w.fps,
    gap_max_ms: w.gapMax,
    janks: w.janks,
    work_avg_ms: w.workAvg,
    work_max_ms: w.workMax,
    frames: counts.frames,
    drawn: counts.presented,
    sleeps: counts.sleeps,
    input_max_ms: w.inputMax,
    timer_late_ms: w.lateMax,
  };
  for (const [name, s] of w.sections) {
    row[`${name}_avg_ms`] = s.avg;
    row[`${name}_max_ms`] = s.max;
  }
  for (const [k, v] of Object.entries(gauges)) row[k] = v;
  return row;
}

const WINDOW_MS = 500;
const LOG_MS = 5000;
/** Twelve hours of log rows. */
const LOG_ROWS = (12 * 3600 * 1000) / LOG_MS;
const TIMER_MS = 100;

/** Running counters minus those at the last call. */
class Delta {
  private readonly counters: () => Counters;
  private last: Counters;
  constructor(counters: () => Counters) {
    this.counters = counters;
    this.last = { ...counters() };
  }
  take(): Counters {
    const c = this.counters();
    const d = { frames: c.frames - this.last.frames, presented: c.presented - this.last.presented, sleeps: c.sleeps - this.last.sleeps };
    this.last = { ...c };
    return d;
  }
}

export interface PerfSources {
  counters: () => Counters;
  /** Figures read every half second (items, draws, memory…). */
  gauges: () => Record<string, number>;
  /** Lines describing the session for the log's header (version, device…). */
  about: () => string[];
}

/** The overlay element, its timers and the session log. Feed it like a PerfWindow. */
export class PerfOverlay implements ProbeSink {
  readonly log = new PerfLog(LOG_ROWS);
  private readonly view = new PerfWindow();
  private readonly long = new PerfWindow();
  private readonly src: PerfSources;
  private readonly el: HTMLElement;
  private readonly text: HTMLElement;
  private readonly viewCounts: Delta;
  private readonly logCounts: Delta;
  private readonly started = performance.now();
  private viewAt = this.started;
  private logAt = this.started;

  constructor(src: PerfSources) {
    this.src = src;
    this.viewCounts = new Delta(src.counters);
    this.logCounts = new Delta(src.counters);
    this.el = document.createElement("div");
    this.el.style.cssText =
      "position:fixed;left:0;top:0;z-index:10;pointer-events:none;padding:4px 6px;" +
      "font:11px/1.3 ui-monospace,monospace;color:#e8e6ef;background:rgba(19,21,31,0.75)";
    this.text = document.createElement("pre");
    this.text.style.cssText = "margin:0;white-space:pre";
    const save = document.createElement("button");
    save.textContent = "Save log";
    save.style.cssText = "pointer-events:auto;margin-top:3px;font:inherit;color:inherit;background:#2a2d40;border:1px solid #555a78;padding:2px 8px";
    save.addEventListener("click", () => this.download());
    this.el.append(this.text, save);
    document.body.appendChild(this.el);
    let expected = performance.now() + TIMER_MS;
    const tick = () => {
      const now = performance.now();
      const late = Math.max(0, now - expected);
      this.view.timerLate(late);
      this.long.timerLate(late);
      expected = now + TIMER_MS;
      setTimeout(tick, TIMER_MS);
    };
    setTimeout(tick, TIMER_MS);
    setInterval(() => this.render(), WINDOW_MS);
  }

  frameStart(t: number): void {
    this.view.frameStart(t);
    this.long.frameStart(t);
  }
  section(name: string, ms: number): void {
    this.view.section(name, ms);
    this.long.section(name, ms);
  }
  frameWork(ms: number): void {
    this.view.frameWork(ms);
    this.long.frameWork(ms);
  }
  input(t: number): void {
    this.view.input(t);
    this.long.input(t);
  }
  resetGap(): void {
    this.view.resetGap();
    this.long.resetGap();
  }

  /** Downloads the session log as CSV. */
  download(): void {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, "-");
    downloadText(`coalesce-perf-${stamp}.csv`, this.log.csv(this.src.about()), "text/csv");
  }

  private render(): void {
    const now = performance.now();
    const w = this.view.take((now - this.viewAt) / 1000);
    this.viewAt = now;
    const c = this.viewCounts.take();
    const gauges = this.src.gauges();
    if (now - this.logAt >= LOG_MS) {
      const lw = this.long.take((now - this.logAt) / 1000);
      this.logAt = now;
      this.log.add(logRow(Math.round((now - this.started) / 1000), lw, this.logCounts.take(), gauges));
    }
    const lines = [
      `fps ${w.fps.toFixed(0).padStart(3)}  gap ${w.gapMax.toFixed(0)} ms  jank ${w.janks}`,
      `work ${w.workAvg.toFixed(1)} avg ${w.workMax.toFixed(1)} max ms`,
    ];
    // Sections as avg/max ms, three to a line.
    const parts = [...w.sections].map(([name, s]) => `${name} ${s.avg.toFixed(1)}/${s.max.toFixed(1)}`);
    for (let i = 0; i < parts.length; i += 3) lines.push(" " + parts.slice(i, i + 3).join("  "));
    lines.push(`drawn ${c.presented}/${c.frames}  sleeps ${c.sleeps}`);
    lines.push(`input ${w.inputMax.toFixed(0)} ms  timer +${w.lateMax.toFixed(0)} ms`);
    const g = Object.entries(gauges).map(([k, v]) => `${k} ${Number.isInteger(v) ? v : v.toFixed(2)}`);
    for (let i = 0; i < g.length; i += 3) lines.push(g.slice(i, i + 3).join("  "));
    const up = Math.floor((now - this.started) / 1000);
    lines.push(`up ${Math.floor(up / 60)}:${String(up % 60).padStart(2, "0")}  log ${this.log.rows.length} rows`);
    this.text.textContent = lines.join("\n");
  }
}
