// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The ground under the map, painted into chunks (engine/chunks.ts): calm
// grass on owned land, raised a step over the wild around it: darker grass
// in patches of forest, meadow and scree, with trees, bushes, rocks and
// flowers. Over it lies the air (see bakeAir), one image per chunk: sun
// and cloud shade in soft patches, and a mist that drifts in thicker with
// the distance from the land, so it reads as a clearing in the wilderness.
// Past the land the current era opens for sale the mist turns solid, and
// it fills everything off the map, so the player sees where the land ends.
// Everything comes from fixed hashes of the position, so the ground never
// flickers and stays the same between visits; only buying land changes it.

import { bake, type Baked, type Paint2D } from "../engine/bake.ts";
import { colour, darker, glowKey, lighter } from "../engine/palette.ts";
import { hash2 } from "../engine/rng.ts";
import { Sprite } from "../engine/sprites.ts";
import { MAP, PLOT, plotRing, type World } from "../game/world.ts";
import {
  BERRY_BUSHES,
  BOULDERS,
  BUSHES,
  BUSH_H,
  BUSH_W,
  DIRT,
  FERN,
  FLOWERS,
  MUSHROOMS,
  OAKS,
  PEBBLES,
  PINES,
  TALL_GRASS,
  TREE_H,
  TREE_W,
} from "../art/nature.ts";

export const TILE = 16;
/** Chunk size in tiles: the map is 4 × 4 chunks. */
export const CHUNK = 15;

/** Tufts of grass, in tones: 0 base, 1 shade, 2 light ("." leaves what is there). */
const TUFTS: readonly (readonly string[])[] = [
  ["2..", "2.2", "121", ".1."],
  [".2.", ".21", "121"],
  ["..2", "2.2", ".21", "11."],
  ["2.2", "121"],
];

/**
 * A grass tile in tones: an even base with a few tufts and short shaded
 * dashes, so a field of them reads as grass without stealing the eye from
 * items. The larger lights and shades come from the air over it.
 * keys: base, shade, light.
 */
function grassRows(seed: number, keys: string, tufts: number): string[] {
  const g: number[][] = Array.from({ length: TILE }, () => Array<number>(TILE).fill(0));
  // Short dashes of shade, two or three pixels wide.
  for (let i = 0; i < 2; i++) {
    const x = Math.floor(hash2(seed * 3 + i, 61) * (TILE - 3));
    const y = Math.floor(hash2(seed * 5 + i, 62) * TILE);
    const len = hash2(seed, i + 60) < 0.5 ? 2 : 3;
    for (let dx = 0; dx < len; dx++) g[y]![x + dx] = 1;
  }
  const n = tufts + Math.floor(hash2(seed, 99) * 2);
  for (let i = 0; i < n; i++) {
    const tuft = TUFTS[Math.floor(hash2(seed * 7 + i, 41) * TUFTS.length)]!;
    const x = Math.floor(hash2(seed * 13 + i, 7) * (TILE - 2));
    const y = Math.floor(hash2(seed * 29 + i, 11) * (TILE - tuft.length + 1));
    tuft.forEach((row, dy) =>
      [...row].forEach((ch, dx) => {
        if (ch !== ".") g[y + dy]![x + dx] = Number(ch);
      }),
    );
  }
  return g.map((r) => r.map((t) => keys[t]!).join(""));
}

/** Tended grass on owned land: the lightest, warmest ground on the map. */
const OWNED = Array.from({ length: 16 }, (_, i) => new Sprite(`grass${i}`, grassRows(i + 1, "=-+", i % 4 === 0 ? 0 : 1)));
/**
 * Wild grass in three moods (shade, plain, sunny), from slow noise. A
 * mood is decided at tile corners, and each pixel takes the mood its
 * corners blend to, with a little jitter, so patches have frayed, organic
 * borders instead of tile steps. Tiles are cached per corner combination
 * and variant: at most 3^4 × 4.
 */
const MOODS = [";,:", ":;-", "-:="];
const wildTiles = new Map<number, Sprite>();
function wildTile(c00: number, c10: number, c01: number, c11: number, variant: number): Sprite {
  const id = (((c00 * 3 + c10) * 3 + c01) * 3 + c11) * 4 + variant;
  let tile = wildTiles.get(id);
  if (tile) return tile;
  const seed = 21 + variant;
  const moodAt = (px: number, py: number) => {
    const u = (px + 0.5) / TILE;
    const v = (py + 0.5) / TILE;
    const m = (c00 * (1 - u) + c10 * u) * (1 - v) + (c01 * (1 - u) + c11 * u) * v;
    // Jitter in short horizontal dashes (two pixels wide), not checkerboard dither.
    return Math.max(0, Math.min(2, Math.round(m + (hash2(seed * 7 + (px >> 1), py * 13 + id) - 0.5) * 0.7)));
  };
  // Tones as indices into the mood's keys: 0 base, 1 shade, 2 light.
  const plain = grassRows(seed, "012", 2);
  const rows = plain.map((r, py) => [...r].map((ch, px) => MOODS[moodAt(px, py)]![Number(ch)]!).join(""));
  tile = new Sprite(`wild${id}`, rows);
  wildTiles.set(id, tile);
  return tile;
}

/** Sides of a tile, as bits. */
const N = 1;
const E = 2;
const S = 4;
const W = 8;

/** Sprites made on demand and kept, by a small number. */
function cached(make: (id: number) => Sprite): (id: number) => Sprite {
  const made = new Map<number, Sprite>();
  return (id) => {
    let s = made.get(id);
    if (!s) made.set(id, (s = make(id)));
    return s;
  };
}

/**
 * The rim of owned land on a tile whose `sides` border the wild: blades
 * catching the light along the top and left, a shaded lip on the right and
 * bottom where the land steps down, the upper corners rounded off.
 * Id: sides, then two bits of variant.
 */
const rimTile = cached((id) => {
  const sides = id & 15;
  const v = id >> 4;
  const g: string[][] = Array.from({ length: TILE }, () => Array<string>(TILE).fill("."));
  const last = TILE - 1;
  for (let i = 0; i < TILE; i++) {
    const h = hash2(i * 31 + v * 977, sides);
    if (sides & S) {
      g[last]![i] = "-";
      if (h < 0.4) g[last - 1]![i] = "-";
      else if (h > 0.8) g[last - 1]![i] = "+";
    }
    if (sides & E) {
      g[i]![last] = "-";
      if (h < 0.35) g[i]![last - 1] = "-";
    }
    if (sides & W) {
      g[i]![0] = h < 0.8 ? "+" : "=";
      if (h < 0.2) g[i]![1] = "+";
    }
    if (sides & N) {
      g[0]![i] = h < 0.3 ? "~" : "+";
      if (h > 0.55) g[1]![i] = "+";
    }
  }
  // Rounded corners: the wild shows through.
  const CUT = [3, 1, 1];
  for (const side of [W, E]) {
    if (!(sides & N) || !(sides & side)) continue;
    CUT.forEach((n, dy) => {
      for (let dx = 0; dx < n; dx++) g[dy]![side === E ? last - dx : dx] = ":";
    });
  }
  return new Sprite(`rim${id}`, g.map((r) => r.join("")));
});

/** Height of the step from owned land down to the wild below it. */
const STEP = 6;
const SOFT = [glowKey("0", 0), glowKey("0", 1)] as const;

/**
 * The wild beside owned land, on a tile whose `sides` border it: below the
 * land, its step of earth with grass hanging over and a soft shadow at its
 * foot; right of it, the shadow the land casts. Id: sides, then two bits
 * telling whether the step ends at the left (1) and right (2) of the tile,
 * then two bits of variant.
 */
const footTile = cached((id) => {
  const sides = id & 15;
  const ends = (id >> 4) & 3;
  const v = id >> 6;
  const g: string[][] = Array.from({ length: TILE }, () => Array<string>(TILE).fill("."));
  if (sides & W) {
    for (let y = 0; y < TILE; y++) {
      g[y]![0] = g[y]![1] = SOFT[0];
      g[y]![2] = SOFT[1];
      if (hash2(y >> 1, v + 70) < 0.5) g[y]![3] = SOFT[1];
    }
  }
  if (sides & N) {
    for (let x = 0; x < TILE; x++) {
      const h = hash2(x * 13 + v * 311, 5);
      // The step is a little shorter where it ends.
      const end = ((ends & 1) && x < 2) || ((ends & 2) && x >= TILE - 2);
      const deep = STEP - (end ? 2 : 0);
      for (let y = 0; y < deep; y++) {
        const layer = y < 2 ? "d" : y < deep - 1 ? "c" : "b";
        g[y]![x] = hash2((x >> 1) + v * 53, y * 7) < 0.18 ? darker(layer) : layer;
      }
      // Grass hanging over from above.
      const blades = h < 0.25 ? 0 : h < 0.7 ? 1 : 2;
      for (let y = 0; y < blades; y++) g[y]![x] = y === blades - 1 ? ":" : "-";
      g[deep]![x] = g[deep + 1]![x] = SOFT[0];
      g[deep + 2]![x] = SOFT[1];
    }
    // A stone or two set in the earth.
    for (let i = 0; i < 2; i++) {
      if (hash2(v * 5 + i, 88) < 0.45) continue;
      const x = 3 + Math.floor(hash2(v * 9 + i, 90) * (TILE - 7));
      g[2]![x] = g[2]![x + 1] = "f";
      g[3]![x] = "e";
      g[3]![x + 1] = "d";
    }
  }
  return new Sprite(`foot${id}`, g.map((r) => r.join("")));
});

/**
 * A plank floor tile, the Bronze Age's foundation: four oak planks running
 * across, each lit along its top edge and parted from the next by a dark
 * seam, with a butt joint at a different place in each plank, short grain
 * streaks and the odd peg. Variants differ in joints, grain and pegs.
 */
function plankTile(variant: number): Sprite {
  const g: string[][] = Array.from({ length: TILE }, () => Array<string>(TILE).fill("j"));
  for (let p = 0; p < 4; p++) {
    const y = p * 4;
    const seed = variant * 31 + p * 7;
    // Some planks a shade warmer: lit edge lighter.
    const warm = hash2(seed, 3) < 0.4;
    for (let x = 0; x < TILE; x++) {
      g[y]![x] = warm ? "l" : "k";
      g[y + 3]![x] = "h";
    }
    // A butt joint: a dark gap with the next board's lit end beside it.
    const joint = 2 + Math.floor(hash2(seed, 5) * 12);
    for (let dy = 0; dy < 3; dy++) g[y + dy]![joint] = "h";
    g[y]![joint + 1] = warm ? "m" : "l";
    g[y + 1]![joint + 1] = "k";
    // Grain: a short darker streak or two along the plank.
    for (let i = 0; i < 2; i++) {
      if (hash2(seed, 11 + i) < 0.3) continue;
      const gx = Math.floor(hash2(seed, 13 + i) * (TILE - 4));
      const gy = y + 1 + (i % 2);
      for (let dx = 0; dx < 3; dx++) if (g[gy]![gx + dx] === "j") g[gy]![gx + dx] = "i";
    }
    // A peg near a joint, now and then.
    if (hash2(seed, 17) < 0.45) {
      const px = joint + (hash2(seed, 19) < 0.5 ? -2 : 3);
      if (px > 0 && px < TILE - 1 && g[y + 1]![px] !== "h") g[y + 1]![px] = "d";
    }
  }
  return new Sprite(`planks${variant}`, g.map((r) => r.join("")));
}

/**
 * A stone paving tile, the Iron Age's foundation: limestone slabs of three
 * sizes fitted together, each a tone of its own with worn corners, lit
 * along its top left and shaded along its bottom right, with dark joints
 * that moss creeps into. Slabs end at the tile's edges, so any two tiles
 * meet; variants differ in layout, tones and wear.
 */
const SLABS: readonly (readonly (readonly [x: number, y: number, w: number, h: number])[])[] = [
  [[0, 0, 9, 8], [9, 0, 7, 5], [9, 5, 7, 6], [0, 8, 5, 8], [5, 8, 4, 8], [9, 11, 7, 5]],
  [[0, 0, 6, 5], [6, 0, 10, 7], [0, 5, 6, 6], [6, 7, 5, 9], [11, 7, 5, 9], [0, 11, 6, 5]],
  [[0, 0, 8, 6], [8, 0, 8, 9], [0, 6, 8, 10], [8, 9, 4, 7], [12, 9, 4, 7]],
  [[0, 0, 5, 9], [5, 0, 11, 6], [5, 6, 6, 10], [11, 6, 5, 5], [0, 9, 5, 7], [11, 11, 5, 5]],
];

function pavingTile(variant: number): Sprite {
  const g: string[][] = Array.from({ length: TILE }, () => Array<string>(TILE).fill("c"));
  SLABS[variant % SLABS.length]!.forEach(([x0, y0, w, h], i) => {
    const seed = variant * 37 + i * 11 + 50;
    const base = hash2(seed, 3) < 0.3 ? "d" : "e";
    // The slab leaves a joint on its right and bottom.
    const x1 = x0 + w - 2;
    const y1 = y0 + h - 2;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const corner = (x === x0 || x === x1) && (y === y0 || y === y1);
        const lit = (y === y0 && x < x1) || (x === x0 && y < y1);
        const shade = y === y1 || x === x1;
        const worn = hash2(seed + x * 3, y * 5) < 0.06;
        g[y]![x] = corner && hash2(seed + x, y) < 0.6 ? "c" : lit ? (hash2(seed + x, y + 9) < 0.7 ? lighter(base) : base) : shade || worn ? darker(base) : base;
      }
    }
    if (hash2(seed, 21) < 0.3) g[y1 + 1]![x0 + 1] = g[y1 + 1]![x0 + 2] = ":";
  });
  return new Sprite(`paving${variant}`, g.map((r) => r.join("")));
}

/** Foundation tiles by the id of the era that brings them. */
const FLOORS: Readonly<Record<string, readonly Sprite[]>> = {
  bronze: Array.from({ length: 4 }, (_, v) => plankTile(v)),
  iron: Array.from({ length: 8 }, (_, v) => pavingTile(v)),
};

/** The tiles of an era's foundation; eras without art of their own borrow the planks. */
export function floorTiles(eraId: string): readonly Sprite[] {
  return FLOORS[eraId] ?? FLOORS["bronze"]!;
}

/** Smooth value noise in [0, 1) with features about `scale` tiles across. */
function noise(x: number, y: number, scale: number, seed: number): number {
  const fx = x / scale;
  const fy = y / scale;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const sx = smooth(fx - ix);
  const sy = smooth(fy - iy);
  const v = (a: number, b: number) => hash2(a * 7919 + seed, b * 104729 + seed * 31);
  const top = v(ix, iy) + (v(ix + 1, iy) - v(ix, iy)) * sx;
  const bottom = v(ix, iy + 1) + (v(ix + 1, iy + 1) - v(ix, iy + 1)) * sx;
  return top + (bottom - top) * sy;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** What grows on a wild tile, decided once per position. */
type Decor = { sprite: Sprite; dx: number; dy: number; tall: boolean; low?: boolean } | null;

/** Tiles from owned land where the mist begins and where it is thickest. */
const FOG_NEAR = 3;
const FOG_FAR = 14;
const FOG_MAX = 0.82;
/** Tiles past the edge of the open land over which the mist turns solid. */
const WALL_NEAR = 0.5;
const WALL_FAR = 3;
/** Opacity steps from clear to solid. */
const FOG_LEVELS = 9;
/** How far, in tiles, the noise pushes the mist and the wall about. */
const DRIFT = 1.4;
const DRIFT_WALL = 0.5;

/** Light on the ground, darkest first: cloud shade in two steps, plain, sun in two steps; colour and opacity. */
const SUN: readonly (readonly [key: string, alpha: number])[] = [
  ["J", 0.22],
  ["J", 0.11],
  ["J", 0],
  ["B", 0.05],
  ["B", 0.1],
];

/**
 * The noises of the air, one value per pixel of a chunk, repeating from
 * chunk to chunk: `sun` as steps into SUN; `mist` and `wall` as how far
 * each is pushed there, in 1/STEPS tiles, and `lift` as that of the mist
 * two pixels further up less the mist's own. Worked out once.
 */
interface AirNoise {
  readonly sun: Uint8Array;
  readonly mist: Int16Array;
  readonly wall: Int16Array;
  readonly lift: Int16Array;
}
let noises: AirNoise | null = null;
function airNoise(): AirNoise {
  if (noises) return noises;
  const n = CHUNK * TILE;
  const sun = new Uint8Array(n * n);
  const mist = new Int16Array(n * n);
  const wall = new Int16Array(n * n);
  const lift = new Int16Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const s = tiled(x, y, 40, 5) * 0.65 + tiled(x, y, 15, 6) * 0.35 + (hash2(x >> 1, y + 900) - 0.5) * 0.05;
      sun[i] = s < 0.27 ? 0 : s < 0.38 ? 1 : s < 0.6 ? 2 : s < 0.71 ? 3 : 4;
      const push = (tiled(x, y, 30, 8) * 0.6 + tiled(x, y, 12, 9) * 0.4) * 2 - 1;
      mist[i] = Math.round(push * DRIFT * STEPS);
      wall[i] = Math.round(push * DRIFT_WALL * STEPS);
    }
  }
  for (let i = 0; i < n * n; i++) lift[i] = mist[(i + (n - 2) * n) % (n * n)]! - mist[i]!;
  return (noises = { sun, mist, wall, lift });
}

/** Distances are looked up in steps of 1/STEPS tile, up to FAR tiles. */
const STEPS = 64;
const FAR = FOG_FAR + 6;
/** What the mist and the wall let through at a distance (from owned and from open land), in steps. */
const MIST_CLEAR = Float32Array.from({ length: FAR * STEPS }, (_, i) => 1 - fogAlpha(i / STEPS, 0));
const WALL_CLEAR = Float32Array.from({ length: FAR * STEPS }, (_, i) => 1 - fogAlpha(0, i / STEPS));

/**
 * The air's colours as image data pixels, by mist level × 2 (+ 1 for the
 * lit edge of a bank) × SUN.length + sun step: the mist laid over the light.
 */
function airColours(fogKey: string): Uint32Array {
  const out = new Uint32Array((FOG_LEVELS + 1) * 2 * SUN.length);
  const bytes = new Uint8ClampedArray(out.buffer);
  for (let l = 0; l <= FOG_LEVELS; l++) {
    for (let edge = 0; edge < 2; edge++) {
      const fog = rgb(edge ? lighter(fogKey) : fogKey);
      SUN.forEach(([key, alpha], s) => {
        const mist = l / FOG_LEVELS;
        const a = 1 - (1 - mist) * (1 - alpha);
        const m = a > 0 ? mist / a : 0;
        const light = rgb(key);
        const at = ((l * 2 + edge) * SUN.length + s) * 4;
        for (let c = 0; c < 3; c++) bytes[at + c] = fog[c]! * m + light[c]! * (1 - m);
        bytes[at + 3] = a * 255;
      });
    }
  }
  return out;
}

/** Smooth noise over a chunk's pixels with features `scale` pixels across (a divisor of the chunk's size), repeating at its edges. */
function tiled(x: number, y: number, scale: number, seed: number): number {
  const cells = (CHUNK * TILE) / scale;
  const ix = Math.floor(x / scale);
  const iy = Math.floor(y / scale);
  const v = (a: number, b: number) => hash2((a % cells) * 7919 + seed, (b % cells) * 104729 + seed * 31);
  return lerp2(v(ix, iy), v(ix + 1, iy), v(ix, iy + 1), v(ix + 1, iy + 1), smooth(x / scale - ix), smooth(y / scale - iy));
}

/** A palette colour's red, green and blue. */
function rgb(key: string): readonly [number, number, number] {
  const hex = colour(key);
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

/** Where things are drawn: a baked chunk or the live screen. */
export interface GroundPen {
  sprite(s: Sprite, wx: number, wy: number): void;
  rect(wx: number, wy: number, ww: number, wh: number, key: string, alpha: number): void;
  /** A soft ink ellipse over a world rectangle. */
  shadow(wx: number, wy: number, ww: number, wh: number, alpha: number): void;
}

/** Ellipse for cast shadows, its rim softer than its middle. */
export const SHADOW = new Sprite(
  "shadow",
  Array.from({ length: 6 }, (_, y) =>
    Array.from({ length: 14 }, (_, x) => {
      const r = ((x - 6.5) / 7) ** 2 + ((y - 2.5) / 3) ** 2;
      return r < 0.55 ? "0" : r < 0.85 ? SOFT[0] : r < 1.08 ? SOFT[1] : ".";
    }).join(""),
  ),
);

export class Terrain {
  private readonly world: World;
  /** Distance in tiles from each tile's centre to owned land (0 on it). */
  private readonly dist = new Float32Array(MAP * MAP);
  /** Distance in tiles from each tile's centre to land open in this era, owned or for sale (0 on it). */
  private readonly open = new Float32Array(MAP * MAP);
  private readonly decor = new Map<number, Decor>();
  private readonly air = new Map<number, Baked>();
  /** The mist colour the air was baked in. */
  private airKey = "";

  /** Mist colour (a palette key); set it, then call update(). */
  fogKey: string;

  constructor(world: World, fogKey: string) {
    this.world = world;
    this.fogKey = fogKey;
    this.update();
  }

  /** Re-reads owned land (after a purchase), the open land (after an era change) and the mist colour. */
  update(): void {
    const w = this.world;
    const openRing = w.era + 1;
    const before = this.air.size > 0 ? [this.dist.slice(), this.open.slice()] as const : null;
    for (let y = 0; y < MAP; y++) {
      for (let x = 0; x < MAP; x++) {
        const i = y * MAP + x;
        this.dist[i] = w.owned(x, y) ? 0 : 1e6;
        this.open[i] = plotRing(Math.floor(x / PLOT), Math.floor(y / PLOT)) <= openRing ? 0 : 1e6;
      }
    }
    chamfer(this.dist);
    chamfer(this.open);
    this.decor.clear();
    if (before && this.airKey === this.fogKey) this.forgetAir(before[0], before[1]);
    else this.air.clear();
    this.airKey = this.fogKey;
  }

  /** Forgets the air of the chunks whose mist looks different than with the distances given. */
  private forgetAir(dist: Float32Array, open: Float32Array): void {
    const side = MAP / CHUNK;
    const farDist = FOG_FAR + 4;
    const farOpen = WALL_FAR + 4;
    for (const id of [...this.air.keys()]) {
      const x0 = Math.max(0, (id % side) * CHUNK - 1);
      const y0 = Math.max(0, Math.floor(id / side) * CHUNK - 1);
      const x1 = Math.min(MAP - 1, x0 + CHUNK + 1);
      const y1 = Math.min(MAP - 1, y0 + CHUNK + 1);
      scan: for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const i = y * MAP + x;
          if (Math.min(dist[i]!, farDist) === Math.min(this.dist[i]!, farDist) && Math.min(open[i]!, farOpen) === Math.min(this.open[i]!, farOpen)) continue;
          this.air.delete(id);
          break scan;
        }
      }
    }
  }

  /** Tiles from owned land (0 on it; very large on a map without land). */
  distance(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= MAP || y >= MAP) return 1e6;
    return this.dist[y * MAP + x]!;
  }

  /** Tiles from land open in this era (0 on it; very large off the map). */
  openDistance(x: number, y: number): number {
    if (x < 0 || y < 0 || x >= MAP || y >= MAP) return 1e6;
    return this.open[y * MAP + x]!;
  }

  /** Mist opacity at a tile, 0 (clear) to 1 (solid). */
  fogAt(x: number, y: number): number {
    return fogAlpha(this.distance(x, y), this.openDistance(x, y));
  }

  /** How far around a purchase the ground changes (mist, edges), in tiles. */
  static readonly REACH = FOG_FAR + 2;

  /** A tile animals may walk on: wild, near the land, and clear of tall growth. */
  walkable(x: number, y: number): boolean {
    const d = this.distance(x, y);
    if (d < 1 || d > FOG_NEAR + 3 || this.openDistance(x, y) > 1) return false;
    const here = this.decorAt(x, y);
    const below = this.decorAt(x, y + 1);
    return !(here?.tall || below?.tall);
  }

  /** Whether flowers grow on a tile (butterflies visit them). */
  flowers(x: number, y: number): boolean {
    const dec = this.decorAt(x, y);
    return !!dec && FLOWERS.includes(dec.sprite);
  }

  baseTile(x: number, y: number): Sprite {
    if (this.world.owned(x, y)) return OWNED[Math.floor(hash2(x, y) * OWNED.length)]!;
    return wildTile(this.mood(x, y), this.mood(x + 1, y), this.mood(x, y + 1), this.mood(x + 1, y + 1), Math.floor(hash2(x, y) * 4));
  }

  /** Mood of the wild grass at a tile corner: 0 shade, 1 plain, 2 sunny. */
  private mood(x: number, y: number): number {
    const m = noise(x, y, 6, 4);
    return m < 0.36 ? 0 : m > 0.62 ? 2 : 1;
  }

  private forest(x: number, y: number): number {
    return noise(x, y, 9, 1) * 0.7 + noise(x, y, 3.5, 2) * 0.3;
  }

  decorAt(x: number, y: number): Decor {
    if (x < 0 || y < 0 || x >= MAP || y >= MAP) return null;
    const i = y * MAP + x;
    let dec = this.decor.get(i);
    if (dec === undefined) {
      dec = this.pickDecor(x, y);
      this.decor.set(i, dec);
    }
    return dec;
  }

  private pickDecor(x: number, y: number): Decor {
    const d = this.distance(x, y);
    if (d < 1) return null;
    const r = hash2(x * 3 + 1, y * 5 + 2);
    const jx = Math.floor(hash2(x, y * 7 + 3) * 5) - 2;
    const jy = Math.floor(hash2(x * 11 + 5, y) * 3) - 1;
    const forest = this.forest(x, y);
    const meadow = noise(x, y, 7, 3);
    // Right below the land, growth keeps clear of its step.
    const top = this.world.owned(x, y - 1) ? STEP + 1 : 0;
    const flat = (sprite: Sprite): Decor => ({
      sprite,
      dx: Math.max(0, Math.min(TILE - sprite.width, Math.floor((TILE - sprite.width) / 2) + jx)),
      dy: Math.max(top, Math.min(TILE - sprite.height, Math.floor((TILE - sprite.height) / 2) + jy * 2)),
      tall: false,
    });
    const pick = (of: readonly Sprite[], salt: number) => of[Math.floor(hash2(x * 13 + salt, y * 17 + 5) * of.length)]!;
    // Trees stray further from the middle of their tile, so they never line up in columns.
    const stray = Math.floor(hash2(x * 5 + 7, y * 3) * 9) - 4;
    const tree = (of: readonly Sprite[]): Decor => ({ sprite: pick(of, 1), dx: (TILE - TREE_W) / 2 + stray, dy: TILE - TREE_H + 1 + jy, tall: true });
    const bush = (of: readonly Sprite[] = BUSHES): Decor => ({ sprite: pick(of, 2), dx: (TILE - BUSH_W) / 2 + (d < 1.5 ? 0 : jx), dy: top ? TILE - BUSH_H + 4 : TILE - BUSH_H - 1 + jy, tall: false, low: true });
    const boulder = (): Decor => ({ sprite: pick(BOULDERS, 3), dx: jx, dy: TILE - 9, tall: false, low: true });
    const flower = () => flat(FLOWERS[Math.floor(hash2(Math.floor(x / 5), Math.floor(y / 5) + 9) * FLOWERS.length)]!);
    // Trees stay off the land's edge, so they never lean over owned tiles.
    const tallOk = d >= 2.5;
    if (forest > 0.58) {
      if (tallOk && r < 0.45) return tree(hash2(x, y + 77) < 0.45 ? PINES : OAKS);
      if (r < 0.58) return bush(hash2(x, y + 5) < 0.3 ? BERRY_BUSHES : BUSHES);
      if (r < 0.67) return flat(MUSHROOMS);
      if (r < 0.8) return flat(FERN);
      return null;
    }
    if (meadow > 0.6) {
      if (r < 0.3) return flower();
      if (r < 0.45) return flat(TALL_GRASS);
      if (r < 0.48) return bush();
      return null;
    }
    if (meadow < 0.3) {
      if (r < 0.1) return flat(PEBBLES);
      if (r < 0.15) return flat(DIRT);
      if (r < 0.2) return boulder();
      if (r < 0.25) return flat(TALL_GRASS);
      return null;
    }
    if (tallOk && r < 0.05) return tree(OAKS);
    if (r < 0.08) return bush();
    if (r < 0.13) return flat(TALL_GRASS);
    if (r < 0.17) return flower();
    if (r < 0.2) return flat(PEBBLES);
    return null;
  }

  /**
   * Paints tiles x0..x1, y0..y1 (inclusive) in layers: ground, the step
   * around owned land, foundations, then growth (from the tiles around too,
   * since trees and shadows reach past their own). The air goes on top,
   * from airImage().
   */
  paint(pen: GroundPen, x0: number, y0: number, x1: number, y1: number): void {
    const w = this.world;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pen.sprite(this.baseTile(x, y), x * TILE, y * TILE);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) this.paintEdge(pen, x, y);
    // Foundations over the grass, from one row up: one's shadow falls on the row below it.
    for (let y = y0 - 1; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.groundAt(x, y) >= 0) this.paintFloor(pen, x, y, y >= y0, y + 1 <= y1);
    const right = (x1 + 1) * TILE;
    const bottom = (y1 + 1) * TILE;
    for (let y = y0 - 1; y <= y1 + 1; y++) {
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        const dec = this.decorAt(x, y);
        if (!dec) continue;
        const wx = x * TILE + dec.dx;
        const wy = y * TILE + dec.dy;
        // Growth from around the range only where it, or its shadow, reaches in.
        if (wx >= right || wy >= bottom || wx + dec.sprite.width + 2 <= x0 * TILE || wy + dec.sprite.height + 3 <= y0 * TILE) continue;
        // Shadows fall away from the light, to the right.
        if (dec.tall) pen.shadow(wx + 4, wy + TREE_H - 6, 22, 9, 0.42);
        else if (dec.low) pen.shadow(wx + 2, wy + dec.sprite.height - 4, dec.sprite.width, 6, 0.36);
        pen.sprite(dec.sprite, wx, wy);
      }
    }
  }

  /**
   * A foundation tile (`tile`: drawn here; `below`: its shadow too), raised
   * a little over the grass: where no foundation of the same era goes on,
   * its edge is a dark rim, and at the bottom the boards' ends show, casting
   * a short shadow on the ground below.
   */
  private paintFloor(pen: GroundPen, x: number, y: number, tile: boolean, below: boolean): void {
    const w = this.world;
    const era = w.groundAt(x, y);
    const same = (dx: number, dy: number) => w.groundAt(x + dx, y + dy) === era;
    const wx = x * TILE;
    const wy = y * TILE;
    if (below && !same(0, 1)) pen.rect(wx, wy + TILE, TILE, 2, "0", 0.28);
    if (!tile) return;
    const tiles = floorTiles(w.cat.eras[era]!.id);
    pen.sprite(tiles[Math.floor(hash2(x * 5 + 3, y * 3 + 1) * tiles.length)]!, wx, wy);
    if (!same(0, -1)) pen.rect(wx, wy, TILE, 1, "h", 0.55);
    if (!same(-1, 0)) pen.rect(wx, wy, 1, TILE, "h", 0.55);
    if (!same(1, 0)) pen.rect(wx + TILE - 1, wy, 1, TILE, "h", 0.55);
    if (!same(0, 1)) {
      pen.rect(wx, wy + TILE - 2, TILE, 2, "h", 1);
      pen.rect(wx, wy + TILE - 1, TILE, 1, "h", 0.6);
    }
  }

  /** The step around owned land: its rim on an owned tile, its foot and shadow on a wild one. */
  private paintEdge(pen: GroundPen, x: number, y: number): void {
    const w = this.world;
    const own = w.owned(x, y);
    // An owned tile near the middle of the land, or a wild one far from it: nothing to do.
    if (!own && this.distance(x, y) > 1.5) return;
    const differs = (dx: number, dy: number) => w.owned(x + dx, y + dy) !== own;
    const sides = (differs(0, -1) ? N : 0) | (differs(1, 0) ? E : 0) | (differs(0, 1) ? S : 0) | (differs(-1, 0) ? W : 0);
    const variant = Math.floor(hash2(x * 7, y * 13) * 4);
    if (own) {
      if (sides) pen.sprite(rimTile(sides | (variant << 4)), x * TILE, y * TILE);
    } else if (sides & (N | W)) {
      // The step ends where the land above does.
      const ends = sides & N ? (w.owned(x - 1, y - 1) ? 0 : 1) | (w.owned(x + 1, y - 1) ? 0 : 2) : 0;
      pen.sprite(footTile((sides & (N | W)) | (ends << 4) | (variant << 6)), x * TILE, y * TILE);
    }
  }

  /**
   * The air over a chunk as an image, one pixel per world pixel, to be
   * drawn stretched over the chunk without smoothing (so it keeps its
   * pixels): sun and shade, and the mist. Cached until its land changes.
   */
  airImage(cx: number, cy: number): Baked {
    const id = cy * (MAP / CHUNK) + cx;
    let img = this.air.get(id);
    if (!img) this.air.set(id, (img = this.bakeAir(cx, cy)));
    return img;
  }

  /**
   * Sun patches and cloud shade come from one drifting noise in whole
   * steps. The mist follows the distances to the land, pushed about by the
   * same kind of noise, so its steps are banks of cloud instead of rings;
   * a bank has a lit upper edge. Everything per pixel is looked up.
   */
  private bakeAir(cx: number, cy: number): Baked {
    const n = CHUNK * TILE;
    const { sun, mist, wall, lift } = airNoise();
    const colours = airColours(this.fogKey);
    const kinds = SUN.length;
    const solid = FOG_LEVELS * 2 * kinds;
    return bake(n, n, (ctx) => {
      const image = ctx.getImageData(0, 0, n, n);
      const px = new Uint32Array(image.data.buffer);
      for (let ty = 0; ty < CHUNK; ty++) {
        for (let tx = 0; tx < CHUNK; tx++) {
          const x = cx * CHUNK + tx;
          const y = cy * CHUNK + ty;
          const d00 = this.corner(x, y), d10 = this.corner(x + 1, y), d01 = this.corner(x, y + 1), d11 = this.corner(x + 1, y + 1);
          const o00 = this.openCorner(x, y), o10 = this.openCorner(x + 1, y), o01 = this.openCorner(x, y + 1), o11 = this.openCorner(x + 1, y + 1);
          // Most tiles are wholly clear or wholly solid.
          const clear = Math.max(d00, d10, d01, d11) <= FOG_NEAR - DRIFT && Math.max(o00, o10, o01, o11) <= WALL_NEAR - DRIFT_WALL;
          const walled = Math.min(o00, o10, o01, o11) >= WALL_FAR + DRIFT_WALL;
          const banks = Math.max(o00, o10, o01, o11) === 0;
          for (let j = 0; j < TILE; j++) {
            const from = (ty * TILE + j) * n + tx * TILE;
            if (walled) {
              px.fill(colours[solid]!, from, from + TILE);
              continue;
            }
            if (clear) {
              for (let i = from; i < from + TILE; i++) px[i] = colours[sun[i]!]!;
              continue;
            }
            // Distances run in a straight line along a row of pixels.
            const v = (j + 0.5) / TILE;
            const dl = (d00 + (d01 - d00) * v) * STEPS;
            const dr = (d10 + (d11 - d10) * v) * STEPS;
            const ol = (o00 + (o01 - o00) * v) * STEPS;
            const or = (o10 + (o11 - o10) * v) * STEPS;
            for (let k = 0; k < TILE; k++) {
              const i = from + k;
              const u = (k + 0.5) / TILE;
              const dist = Math.max(0, (dl + (dr - dl) * u + mist[i]!) | 0);
              const through = WALL_CLEAR[Math.max(0, (ol + (or - ol) * u + wall[i]!) | 0)]!;
              const l = Math.round((1 - MIST_CLEAR[dist]! * through) * FOG_LEVELS);
              // Over open land, a bank's upper edge is where the mist is a step thinner just above.
              const edge = banks && l > 0 && Math.round((1 - MIST_CLEAR[Math.max(0, dist + lift[i]!)]!) * FOG_LEVELS) < l ? 1 : 0;
              px[i] = colours[(l * 2 + edge) * kinds + sun[i]!]!;
            }
          }
        }
      }
      ctx.putImageData(image, 0, 0);
    });
  }

  /** Distance at a tile corner: the mean of the four tiles meeting there. */
  private corner(x: number, y: number): number {
    const d = (a: number, b: number) => Math.min(this.distance(a, b), FOG_FAR + 4);
    return (d(x - 1, y - 1) + d(x, y - 1) + d(x - 1, y) + d(x, y)) / 4;
  }

  /** Distance to the open land at a tile corner, like corner(). */
  private openCorner(x: number, y: number): number {
    const d = (a: number, b: number) => Math.min(this.openDistance(a, b), WALL_FAR + 4);
    return (d(x - 1, y - 1) + d(x, y - 1) + d(x - 1, y) + d(x, y)) / 4;
  }
}

/** Two-pass chamfer distance in place (0 on the land, large elsewhere), close enough to round for soft mist. */
function chamfer(d: Float32Array): void {
  const D = Math.SQRT2;
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < MAP && y < MAP ? d[y * MAP + x]! : 1e6);
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      const i = y * MAP + x;
      d[i] = Math.min(d[i]!, at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + D, at(x + 1, y - 1) + D);
    }
  }
  for (let y = MAP - 1; y >= 0; y--) {
    for (let x = MAP - 1; x >= 0; x--) {
      const i = y * MAP + x;
      d[i] = Math.min(d[i]!, at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + D, at(x - 1, y + 1) + D);
    }
  }
}

function lerp2(a00: number, a10: number, a01: number, a11: number, u: number, v: number): number {
  const top = a00 + (a10 - a00) * u;
  const bottom = a01 + (a11 - a01) * u;
  return top + (bottom - top) * v;
}

/**
 * Mist opacity from the distances to owned land (d) and to open land (o):
 * a light mist over the wild that thickens up to FOG_MAX, and over it a
 * solid wall past the open land.
 */
function fogAlpha(d: number, o: number): number {
  const mist = smooth(Math.max(0, Math.min(1, (d - FOG_NEAR) / (FOG_FAR - FOG_NEAR)))) * FOG_MAX;
  const wall = smooth(Math.max(0, Math.min(1, (o - WALL_NEAR) / (WALL_FAR - WALL_NEAR))));
  return 1 - (1 - mist) * (1 - wall);
}

/**
 * Highest scale at which the ground is cached in chunks. A chunk is
 * CHUNK × TILE × k device pixels square: up to 768 px (2.3 MB) here. Closer
 * in, chunks would be many megabytes each, while few enough tiles are
 * visible to draw them one by one.
 */
export const MAX_CHUNK_SCALE = 3;

export function paintGroundChunk(terrain: Terrain, ctx: Paint2D, cx: number, cy: number, k: number): void {
  const ox = cx * CHUNK * TILE;
  const oy = cy * CHUNK * TILE;
  terrain.paint(
    {
      sprite: (s, wx, wy) => ctx.drawImage(s.image("normal", k), (wx - ox) * k, (wy - oy) * k),
      rect: (wx, wy, ww, wh, key, alpha) => {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = colour(key);
        ctx.fillRect((wx - ox) * k, (wy - oy) * k, ww * k, wh * k);
        ctx.globalAlpha = 1;
      },
      shadow: (wx, wy, ww, wh, alpha) => {
        ctx.globalAlpha = alpha;
        ctx.drawImage(SHADOW.image("ink", k), (wx - ox) * k, (wy - oy) * k, ww * k, wh * k);
        ctx.globalAlpha = 1;
      },
    },
    cx * CHUNK,
    cy * CHUNK,
    cx * CHUNK + CHUNK - 1,
    cy * CHUNK + CHUNK - 1,
  );
  const px = CHUNK * TILE * k;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(terrain.airImage(cx, cy), 0, 0, px, px);
}
