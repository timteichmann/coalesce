// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The change to a new era, as a timeline the scene draws from. The goal
// item glows and throws sparks while a warm light builds up; at the peak
// of a flash the world switches over unseen: the interface takes the new
// era's look, the mist and the music change. The spawners the era opens
// with then pop in one after another, a gleam sweeps over the new bars
// and the era's name shows on a title card.

import type { At } from "../game/rules.ts";

/** Seconds from the merge to the flash's peak, when the look changes. */
export const FLASH = 1.0;
/** Seconds between the spawners popping in. */
const STAGGER = 0.3;
/** How long the whole change takes. */
export const LENGTH = 3.4;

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
    return this.t >= LENGTH;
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
    return FLASH + 0.15 + i * STAGGER;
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
    const out = LENGTH - this.t;
    return Math.max(0, Math.min(1, out / 0.4));
  }
}
