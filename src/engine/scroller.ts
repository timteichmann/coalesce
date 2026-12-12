// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Scrolling for lists in menus, the same everywhere: the list follows the
// finger, a flick lets it glide on and slow down, the mouse wheel glides
// it a step, and a press during a glide stops it. Positions are logical
// pixels; draw at round(pos) so everything in the list moves together.

import { beyondTap, type PointerAt } from "./input.ts";

/** How fast a glide slows: its speed falls by e every 1/FRICTION seconds. */
export const FRICTION = 4;
/** A flick glides on a little faster than the finger moved. */
const FLING = 1.25;
/** Logical pixels one wheel step glides. */
export const WHEEL_STEP = 40;
/** Below this speed (logical px/s) a glide stops. */
const STOP = 6;
/** Finger moves older than this (seconds) don't count towards a flick's speed. */
const WINDOW = 0.1;

export class Scroller {
  /** How far the list is scrolled, 0…max. */
  pos = 0;
  /** Speed of a glide in logical px/s (positive scrolls down the list). */
  vel = 0;
  private max = 0;
  private grabbed: { y: number; pos: number; samples: { t: number; y: number }[] } | null = null;
  private readonly now: () => number;

  /** `now` gives seconds; tests pass their own clock. */
  constructor(now: () => number = () => performance.now() / 1000) {
    this.now = now;
  }

  /** The list is `content` pixels long in a view `view` pixels tall. */
  setRange(content: number, view: number): void {
    this.max = Math.max(0, content - view);
    this.clamp();
  }

  /** Back to the top, still. */
  reset(): void {
    this.pos = 0;
    this.vel = 0;
    this.grabbed = null;
  }

  /** A finger goes down at `y`; a glide stops. Returns whether one was stopped, so the press isn't taken as a tap. */
  grab(y: number): boolean {
    const gliding = this.vel !== 0;
    this.vel = 0;
    this.grabbed = { y, pos: this.pos, samples: [{ t: this.now(), y }] };
    return gliding;
  }

  /** The finger is at `y`: the list follows it. */
  drag(y: number): void {
    const g = this.grabbed;
    if (!g) return;
    this.pos = g.pos - (y - g.y);
    this.clamp();
    const t = this.now();
    g.samples.push({ t, y });
    while (g.samples.length > 2 && t - g.samples[0]!.t > WINDOW) g.samples.shift();
  }

  /** The finger lifts: if it was moving, the list glides on. */
  release(): void {
    const g = this.grabbed;
    this.grabbed = null;
    if (!g || g.samples.length < 2) return;
    const t = this.now();
    const first = g.samples[0]!;
    const last = g.samples[g.samples.length - 1]!;
    // A finger that rested before lifting doesn't flick.
    if (t - last.t > WINDOW / 2 || last.t <= first.t) return;
    this.vel = (-(last.y - first.y) / (last.t - first.t)) * FLING;
    if (Math.abs(this.vel) < STOP) this.vel = 0;
  }

  cancel(): void {
    this.grabbed = null;
  }

  /** Wheel steps (positive: down the list) glide it on, adding to a glide already going. */
  wheel(steps: number): void {
    this.vel += steps * WHEEL_STEP * FRICTION;
  }

  /** Moves a glide on by `dt` seconds. */
  update(dt: number): void {
    if (this.vel === 0 || this.grabbed) return;
    // Exact for exponential slowing, so the distance doesn't depend on the frame rate.
    const decay = Math.exp(-FRICTION * dt);
    this.pos += (this.vel * (1 - decay)) / FRICTION;
    this.vel *= decay;
    if (Math.abs(this.vel) < STOP) this.vel = 0;
    this.clamp();
  }

  /** Whether it is gliding, so the loop must not sleep. */
  get busy(): boolean {
    return this.vel !== 0;
  }

  private clamp(): void {
    // At an end, a glide heading out of the list stops.
    if (this.pos <= 0) {
      this.pos = 0;
      if (this.vel < 0) this.vel = 0;
    }
    if (this.pos >= this.max) {
      this.pos = this.max;
      if (this.vel > 0) this.vel = 0;
    }
  }
}

/**
 * A press in a scrolling list, the same in every list: a drag scrolls it
 * (after moving past the tap slop), a press that stops a glide only stops
 * it, and anything else is a tap.
 */
export class ListPress {
  readonly scroller: Scroller;
  private press: { start: PointerAt; moved: boolean } | null = null;

  constructor(scroller: Scroller) {
    this.scroller = scroller;
  }

  down(p: PointerAt): void {
    this.press = { start: p, moved: this.scroller.grab(p.y) };
  }

  move(p: PointerAt): void {
    const pr = this.press;
    if (!pr) return;
    if (!pr.moved && beyondTap(pr.start, p)) pr.moved = true;
    if (pr.moved) this.scroller.drag(p.y);
  }

  /** The finger lifts: a flick glides on. Returns whether the press was a tap. */
  up(): boolean {
    const pr = this.press;
    this.press = null;
    this.scroller.release();
    return !!pr && !pr.moved;
  }

  cancel(): void {
    this.press = null;
    this.scroller.cancel();
  }
}
