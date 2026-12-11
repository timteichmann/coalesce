// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The ?perf overlay: frame rate, worst gap between frames, our own work per
// frame, frames presented vs. skipped as unchanged, sleeps, input delay and
// timer lateness (how late a 100 ms timer fires: a sign the main thread is
// blocked). It is an HTML element over the canvas, so it never changes what
// the game draws. Figures cover the last half second.

export interface Counters {
  /** Frames the loop ran (update + draw). */
  frames: number;
  /** Of those, frames whose drawing reached the canvas. */
  presented: number;
  /** Times the loop went to sleep. */
  sleeps: number;
}

/** Collects one window of measurements; pure, so it can be tested. */
export class PerfWindow {
  private frames = 0;
  private workSum = 0;
  private workMax = 0;
  private gapMax = 0;
  private lastFrame = -1;
  private inputMax = 0;
  private pendingInput = -1;
  private lateMax = 0;

  /** A frame started at `t` (ms). */
  frameStart(t: number): void {
    if (this.lastFrame >= 0) this.gapMax = Math.max(this.gapMax, t - this.lastFrame);
    this.lastFrame = t;
    if (this.pendingInput >= 0) {
      this.inputMax = Math.max(this.inputMax, t - this.pendingInput);
      this.pendingInput = -1;
    }
  }

  /** The frame's own work took `ms`. */
  frameWork(ms: number): void {
    this.frames++;
    this.workSum += ms;
    this.workMax = Math.max(this.workMax, ms);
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
  take(seconds: number): { fps: number; gapMax: number; workAvg: number; workMax: number; inputMax: number; lateMax: number } {
    const out = {
      fps: this.frames / seconds,
      gapMax: this.gapMax,
      workAvg: this.frames > 0 ? this.workSum / this.frames : 0,
      workMax: this.workMax,
      inputMax: this.inputMax,
      lateMax: this.lateMax,
    };
    this.frames = 0;
    this.workSum = 0;
    this.workMax = 0;
    this.gapMax = 0;
    this.inputMax = 0;
    this.lateMax = 0;
    return out;
  }

  /** Forgets the last frame time, so a sleep doesn't count as a gap. */
  resetGap(): void {
    this.lastFrame = -1;
  }
}

const WINDOW_MS = 500;
const TIMER_MS = 100;

/** The overlay element and its timers. */
export class PerfOverlay {
  readonly window = new PerfWindow();
  private readonly el: HTMLElement;
  private readonly counters: () => Counters;
  private readonly extra: () => string;
  private last: Counters;
  private lastAt = performance.now();

  constructor(counters: () => Counters, extra: () => string = () => "") {
    this.counters = counters;
    this.extra = extra;
    this.last = { ...counters() };
    this.el = document.createElement("pre");
    this.el.style.cssText =
      "position:fixed;left:0;top:0;margin:0;padding:4px 6px;z-index:10;pointer-events:none;" +
      "font:11px/1.3 ui-monospace,monospace;color:#e8e6ef;background:rgba(19,21,31,0.75);white-space:pre";
    document.body.appendChild(this.el);
    let expected = performance.now() + TIMER_MS;
    const tick = () => {
      const now = performance.now();
      this.window.timerLate(Math.max(0, now - expected));
      expected = now + TIMER_MS;
      setTimeout(tick, TIMER_MS);
    };
    setTimeout(tick, TIMER_MS);
    setInterval(() => this.render(), WINDOW_MS);
  }

  private render(): void {
    const now = performance.now();
    const seconds = (now - this.lastAt) / 1000;
    this.lastAt = now;
    const w = this.window.take(seconds);
    const c = this.counters();
    const frames = c.frames - this.last.frames;
    const presented = c.presented - this.last.presented;
    const sleeps = c.sleeps - this.last.sleeps;
    this.last = { ...c };
    const lines = [
      `fps ${w.fps.toFixed(0).padStart(3)}  gap ${w.gapMax.toFixed(0)} ms`,
      `work ${w.workAvg.toFixed(1)} avg ${w.workMax.toFixed(1)} max ms`,
      `drawn ${presented}/${frames}  sleeps ${sleeps}`,
      `input ${w.inputMax.toFixed(0)} ms  timer +${w.lateMax.toFixed(0)} ms`,
    ];
    const more = this.extra();
    if (more) lines.push(more);
    this.el.textContent = lines.join("\n");
  }
}
