// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The ground under the map, painted into chunks (engine/chunks.ts): calm
// grass on owned land, and around it the wild: darker grass in patches of
// forest, meadow and scree, with trees, bushes, rocks and flowers. Wild
// grass grows over the edge of owned land, and a mist thickens with the
// distance from it, so the land reads as a clearing in the wilderness.
// Past the land the current era opens for sale the mist turns solid, and
// it fills everything off the map, so the player sees where the land ends.
// Everything comes from fixed hashes of the position, so the ground never
// flickers and stays the same between visits; only buying land changes it.

import { bake, type Baked, type Paint2D } from "../engine/bake.ts";
import { colour } from "../engine/palette.ts";
import { hash2 } from "../engine/rng.ts";
import { Sprite } from "../engine/sprites.ts";
import { MAP, PLOT, plotRing, type World } from "../game/world.ts";
import {
  BOULDER,
  BUSH_BERRY,
  BUSH_PLAIN,
  DIRT,
  FLOWERS,
  MUSHROOMS,
  OAK,
  PEBBLES,
  PINE,
  TALL_GRASS,
} from "../art/nature.ts";

export const TILE = 16;
/** Chunk size in tiles: the map is 4 × 4 chunks. */
export const CHUNK = 15;

/**
 * A grass tile: an even base with small tufts (a lit blade over a shaded
 * one), the odd darker patch and, on some, a few lit specks, so a field of
 * them reads as grass without stealing the eye from items.
 * keys: base, shade, light.
 */
function grassTile(name: string, seed: number, keys: string, tufts = 2): Sprite {
  return new Sprite(name, grassRows(seed, keys, tufts));
}

function grassRows(seed: number, keys: string, tufts: number): string[] {
  const g: string[][] = Array.from({ length: TILE }, () => Array<string>(TILE).fill(keys[0]!));
  const n = tufts + Math.floor(hash2(seed, 99) * 3);
  for (let i = 0; i < n; i++) {
    const x = 1 + Math.floor(hash2(seed * 13 + i, 7) * (TILE - 3));
    const y = 2 + Math.floor(hash2(seed * 29 + i, 11) * (TILE - 3));
    g[y]![x] = keys[2]!;
    g[y - 1]![x] = keys[2]!;
    g[y]![x + 1] = keys[1]!;
    if (hash2(seed, i + 40) < 0.5) g[y]![x - 1] = keys[1]!;
  }
  if (hash2(seed, 5) < 0.5) {
    const x = Math.floor(hash2(seed, 6) * (TILE - 4));
    const y = Math.floor(hash2(seed, 8) * (TILE - 2));
    for (let dx = 0; dx < 4; dx++) if (g[y + 1]![x + dx] === keys[0]) g[y + 1]![x + dx] = keys[1]!;
    for (let dx = 1; dx < 3; dx++) if (g[y]![x + dx] === keys[0]) g[y]![x + dx] = keys[1]!;
  }
  for (let i = 0; i < 3; i++) {
    if (hash2(seed, i + 60) < 0.55) continue;
    const x = Math.floor(hash2(seed * 3 + i, 61) * TILE);
    const y = Math.floor(hash2(seed * 5 + i, 62) * TILE);
    if (g[y]![x] === keys[0]) g[y]![x] = keys[2]!;
  }
  return g.map((r) => r.join(""));
}

/** Tended grass on owned land: the lightest, warmest ground on the map. */
const OWNED = Array.from({ length: 8 }, (_, i) => grassTile(`grass${i}`, i + 1, "=-+"));
/**
 * Wild grass in three moods (shade, plain, sunny), from slow noise. A
 * mood is decided at tile corners, and each pixel takes the mood its
 * corners blend to, with a little jitter, so patches have frayed, organic
 * borders instead of tile steps. Tiles are cached per corner combination
 * and variant: at most 3^4 × 4.
 */
const MOODS = [";;:", "::-", "--="];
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
  const plain = grassRows(seed, "012", 3);
  const rows = plain.map((r, py) => [...r].map((ch, px) => MOODS[moodAt(px, py)]![Number(ch)]!).join(""));
  tile = new Sprite(`wild${id}`, rows);
  wildTiles.set(id, tile);
  return tile;
}

/**
 * Wild grass over an edge of owned land, per side (0 top, 1 bottom,
 * 2 left, 3 right), in a few variants: blades of uneven length reaching
 * in from the edge, a darker tip on the longer ones.
 */
const FRINGE = [0, 1, 2, 3].map((side) =>
  Array.from({ length: 4 }, (_, v) => {
    // Rows for the top side: row 0 at the edge.
    const top: string[][] = Array.from({ length: 3 }, () => Array<string>(TILE).fill("."));
    for (let i = 0; i < TILE; i++) {
      const h = hash2(i * 31 + v * 977, side * 17 + i * 3);
      const len = h < 0.35 ? 1 : h < 0.75 ? 2 : h < 0.92 ? 3 : 0;
      for (let j = 0; j < len; j++) top[j]![i] = j === len - 1 && len > 1 ? ";" : ":";
    }
    let rows = top.map((r) => r.join(""));
    if (side === 1) rows = rows.reverse();
    if (side >= 2) {
      rows = Array.from({ length: TILE }, (_, y) => Array.from({ length: 3 }, (_, x) => top[x]![y]!).join(""));
      if (side === 3) rows = rows.map((r) => [...r].reverse().join(""));
    }
    return new Sprite(`fringe${side}-${v}`, rows);
  }),
);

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
 * A stone paving tile, the Iron Age's foundation: four courses of pale
 * limestone setts laid in a running bond, each sett lit along its top,
 * parted by dark joints, a few a shade darker or chipped. The courses line
 * up across tiles; variants differ in shades and chips.
 */
function pavingTile(variant: number): Sprite {
  const g: string[][] = Array.from({ length: TILE }, () => Array<string>(TILE).fill("e"));
  for (let c = 0; c < 4; c++) {
    const y = c * 4;
    // Setts 8 wide, every other course shifted by half, so joints meet whole setts at tile edges.
    const shift = c % 2 === 0 ? 0 : 4;
    for (let s = -1; s < 2; s++) {
      const x0 = s * 8 + shift;
      const seed = variant * 37 + c * 11 + s * 5 + 50;
      const dark = hash2(seed, 3) < 0.3;
      for (let x = Math.max(0, x0); x < Math.min(TILE, x0 + 8); x++) {
        g[y]![x] = dark ? "e" : "f";
        g[y + 1]![x] = dark ? "d" : "e";
        g[y + 2]![x] = dark ? "d" : "e";
        g[y + 3]![x] = "c";
      }
      if (x0 >= 0 && x0 < TILE) for (let dy = 0; dy < 4; dy++) g[y + dy]![x0] = "c";
      // A chip out of a corner, now and then.
      if (hash2(seed, 7) < 0.35) {
        const cx = x0 + 1 + Math.floor(hash2(seed, 9) * 6);
        if (cx > 0 && cx < TILE) g[y + 2]![cx] = "c";
      }
    }
  }
  return new Sprite(`paving${variant}`, g.map((r) => r.join("")));
}

/** Foundation tiles by the id of the era that brings them. */
const FLOORS: Readonly<Record<string, readonly Sprite[]>> = {
  bronze: Array.from({ length: 4 }, (_, v) => plankTile(v)),
  iron: Array.from({ length: 4 }, (_, v) => pavingTile(v)),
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

const smooth = (t: number) => t * t * (3 - 2 * t);

/** What grows on a wild tile, decided once per position. */
type Decor = { sprite: Sprite; dx: number; dy: number; tall: boolean } | null;

/** Tiles from owned land where the mist begins and where it is thickest. */
const FOG_NEAR = 3;
const FOG_FAR = 14;
const FOG_MAX = 0.82;
/** Tiles past the edge of the open land over which the mist turns solid. */
const WALL_NEAR = 0.5;
const WALL_FAR = 3;
/** Mist cells per tile side: the mist is drawn in pixel-art steps, not smoothly. */
const FOG_CELLS = 8;
/** Opacity steps from clear to solid. */
const FOG_LEVELS = 17;

/** Where things are drawn: a baked chunk or the live screen. */
export interface GroundPen {
  sprite(s: Sprite, wx: number, wy: number): void;
  rect(wx: number, wy: number, ww: number, wh: number, key: string, alpha: number): void;
  /** A soft ink ellipse over a world rectangle. */
  shadow(wx: number, wy: number, ww: number, wh: number, alpha: number): void;
}

/** Ellipse for cast shadows. */
export const SHADOW = new Sprite(
  "shadow",
  Array.from({ length: 5 }, (_, y) =>
    Array.from({ length: 12 }, (_, x) => (((x - 5.5) / 6) ** 2 + ((y - 2) / 2.6) ** 2 < 1 ? "0" : ".")).join(""),
  ),
);

export class Terrain {
  private readonly world: World;
  /** Distance in tiles from each tile's centre to owned land (0 on it). */
  private readonly dist = new Float32Array(MAP * MAP);
  /** Distance in tiles from each tile's centre to land open in this era, owned or for sale (0 on it). */
  private readonly open = new Float32Array(MAP * MAP);
  private readonly decor = new Map<number, Decor>();
  private readonly fog = new Map<number, Baked | null>();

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
    this.fog.clear();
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
    const flat = (sprite: Sprite, ox = 0, oy = 0): Decor => ({
      sprite,
      dx: Math.max(0, Math.min(TILE - sprite.width, Math.floor((TILE - sprite.width) / 2) + jx + ox)),
      dy: Math.max(0, Math.min(TILE - sprite.height, Math.floor((TILE - sprite.height) / 2) + jy * 2 + oy)),
      tall: false,
    });
    const flower = () => flat(FLOWERS[Math.floor(hash2(Math.floor(x / 5), Math.floor(y / 5) + 9) * FLOWERS.length)]!);
    // Trees stay off the land's edge, so they never lean over owned tiles.
    const tallOk = d >= 2.5;
    if (forest > 0.58) {
      if (tallOk && r < 0.5) return { sprite: hash2(x, y + 77) < 0.45 ? PINE : OAK, dx: jx + Math.sign(jx), dy: -8 + jy * 2, tall: true };
      if (r < 0.62) return { sprite: hash2(x, y + 5) < 0.3 ? BUSH_BERRY : BUSH_PLAIN, dx: jx, dy: 0, tall: false };
      if (r < 0.7) return flat(MUSHROOMS);
      if (r < 0.78) return flat(TALL_GRASS);
      return null;
    }
    if (meadow > 0.6) {
      if (r < 0.3) return flower();
      if (r < 0.45) return flat(TALL_GRASS);
      if (r < 0.48) return { sprite: BUSH_PLAIN, dx: jx, dy: 0, tall: false };
      return null;
    }
    if (meadow < 0.3) {
      if (r < 0.1) return flat(PEBBLES);
      if (r < 0.15) return flat(DIRT);
      if (r < 0.19) return { sprite: BOULDER, dx: jx, dy: 0, tall: false };
      if (r < 0.24) return flat(TALL_GRASS);
      return null;
    }
    if (tallOk && r < 0.04) return { sprite: OAK, dx: jx, dy: -8 + jy * 2, tall: true };
    if (r < 0.08) return { sprite: BUSH_PLAIN, dx: jx, dy: 0, tall: false };
    if (r < 0.13) return flat(TALL_GRASS);
    if (r < 0.17) return flower();
    if (r < 0.2) return flat(PEBBLES);
    return null;
  }

  /**
   * Paints tiles x0..x1, y0..y1 (inclusive) in layers: ground, the wild
   * grass over the land's edge, then growth (one row further down too,
   * since trees reach up into the tile above). The mist goes on top, from
   * fogImage().
   */
  paint(pen: GroundPen, x0: number, y0: number, x1: number, y1: number): void {
    const w = this.world;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) pen.sprite(this.baseTile(x, y), x * TILE, y * TILE);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.owned(x, y)) this.paintEdge(pen, x, y);
    // Foundations over the grass, from one row up: one's shadow falls on the row below it.
    for (let y = y0 - 1; y <= y1; y++) for (let x = x0; x <= x1; x++) if (w.groundAt(x, y) >= 0) this.paintFloor(pen, x, y, y >= y0, y + 1 <= y1);
    for (let y = y0; y <= y1 + 1; y++) {
      for (let x = x0; x <= x1; x++) {
        const dec = this.decorAt(x, y);
        if (!dec) continue;
        if (dec.tall) pen.shadow(x * TILE + dec.dx + 1, y * TILE + dec.dy + 19, 15, 6, 0.3);
        else if (dec.sprite.height === TILE) pen.shadow(x * TILE + dec.dx + 2, y * TILE + dec.dy + 12, 12, 4, 0.22);
        pen.sprite(dec.sprite, x * TILE + dec.dx, y * TILE + dec.dy);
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

  /** Wild grass growing over the sides of an owned tile that border the wild, over a soft shade. */
  private paintEdge(pen: GroundPen, x: number, y: number): void {
    const w = this.world;
    const wx = x * TILE;
    const wy = y * TILE;
    const v = (side: number) => FRINGE[side]![Math.floor(hash2(x * 7 + side, y * 13) * 4)]!;
    if (!w.owned(x, y - 1)) {
      pen.rect(wx, wy, TILE, 3, ":", 0.3);
      pen.sprite(v(0), wx, wy);
    }
    if (!w.owned(x, y + 1)) {
      pen.rect(wx, wy + TILE - 3, TILE, 3, ":", 0.3);
      pen.sprite(v(1), wx, wy + TILE - 3);
    }
    if (!w.owned(x - 1, y)) {
      pen.rect(wx, wy, 3, TILE, ":", 0.3);
      pen.sprite(v(2), wx, wy);
    }
    if (!w.owned(x + 1, y)) {
      pen.rect(wx + TILE - 3, wy, 3, TILE, ":", 0.3);
      pen.sprite(v(3), wx + TILE - 3, wy);
    }
  }

  /**
   * The mist over a chunk as a small image, FOG_CELLS pixels per tile, to
   * be drawn stretched over the chunk without smoothing (so it keeps its
   * pixel-art steps). Null where the chunk has no mist. Cached until the
   * land changes.
   */
  fogImage(cx: number, cy: number): Baked | null {
    const id = cy * (MAP / CHUNK) + cx;
    let img = this.fog.get(id);
    if (img === undefined) {
      img = this.bakeFog(cx, cy);
      this.fog.set(id, img);
    }
    return img;
  }

  private bakeFog(cx: number, cy: number): Baked | null {
    const n = CHUNK * FOG_CELLS;
    const alpha = new Float32Array(n * n);
    let any = false;
    for (let ty = 0; ty < CHUNK; ty++) {
      for (let tx = 0; tx < CHUNK; tx++) {
        const x = cx * CHUNK + tx;
        const y = cy * CHUNK + ty;
        const c00 = this.corner(x, y);
        const c10 = this.corner(x + 1, y);
        const c01 = this.corner(x, y + 1);
        const c11 = this.corner(x + 1, y + 1);
        const o00 = this.openCorner(x, y);
        const o10 = this.openCorner(x + 1, y);
        const o01 = this.openCorner(x, y + 1);
        const o11 = this.openCorner(x + 1, y + 1);
        for (let j = 0; j < FOG_CELLS; j++) {
          const v = (j + 0.5) / FOG_CELLS;
          for (let i = 0; i < FOG_CELLS; i++) {
            const u = (i + 0.5) / FOG_CELLS;
            const d = lerp2(c00, c10, c01, c11, u, v);
            const o = lerp2(o00, o10, o01, o11, u, v);
            const a = level(fogAlpha(d, o));
            if (a > 0) any = true;
            alpha[(ty * FOG_CELLS + j) * n + tx * FOG_CELLS + i] = a;
          }
        }
      }
    }
    if (!any) return null;
    const hex = colour(this.fogKey);
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return bake(n, n, (ctx) => {
      const data = ctx.getImageData(0, 0, n, n);
      for (let i = 0; i < n * n; i++) {
        data.data[i * 4] = r;
        data.data[i * 4 + 1] = g;
        data.data[i * 4 + 2] = b;
        data.data[i * 4 + 3] = Math.round(alpha[i]! * 255);
      }
      ctx.putImageData(data, 0, 0);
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

/** Opacity rounded to one of FOG_LEVELS steps. */
function level(a: number): number {
  return Math.round(a * FOG_LEVELS) / FOG_LEVELS;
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
  const fog = terrain.fogImage(cx, cy);
  if (fog) {
    const px = CHUNK * TILE * k;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fog, 0, 0, px, px);
  }
}
