// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Visual effects on the map: items flying out of spawners and into
// machines, sliding when swapped or back home from a drop that can't be,
// popping when merged, sparkles, and the squash of a tapped spawner. Purely visual: nothing here touches the world or the save, so
// it may use Math.random. The rules have already moved things; effects
// only decide how they look on the way.

import type { At } from "../game/rules.ts";

export interface Flight {
  item: number;
  /** World pixels of the top-left at start and end. */
  fx: number;
  fy: number;
  to: At;
  t: number;
  duration: number;
  /** Flying into a machine: it shrinks away there and hides nothing. */
  into?: boolean;
}

/** Something sliding from `from` to its tile `to` (both in tiles, `from` maybe fractional). */
export interface Slide {
  /** The item sliding, or null for the structure whose top-left is `to`. */
  item: number | null;
  from: At;
  to: At;
  /** Tiles square it covers at `to`, hidden there while it slides. */
  size: number;
  t: number;
  duration: number;
}

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  key: string;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export class Effects {
  readonly flights: Flight[] = [];
  readonly slides: Slide[] = [];
  readonly sparks: Spark[] = [];
  readonly pops: { at: At; t: number; duration: number }[] = [];
  readonly squash: { at: At; t: number }[] = [];

  get busy(): boolean {
    return this.flights.length + this.slides.length + this.sparks.length + this.pops.length + this.squash.length > 0;
  }

  fly(item: number, fromTile: At, to: At): void {
    this.flights.push({ item, fx: fromTile.x * 16, fy: fromTile.y * 16 - 4, to, t: 0, duration: 0.28 });
  }

  /**
   * An item flying into a machine or container, `to` its middle in
   * (fractional) tiles: from its tile, or from `start` (world pixels of its
   * top-left), where the player let go of it.
   */
  feed(item: number, fromTile: At, to: At, start?: { x: number; y: number }): void {
    this.flights.push({ item, fx: start?.x ?? fromTile.x * 16, fy: start?.y ?? fromTile.y * 16, to, t: 0, duration: 0.24, into: true });
  }

  /** An item (or, for null, the structure `size` tiles square whose top-left is `to`) sliding from `from` to `to`. */
  slide(item: number | null, from: At, to: At, size = 1, duration = SLIDE): void {
    this.slides.push({ item, from, to, size, t: 0, duration });
  }

  pop(at: At, duration = 0.18): void {
    this.pops.push({ at, t: 0, duration });
  }

  tapSpawner(at: At): void {
    this.squash.push({ at, t: 0 });
  }

  sparkle(at: At, keys: string, count = 10): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 25 + Math.random() * 35;
      this.sparks.push({
        x: at.x * 16 + 8,
        y: at.y * 16 + 9,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 25,
        life: 0.35 + Math.random() * 0.25,
        key: keys[i % keys.length]!,
      });
    }
  }

  update(dt: number): void {
    for (const f of this.flights) f.t += dt;
    for (const s of this.slides) s.t += dt;
    for (const p of this.pops) p.t += dt;
    for (const q of this.squash) q.t += dt;
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 120 * dt;
      s.life -= dt;
    }
    prune(this.flights, (f) => f.t < f.duration);
    prune(this.slides, (s) => s.t < s.duration);
    prune(this.pops, (p) => p.t < p.duration);
    prune(this.squash, (q) => q.t < SQUASH);
    prune(this.sparks, (s) => s.life > 0);
  }

  /** Whether a tile's content is drawn by an effect instead (in flight or sliding there). */
  hides(x: number, y: number): boolean {
    return this.flights.some((f) => !f.into && f.to.x === x && f.to.y === y) || this.slides.some((s) => x >= s.to.x && y >= s.to.y && x < s.to.x + s.size && y < s.to.y + s.size);
  }

  /** Scale for a tile's content: a pop overshoots and settles. */
  scaleAt(x: number, y: number): number {
    for (const p of this.pops) {
      if (p.at.x === x && p.at.y === y) {
        const k = p.t / p.duration;
        return 1 + 0.35 * Math.sin(k * Math.PI) * (1 - k * 0.5);
      }
    }
    for (const q of this.squash) {
      if (q.at.x === x && q.at.y === y) return 1 - 0.12 * Math.sin((q.t / SQUASH) * Math.PI);
    }
    return 1;
  }

  /** Position of a flight now: an arc from the spawner to its tile, in world pixels. */
  flightPos(f: Flight): { x: number; y: number; scale: number } {
    const k = easeOut(Math.min(1, f.t / f.duration));
    const tx = f.to.x * 16;
    const ty = f.to.y * 16;
    const lift = Math.sin(k * Math.PI) * 10;
    return { x: f.fx + (tx - f.fx) * k, y: f.fy + (ty - f.fy) * k - lift, scale: f.into ? 1 - 0.6 * k : 0.6 + 0.4 * k };
  }

  slidePos(s: Slide): { x: number; y: number } {
    const k = easeOut(Math.min(1, s.t / s.duration));
    return { x: (s.from.x + (s.to.x - s.from.x) * k) * 16, y: (s.from.y + (s.to.y - s.from.y) * k) * 16 };
  }
}

const SLIDE = 0.14;
const SQUASH = 0.14;

function prune<T>(list: T[], keep: (v: T) => boolean): void {
  let j = 0;
  for (const v of list) if (keep(v)) list[j++] = v;
  list.length = j;
}
