// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Life in the wild around the land: rabbits that sit and hop about (and
// bolt when a finger comes close), butterflies that flit between flowers,
// and now and then a few birds flying over. Purely visual, like fx.ts.
// Animals rest most of the time and move in short bursts, so the frame
// loop can still sleep in between: nextIn() tells it when to wake. Without
// touches for a while they settle down altogether, so an idle game sleeps
// like before.
// Times are absolute seconds from a clock, not summed frame steps, because
// no steps run while the loop sleeps.

import { random, type Seeded } from "../engine/rng.ts";
import { MAP } from "../game/world.ts";
import { TILE, type Terrain } from "./ground.ts";

export interface Rabbit {
  x: number;
  y: number;
  /** Hop from and to, in tiles, and when it started. */
  fromX: number;
  fromY: number;
  start: number;
  /** When the next hop starts. */
  next: number;
  hopsLeft: number;
  right: boolean;
}

export interface Butterfly {
  x: number;
  y: number;
  fromX: number;
  fromY: number;
  start: number;
  next: number;
  /** Petal colour offset, so they don't all flap in step. */
  phase: number;
}

export interface Bird {
  /** World pixels at start, velocity in px/s, and start time. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  start: number;
  phase: number;
}

const HOP = 0.32;
const FLIT = 1.6;
const BIRD_LIFE = 9;
/** A bird's drawn box (sprite and shadow) from its position, in world pixels, with a pixel to spare. */
const BIRD_BOX = { x0: -1, y0: -1, x1: 20, y1: 32 };
/** Seconds after the last touch that animals keep moving. */
export const RESTLESS = 20;

export class Ambient {
  readonly rabbits: Rabbit[] = [];
  readonly butterflies: Butterfly[] = [];
  readonly birds: Bird[] = [];
  private nextFlock: number;
  /** Clock time of the last touch. */
  private touched: number;
  private readonly rng: Seeded;
  private readonly terrain: Terrain;
  /** Flowering tiles near the land, where butterflies go. */
  private blooms: [number, number][] = [];
  /** Visible world rectangle, for placing birds. */
  view = { x: 0, y: 0, w: 0, h: 0 };

  constructor(terrain: Terrain, seed: number, now: number) {
    this.terrain = terrain;
    this.rng = { rng: seed >>> 0 };
    this.nextFlock = now + 6 + this.rand() * 10;
    this.touched = now;
    this.populate(now);
  }

  private rand(): number {
    return random(this.rng);
  }

  /** Places animals on fitting tiles around the land (again after a purchase). */
  populate(now: number): void {
    const walk: [number, number][] = [];
    const blooms: [number, number][] = [];
    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        const d = this.terrain.distance(x, y);
        if (d < 1 || d > 7) continue;
        if (this.terrain.walkable(x, y)) walk.push([x, y]);
        if (this.terrain.flowers(x, y) && d <= 5) blooms.push([x, y]);
      }
    }
    const rabbits = Math.min(8, Math.max(2, Math.round(walk.length / 40)));
    // Keep rabbits that still stand on walkable ground.
    for (let i = this.rabbits.length - 1; i >= 0; i--) {
      const r = this.rabbits[i]!;
      if (!this.terrain.walkable(r.x, r.y)) this.rabbits.splice(i, 1);
    }
    while (this.rabbits.length < rabbits && walk.length > 0) {
      const [x, y] = walk[Math.floor(this.rand() * walk.length)]!;
      this.rabbits.push({ x, y, fromX: x, fromY: y, start: -1e9, next: now + 1 + this.rand() * 6, hopsLeft: 0, right: this.rand() < 0.5 });
    }
    this.blooms = blooms;
    const flies = Math.min(4, Math.ceil(blooms.length / 6));
    while (this.butterflies.length > flies) this.butterflies.pop();
    while (this.butterflies.length < flies) {
      const [x, y] = blooms[Math.floor(this.rand() * blooms.length)]!;
      this.butterflies.push({ x, y, fromX: x, fromY: y, start: -1e9, next: now + this.rand() * 4, phase: this.rand() * 6 });
    }
  }

  /** Whether the game was touched within RESTLESS seconds; idle motion (animals, twinkles) settles after that. */
  restless(now: number): boolean {
    return now - this.touched < RESTLESS;
  }

  /** A touch anywhere: settled animals stir again, a few at a time. */
  touch(now: number): void {
    if (!this.restless(now)) {
      for (const r of this.rabbits) r.next = Math.max(r.next, now + this.rand() * 4);
      for (const b of this.butterflies) b.next = Math.max(b.next, now + this.rand() * 4);
      this.nextFlock = Math.max(this.nextFlock, now + 5 + this.rand() * 15);
    }
    this.touched = now;
  }

  /** Rabbits near a touch run off. */
  startle(wx: number, wy: number, now: number): void {
    for (const r of this.rabbits) {
      if (Math.hypot((r.x + 0.5) * TILE - wx, (r.y + 0.5) * TILE - wy) < TILE * 2.2 && now >= r.start + HOP) {
        r.hopsLeft = 3;
        r.next = now;
        r.right = (r.x + 0.5) * TILE > wx;
      }
    }
  }

  update(now: number): void {
    for (let i = this.birds.length - 1; i >= 0; i--) if (now - this.birds[i]!.start > BIRD_LIFE) this.birds.splice(i, 1);
    // Moves under way finish; settled animals start nothing new.
    if (!this.restless(now)) return;
    for (const r of this.rabbits) {
      if (now < r.next) continue;
      if (r.hopsLeft <= 0) r.hopsLeft = 1 + Math.floor(this.rand() * 3);
      // Pick a free neighbour, preferring the way it faces.
      const dirs: [number, number][] = [[r.right ? 1 : -1, 0], [0, 1], [0, -1], [r.right ? -1 : 1, 0]];
      if (this.rand() < 0.3) dirs.push(dirs.shift()!);
      const ok = dirs.filter(([dx, dy]) => this.terrain.walkable(r.x + dx, r.y + dy) && !this.rabbits.some((o) => o !== r && o.x === r.x + dx && o.y === r.y + dy));
      r.hopsLeft--;
      if (ok.length === 0) {
        r.next = now + 2 + this.rand() * 4;
        continue;
      }
      const [dx, dy] = ok[0]!;
      r.fromX = r.x;
      r.fromY = r.y;
      r.x += dx;
      r.y += dy;
      if (dx !== 0) r.right = dx > 0;
      r.start = now;
      r.next = now + HOP + (r.hopsLeft > 0 ? 0.08 : 2.5 + this.rand() * 7);
    }
    for (const b of this.butterflies) {
      if (now < b.next || this.blooms.length === 0) continue;
      const near = this.blooms.filter(([x, y]) => Math.abs(x - b.x) + Math.abs(y - b.y) <= 5 && (x !== b.x || y !== b.y));
      const pool = near.length > 0 ? near : this.blooms;
      const [x, y] = pool[Math.floor(this.rand() * pool.length)]!;
      b.fromX = b.x;
      b.fromY = b.y;
      b.x = x;
      b.y = y;
      b.start = now;
      b.next = now + FLIT + 3 + this.rand() * 8;
    }
    if (now >= this.nextFlock) {
      this.nextFlock = now + 20 + this.rand() * 30;
      const v = this.view;
      const fromLeft = this.rand() < 0.5;
      const speed = 34 + this.rand() * 10;
      const y = v.y + v.h * (0.15 + this.rand() * 0.7);
      const vy = (this.rand() - 0.5) * 12;
      const n = 2 + Math.floor(this.rand() * 3);
      for (let k = 0; k < n; k++) {
        this.birds.push({
          x: (fromLeft ? v.x - 20 : v.x + v.w + 20) - (fromLeft ? 1 : -1) * k * (10 + this.rand() * 6),
          y: y + (k % 2 ? 1 : -1) * k * 6,
          vx: fromLeft ? speed : -speed,
          vy,
          start: now,
          phase: this.rand() * 6,
        });
      }
    }
  }

  /** True while something is moving on screen or about to come onto it. */
  busy(now: number): boolean {
    return (
      this.birds.some((b) => !this.birdGone(b, now)) ||
      this.rabbits.some((r) => now < r.start + HOP) ||
      this.butterflies.some((b) => now < b.start + FLIT)
    );
  }

  /** Seconds until something starts moving (Infinity once settled). */
  nextIn(now: number): number {
    if (!this.restless(now)) return Infinity;
    let t = this.nextFlock;
    for (const r of this.rabbits) t = Math.min(t, r.next);
    for (const b of this.butterflies) t = Math.min(t, b.next);
    return Math.max(0, t - now);
  }

  /** A rabbit's top-left in world pixels now, and how high it is in its hop (0 to 1). */
  rabbitPos(r: Rabbit, now: number): { x: number; y: number; lift: number } {
    const k = Math.min(1, Math.max(0, (now - r.start) / HOP));
    const x = (r.fromX + (r.x - r.fromX) * k) * TILE + 4;
    const y = (r.fromY + (r.y - r.fromY) * k) * TILE + 7;
    return { x, y, lift: k < 1 ? Math.sin(k * Math.PI) : 0 };
  }

  /** A butterfly's centre in world pixels and whether its wings are open. */
  butterflyPos(b: Butterfly, now: number): { x: number; y: number; open: boolean; resting: boolean } {
    const k = Math.min(1, Math.max(0, (now - b.start) / FLIT));
    const e = k * k * (3 - 2 * k);
    const x = (b.fromX + (b.x - b.fromX) * e) * TILE + 8 + Math.sin(k * Math.PI * 3) * 6 * (1 - k);
    const y = (b.fromY + (b.y - b.fromY) * e) * TILE + 6 - Math.sin(k * Math.PI) * 10 + Math.sin(now * 9 + b.phase) * (k < 1 ? 1.5 : 0);
    const resting = k >= 1;
    return { x, y, open: resting ? Math.floor((now + b.phase) / 1.3) % 3 !== 0 : Math.floor(now * 12 + b.phase) % 2 === 0, resting };
  }

  /** Whether a bird has left the view and flies on away from it, so it won't be seen again (unless the view moves, which input does). */
  birdGone(b: Bird, now: number): boolean {
    const { x, y } = this.birdPos(b, now);
    const v = this.view;
    const away = (lo: number, hi: number, from: number, to: number, speed: number) => (hi < from && speed <= 0) || (lo > to && speed >= 0);
    return away(x + BIRD_BOX.x0, x + BIRD_BOX.x1, v.x, v.x + v.w, b.vx) || away(y + BIRD_BOX.y0, y + BIRD_BOX.y1, v.y, v.y + v.h, b.vy);
  }

  birdPos(b: Bird, now: number): { x: number; y: number; frame: number } {
    const t = now - b.start;
    return { x: b.x + b.vx * t, y: b.y + b.vy * t, frame: Math.floor(t * 7 + b.phase) % 2 };
  }
}
