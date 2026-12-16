// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The change to a new era, as a timeline the scene draws from. The goal
// item glows and throws sparks while a warm light builds up; at the peak
// of a flash the world switches over unseen: the interface takes the new
// era's look, the mist and the music change. When the spawners the era
// opens with are off screen, the camera glides to them as the flash fades.
// They then pop in one after another, a gleam sweeps over the new bars
// and the era's name shows on a title card.

import type { At } from "../game/rules.ts";

/** Seconds from the merge to the flash's peak, when the look changes. */
export const FLASH = 1.0;
/** Seconds between the spawners popping in. */
const STAGGER = 0.3;
/** How long the whole change takes, without a glide. */
export const LENGTH = 3.4;
/** Seconds the camera takes to glide to the new spawners; everything after waits that long. */
export const GLIDE = 0.8;

/** A point of the world, in world pixels. */
export interface Spot {
  readonly x: number;
  readonly y: number;
}

export class EraChange {
  t = 0;
  /** Whether the switch at the flash has been applied (the scene sets it). */
  switched = false;
  /** How many of the spawners have popped in so far (the scene counts). */
  shown = 0;
  readonly from: number;
  readonly to: number;
  readonly at: At;
  readonly spawners: readonly At[];
  /** Seconds the rest of the change waits for the camera: GLIDE once it glides, else 0. */
  delay = 0;
  private glide: { readonly from: Spot; readonly to: Spot; readonly start: number } | null = null;

  constructor(from: number, to: number, at: At, spawners: readonly At[]) {
    this.from = from;
    this.to = to;
    this.at = at;
    this.spawners = spawners;
  }

  update(dt: number): void {
    this.t += dt;
  }

  get done(): boolean {
    return this.t >= LENGTH + this.delay;
  }

  /** The camera glides from `from` to `to`, starting now; the spawners wait for it. */
  glideTo(from: Spot, to: Spot): void {
    this.glide = { from, to, start: this.t };
    this.delay = GLIDE;
  }

  /** The player took the camera: it stops gliding where it is. The timeline keeps its delay. */
  stopGlide(): void {
    this.glide = null;
  }

  /**
   * Where the camera is on its glide now, easing in and out, and whether
   * the glide is over (the scene then stops calling); null when there is
   * no glide.
   */
  camera(): { x: number; y: number; done: boolean } | null {
    const g = this.glide;
    if (!g) return null;
    const k = Math.min(1, Math.max(0, (this.t - g.start) / GLIDE));
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    if (k >= 1) this.glide = null;
    return { x: g.from.x + (g.to.x - g.from.x) * e, y: g.from.y + (g.to.y - g.from.y) * e, done: k >= 1 };
  }

  /** The era whose look the interface shows now. */
  get styleEra(): number {
    return this.t < FLASH ? this.from : this.to;
  }

  /** Light gathering on the goal, 0 to 1, until the flash. */
  get glow(): number {
    return this.t < FLASH ? (this.t / FLASH) ** 2 : Math.max(0, 1 - (this.t - FLASH) / 0.5);
  }

  /** Opacity of the screen-wide flash: up quickly to the peak, then down. */
  get flash(): number {
    const d = this.t - FLASH;
    if (d < -0.25 || d > 0.6) return 0;
    return d < 0 ? 1 + d / 0.25 : 1 - d / 0.6;
  }

  /** Time at which spawner i pops in. */
  appearsAt(i: number): number {
    return FLASH + 0.15 + this.delay + i * STAGGER;
  }

  /** Whether spawner i is still hidden. */
  hidden(i: number): boolean {
    return this.t < this.appearsAt(i);
  }

  /** Position of the gleam sweeping over the bars, 0 to 1, or -1 when not sweeping. */
  get sweep(): number {
    const k = (this.t - FLASH - 0.2) / 0.7;
    return k >= 0 && k <= 1 ? k : -1;
  }

  /** Opacity of the title card. */
  get title(): number {
    const a = this.t - FLASH - 0.3;
    if (a < 0) return 0;
    if (a < 0.3) return a / 0.3;
    const out = LENGTH + this.delay - this.t;
    return Math.max(0, Math.min(1, out / 0.4));
  }
}
