// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Visual effects on the map: items flying out of spawners and into
// machines, sliding when swapped or back home from a drop that can't be,
// popping (with a squash and stretch and a white flash) when merged,
// expanding rings, shaped sparks, names floating up from a discovery, and
// the squash of a tapped spawner. Everything here is one-shot: once it
// has played the loop may sleep again. Purely visual: nothing here touches the world or the save, so
// it may use Math.random. The rules have already moved things; effects
// only decide how they look on the way.
//
// Each effect remembers whether the world made it (machines, belts) or the
// player did, and the loop is only kept up for effects near the view:
// world ones may run at the host's slower ambient frame rate, and ones out
// of sight play on through skip() while the loop sleeps.

import type { Bounds } from "../engine/camera.ts";
import { STEP } from "../engine/loop.ts";
import { Sprite } from "../engine/sprites.ts";
import type { At } from "../game/rules.ts";

export interface Flight {
  /** Made by the world (a machine or belt at work), not by the player. */
  world: boolean;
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
  /** Made by the world (a machine or belt at work), not by the player. */
  world: boolean;
  /** The item sliding, or null for the structure on `to`. */
  item: number | null;
  from: At;
  to: At;
  t: number;
  duration: number;
}

export interface Spark {
  /** Made by the world (a machine or belt at work), not by the player. */
  world: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  key: string;
  /** 0 a dot, 1 a small plus, 2 a four-pointed star. */
  shape: number;
}

/** A pixel ring growing from `r0` to `r1` world pixels about (x, y), fading as it goes. */
export interface Ring {
  /** Made by the world (a machine or belt at work), not by the player. */
  world: boolean;
  x: number;
  y: number;
  r0: number;
  r1: number;
  key: string;
  t: number;
  duration: number;
  /** Seconds before it starts. */
  delay: number;
}

/** Words floating up from a world point (its middle), e.g. the name of a new find. */
export interface Label {
  /** Made by the world (a machine or belt at work), not by the player. */
  world: boolean;
  text: string;
  x: number;
  y: number;
  t: number;
  duration: number;
}

export interface Pop {
  /** Made by the world (a machine or belt at work), not by the player. */
  world: boolean;
  at: At;
  t: number;
  duration: number;
  /** Squash and stretch strength, 0 for a plain bump. */
  wobble: number;
  /** Seconds of white flash at the start. */
  flash: number;
}

const easeOut = (t: number) => 1 - (1 - t) ** 3;

export class Effects {
  readonly flights: Flight[] = [];
  readonly slides: Slide[] = [];
  readonly sparks: Spark[] = [];
  readonly pops: Pop[] = [];
  readonly squash: { at: At; t: number; world: boolean }[] = [];
  /** While true, new effects are the world's (see busyIn). */
  byWorld = false;
  readonly rings: Ring[] = [];
  readonly labels: Label[] = [];

  get busy(): boolean {
    return this.count > 0;
  }

  /** Effects playing, for the perf overlay. */
  get count(): number {
    return this.flights.length + this.slides.length + this.sparks.length + this.pops.length + this.squash.length + this.rings.length + this.labels.length;
  }

  fly(item: number, fromTile: At, to: At): void {
    this.flights.push({ item, fx: fromTile.x * 16, fy: fromTile.y * 16 - 4, to, t: 0, duration: 0.28, world: this.byWorld });
  }

  /**
   * An item flying into a machine or container, `to` its middle in
   * (fractional) tiles: from its tile, or from `start` (world pixels of its
   * top-left), where the player let go of it.
   */
  feed(item: number, fromTile: At, to: At, start?: { x: number; y: number }): void {
    this.flights.push({ item, fx: start?.x ?? fromTile.x * 16, fy: start?.y ?? fromTile.y * 16, to, t: 0, duration: 0.24, into: true, world: this.byWorld });
  }

  /** An item (or, for null, the structure on `to`) sliding from `from` to `to`. */
  slide(item: number | null, from: At, to: At, duration = SLIDE): void {
    this.slides.push({ item, from, to, t: 0, duration, world: this.byWorld });
  }

  pop(at: At, duration = 0.18, wobble = 0, flash = 0, world = this.byWorld): void {
    this.pops.push({ at, t: 0, duration, wobble, flash, world });
  }

  /** A ring about the middle of tile `at` (tiles, may be fractional). */
  ring(at: At, r0: number, r1: number, key: string, duration = 0.32, delay = 0): void {
    this.rings.push({ x: at.x * 16 + 8, y: at.y * 16 + 8, r0, r1, key, t: -delay, duration, delay, world: this.byWorld });
  }

  /** Words floating up from above tile `at`. */
  label(at: At, text: string, duration = 1.6): void {
    this.labels.push({ text, x: at.x * 16 + 8, y: at.y * 16, t: 0, duration, world: this.byWorld });
  }

  tapSpawner(at: At): void {
    this.squash.push({ at, t: 0, world: this.byWorld });
  }

  /** Sparks bursting from tile `at`; `shape` as in Spark, `speed` scales how far they fly. */
  sparkle(at: At, keys: string, count = 10, shape = 0, speed = 1): void {
    for (let i = 0; i < count; i++) {
      const a = ((i + Math.random() * 0.6) / count) * Math.PI * 2;
      const v = (25 + Math.random() * 35) * speed;
      this.sparks.push({
        x: at.x * 16 + 8,
        y: at.y * 16 + 9,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 25,
        life: 0.35 + Math.random() * 0.25,
        key: keys[i % keys.length]!,
        shape: shape === 2 && i % 3 !== 0 ? 1 : shape,
        world: this.byWorld,
      });
    }
  }

  update(dt: number): void {
    for (const f of this.flights) f.t += dt;
    for (const r of this.rings) r.t += dt;
    for (const l of this.labels) l.t += dt;
    for (const s of this.slides) s.t += dt;
    for (const p of this.pops) p.t += dt;
    // Landing on its tile: a little bump, starting now.
    for (const f of this.flights) if (!f.into && f.t >= f.duration && f.t - dt < f.duration) this.pop(f.to, 0.12, 0, 0, f.world);
    for (const q of this.squash) q.t += dt;
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 120 * dt;
      // Air drag, so a burst opens fast and then hangs a moment.
      s.vx *= Math.exp(-3 * dt);
      s.life -= dt;
    }
    prune(this.flights, (f) => f.t < f.duration);
    prune(this.slides, (s) => s.t < s.duration);
    prune(this.pops, (p) => p.t < p.duration);
    prune(this.squash, (q) => q.t < SQUASH);
    prune(this.sparks, (s) => s.life > 0);
    prune(this.rings, (r) => r.t < r.duration);
    prune(this.labels, (l) => l.t < l.duration);
  }

  /**
   * What effects near `view` (world pixels) keep the loop up for:
   * "player" if any of the player's, else "world" if any of the world's,
   * else null. Labels always count: they are rare and may be wide.
   */
  busyIn(view: Bounds): "player" | "world" | null {
    const x0 = view.x - NEAR;
    const y0 = view.y - NEAR;
    const x1 = view.x + view.w + NEAR;
    const y1 = view.y + view.h + NEAR;
    // Whether a box (world pixels) is near the view.
    const near = (ax: number, ay: number, bx: number, by: number) => Math.max(ax, bx) + 16 > x0 && Math.min(ax, bx) < x1 && Math.max(ay, by) + 16 > y0 && Math.min(ay, by) < y1;
    let world = false;
    const seen = (w: boolean) => {
      world ||= w;
      return !w;
    };
    for (const l of this.labels) if (seen(l.world)) return "player";
    for (const f of this.flights) if (near(f.fx, f.fy, f.to.x * 16, f.to.y * 16) && seen(f.world)) return "player";
    for (const sl of this.slides) if (near(sl.from.x * 16, sl.from.y * 16, sl.to.x * 16, sl.to.y * 16) && seen(sl.world)) return "player";
    for (const p of this.pops) if (near(p.at.x * 16, p.at.y * 16, p.at.x * 16, p.at.y * 16) && seen(p.world)) return "player";
    for (const q of this.squash) if (near(q.at.x * 16, q.at.y * 16, q.at.x * 16, q.at.y * 16) && seen(q.world)) return "player";
    for (const sp of this.sparks) if (near(sp.x - 8, sp.y - 8, sp.x - 8, sp.y - 8) && seen(sp.world)) return "player";
    for (const r of this.rings) if (near(r.x - 8 - r.r1, r.y - 8 - r.r1, r.x - 8 + r.r1, r.y - 8 + r.r1) && seen(r.world)) return "player";
    return world ? "world" : null;
  }

  /**
   * Plays `seconds` on in update steps, as if the loop had run: for
   * effects out of sight while it slept. Past the longest effect, all end.
   */
  skip(seconds: number): void {
    if (seconds > LONGEST) seconds = LONGEST;
    // Less than a microsecond left is rounding, not a step.
    while (seconds > 1e-6 && this.count > 0) {
      const dt = Math.min(STEP, seconds);
      this.update(dt);
      seconds -= dt;
    }
  }

  /** Whether a tile's content is drawn by an effect instead (in flight or sliding there). */
  hides(x: number, y: number): boolean {
    return this.flights.some((f) => !f.into && f.to.x === x && f.to.y === y) || this.slides.some((s) => s.to.x === x && s.to.y === y);
  }

  /** Adds the tiles whose content an effect hides, moves or flashes right now, as `index(x, y)`, to `out`. */
  tilesInPlay(out: Set<number>, index: (x: number, y: number) => number): void {
    for (const p of this.pops) out.add(index(p.at.x, p.at.y));
    for (const q of this.squash) out.add(index(q.at.x, q.at.y));
    for (const f of this.flights) if (!f.into) out.add(index(f.to.x, f.to.y));
    for (const s of this.slides) out.add(index(s.to.x, s.to.y));
  }

  /** Scale for a tile's content: a pop overshoots and settles. */
  scaleAt(x: number, y: number): number {
    return this.lookAt(x, y).sx;
  }

  /**
   * How a tile's content looks now: width and height scale (a pop grows
   * and settles, a merge pop squashes wide, stretches tall and wobbles
   * out) and how much of a white flash lies over it.
   */
  lookAt(x: number, y: number): { sx: number; sy: number; flash: number } {
    for (const p of this.pops) {
      if (p.at.x === x && p.at.y === y) {
        const k = Math.min(1, p.t / p.duration);
        const s = 1 + 0.35 * Math.sin(k * Math.PI) * (1 - k * 0.5);
        const w = p.wobble * Math.exp(-3.5 * k) * Math.cos(k * Math.PI * 3);
        const flash = p.flash > 0 ? Math.max(0, 1 - p.t / p.flash) : 0;
        return { sx: s * (1 + w), sy: s * (1 - w), flash };
      }
    }
    for (const q of this.squash) {
      if (q.at.x === x && q.at.y === y) {
        const s = 1 - 0.12 * Math.sin((q.t / SQUASH) * Math.PI);
        return { sx: s, sy: s, flash: 0 };
      }
    }
    return NO_LOOK;
  }

  /** A ring's radius and opacity now, or null before it starts. */
  ringNow(r: Ring): { radius: number; alpha: number } | null {
    if (r.t < 0) return null;
    const k = easeOut(r.t / r.duration);
    return { radius: Math.round(r.r0 + (r.r1 - r.r0) * k), alpha: 1 - (r.t / r.duration) ** 2 };
  }

  /** A label's rise (world pixels up) and opacity now: it pops in, drifts up, and fades at the end. */
  labelNow(l: Label): { rise: number; alpha: number; scale: number } {
    const k = l.t / l.duration;
    const inK = Math.min(1, l.t / 0.15);
    return { rise: 6 + 10 * easeOut(k), alpha: Math.min(1, (1 - k) / 0.3), scale: inK < 1 ? 0.6 + 0.4 * inK + 0.15 * Math.sin(inK * Math.PI) : 1 };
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

const NO_LOOK = { sx: 1, sy: 1, flash: 0 } as const;
/** World pixels around the view where an effect still keeps the loop up: sparks (which fly some 30 at most) and flights' arcs reach into it from there. */
const NEAR = 32;
/** Seconds at least as long as any effect plays (a label's 1.6 s and a delayed ring included). */
const LONGEST = 3;

const SLIDE = 0.14;
const SQUASH = 0.14;

function prune<T>(list: T[], keep: (v: T) => boolean): void {
  let j = 0;
  for (const v of list) if (keep(v)) list[j++] = v;
  list.length = j;
}

const ringSprites = new Map<string, Sprite>();

/** A one-pixel pixel-art circle of radius `r` world pixels in a palette colour, made once per size and colour. */
export function ringSprite(r: number, key: string): Sprite {
  const id = `${r}:${key}`;
  let s = ringSprites.get(id);
  if (!s) {
    const n = r * 2 + 1;
    const rows = Array.from({ length: n }, (_, y) =>
      Array.from({ length: n }, (_, x) => {
        const d = Math.hypot(x - r, y - r);
        return d <= r + 0.5 && d > r - 0.5 ? key : ".";
      }).join(""),
    );
    s = new Sprite(`ring${id}`, rows);
    ringSprites.set(id, s);
  }
  return s;
}
