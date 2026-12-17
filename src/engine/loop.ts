// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The frame loop: fixed 60 Hz update steps, one draw per presented frame.
// When nothing moves on its own and there was no input for a while, the
// loop sleeps instead of waking the CPU 60–120 times a second; input or
// wake() starts it again at once. Time asleep is not replayed as update
// steps; hosts whose clocks must keep going get it through resumed().
// Time while the page is hidden doesn't count. A frame cap (setMaxFps) skips
// display refreshes, e.g. while only slow ambient motion moves.

export const STEP = 1 / 60;
/** Most steps run per frame, so a long stall doesn't freeze the page catching up. */
const MAX_STEPS = 8;

export interface LoopHost {
  update(dt: number): void;
  draw(): void;
  /** True while something moves on its own. */
  animating(): boolean;
  /** Seconds until something will move on its own again; the sleeping loop wakes then. */
  wakeIn?(): number;
  /** Called at the start of each frame the loop runs, with its time in ms. */
  frameStart?(t: number): void;
  /** Called when the loop goes to sleep. */
  slept?(): void;
  /** Called on the first frame after a sleep, before its update, with the seconds asleep that update() steps don't cover (hidden time left out). */
  resumed?(seconds: number): void;
  /** Called on the first frame after a sleep with what woke the loop: the cause given to wake(), or "timer" for wakeIn(). */
  woke?(cause: string): void;
}

export interface LoopOptions {
  requestFrame?: (cb: (t: number) => void) => number;
  now?: () => number;
  /** Milliseconds without input before the loop may sleep. */
  idleMs?: number;
  /** performance.now() of the last input. */
  lastInput?: () => number;
  /** Never sleep (the ?nosleep experiment). */
  neverSleep?: boolean;
  /** Starts a timer; returns a function that cancels it. */
  timer?: (ms: number, cb: () => void) => () => void;
}

export class Loop {
  private readonly host: LoopHost;
  private readonly requestFrame: (cb: (t: number) => void) => number;
  private readonly now: () => number;
  private readonly idleMs: number;
  private readonly lastInput: () => number;
  private readonly neverSleep: boolean;
  private readonly timer: (ms: number, cb: () => void) => () => void;
  private cancelTimer: (() => void) | null = null;
  private running = false;
  private scheduled = false;
  private last = -1;
  private lastPresent = -Infinity;
  private acc = 0;
  /** What woke the sleeping loop, for woke(). */
  private wakeCause = "other";
  /** Whether the last frame put the loop to sleep (until the next frame runs). */
  private asleep = false;
  /** When the loop went to sleep (its last frame's time) or the page came back while asleep (now()); -1 while hidden. */
  private sleptAt = -1;
  /** Milliseconds of this sleep already counted: the part of a step left over when it began, and time before the page was hidden. */
  private banked = 0;
  private hidden = false;
  /** Minimum milliseconds between presented frames (0 = every refresh). */
  minFrameMs = 0;
  /** Counters for the perf overlay. */
  readonly stats = { frames: 0, steps: 0, sleeps: 0, skipped: 0 };

  constructor(host: LoopHost, opts: LoopOptions = {}) {
    this.host = host;
    this.requestFrame = opts.requestFrame ?? ((cb) => requestAnimationFrame(cb));
    this.now = opts.now ?? (() => performance.now());
    this.idleMs = opts.idleMs ?? 2000;
    this.lastInput = opts.lastInput ?? (() => this.now());
    this.neverSleep = opts.neverSleep ?? false;
    this.timer =
      opts.timer ??
      ((ms, cb) => {
        const id = setTimeout(cb, ms);
        return () => clearTimeout(id);
      });
  }

  get sleeping(): boolean {
    return this.running && !this.scheduled;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = -1;
    this.schedule();
  }

  stop(): void {
    this.running = false;
    this.asleep = false;
    this.cancelTimer?.();
    this.cancelTimer = null;
  }

  /** Wakes a sleeping loop (input, a resize, a finished load); `cause` is passed on to the host's woke(). */
  wake(cause = "other"): void {
    if (!this.running || this.scheduled) return;
    this.wakeCause = cause;
    this.cancelTimer?.();
    this.cancelTimer = null;
    this.last = -1;
    this.schedule();
  }

  /** Tells the loop whether the page is hidden: time asleep while hidden isn't passed to resumed(). */
  setHidden(hidden: boolean): void {
    if (hidden === this.hidden) return;
    this.hidden = hidden;
    if (!this.asleep) return;
    if (hidden) {
      if (this.sleptAt >= 0) this.banked += this.now() - this.sleptAt;
      this.sleptAt = -1;
    } else this.sleptAt = this.now();
  }

  /** Milliseconds between frames under the current cap (0 when uncapped). */
  get capMs(): number {
    return this.minFrameMs > 0 ? this.minFrameMs + 2 : 0;
  }

  /** Caps presented frames per second (0 or Infinity = uncapped). */
  setMaxFps(fps: number): void {
    // A little under the period so a 60 Hz cap still presents every 60 Hz refresh.
    this.minFrameMs = fps > 0 && Number.isFinite(fps) ? 1000 / fps - 2 : 0;
  }

  private schedule(): void {
    this.scheduled = true;
    this.requestFrame((t) => this.frame(t));
  }

  private frame(t: number): void {
    this.scheduled = false;
    if (!this.running) return;
    if (t - this.lastPresent < this.minFrameMs) {
      this.stats.skipped++;
      this.schedule();
      return;
    }
    this.host.frameStart?.(t);
    if (this.asleep) {
      this.asleep = false;
      this.host.woke?.(this.wakeCause);
      const ms = this.banked + (this.sleptAt >= 0 ? Math.max(0, t - this.sleptAt) : 0);
      this.banked = 0;
      // The first update step below covers one STEP of it.
      const seconds = ms / 1000 - STEP;
      if (seconds > 0) this.host.resumed?.(seconds);
    }
    if (this.last < 0) this.last = t - STEP * 1000;
    this.acc += Math.min((t - this.last) / 1000, STEP * MAX_STEPS);
    this.last = t;
    let steps = 0;
    while (this.acc >= STEP - 1e-9 && steps < MAX_STEPS) {
      this.host.update(STEP);
      this.acc -= STEP;
      steps++;
    }
    if (steps === MAX_STEPS) this.acc = 0;
    this.stats.steps += steps;
    this.host.draw();
    this.stats.frames++;
    this.lastPresent = t;
    const idle = this.now() - this.lastInput() > this.idleMs;
    if (idle && !this.neverSleep && !this.host.animating()) {
      this.stats.sleeps++;
      this.asleep = true;
      this.banked = this.acc * 1000;
      this.acc = 0;
      this.sleptAt = this.hidden ? -1 : t;
      this.host.slept?.();
      const wakeIn = this.host.wakeIn?.() ?? Infinity;
      if (Number.isFinite(wakeIn)) this.cancelTimer = this.timer(Math.max(0, wakeIn * 1000), () => {
        this.cancelTimer = null;
        this.wake("timer");
      });
      return;
    }
    this.schedule();
  }
}
