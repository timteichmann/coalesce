// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// How far a menu or drawer has come in: it follows whether the menu is
// open, a little slower coming in than going out, so a closed menu is
// still drawn while it leaves. The menu decides how to show the amount
// (slide, fade); input goes by whether it is open, not by the animation.

/** Seconds to come in and to go out. */
export const REVEAL_IN = 0.2;
export const REVEAL_OUT = 0.14;

export class Reveal {
  /** 0 hidden … 1 fully in, linear in time. */
  t = 0;
  private shown = false;

  /** Moves towards shown or hidden by `dt` seconds. */
  follow(shown: boolean, dt: number): void {
    this.shown = shown;
    this.t = shown ? Math.min(1, this.t + dt / REVEAL_IN) : Math.max(0, this.t - dt / REVEAL_OUT);
  }

  /** Jumps to the end: fully in if shown, else gone. */
  settle(shown: boolean): void {
    this.shown = shown;
    this.t = shown ? 1 : 0;
  }

  /** Whether anything of it is to be drawn. */
  get visible(): boolean {
    return this.t > 0;
  }

  /** Whether it is still moving, so the loop must not sleep. */
  get busy(): boolean {
    return this.t !== (this.shown ? 1 : 0);
  }

  /**
   * How far in it looks, 0…1: coming in it decelerates (with `overshoot`,
   * it springs a little past 1 and back), going out it accelerates away.
   */
  amount(overshoot = false): number {
    const t = this.t;
    if (!this.shown) return t * t;
    if (!overshoot) return 1 - (1 - t) ** 3;
    // Ease-out-back.
    const c = 1.6;
    const u = t - 1;
    return 1 + (c + 1) * u * u * u + c * u * u;
  }

  /** Opacity to draw with: comes up quickly, so the slide reads more than the fade. */
  get alpha(): number {
    return Math.min(1, this.t * 2);
  }
}
