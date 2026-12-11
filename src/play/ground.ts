// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The ground under the map, painted into chunks (engine/chunks.ts): grass
// on owned land, darker wild ground beyond it. Tiles come from a few baked
// variants picked by a fixed hash, so the ground never flickers and a chunk
// costs one drawImage per tile to paint.

import type { Paint2D } from "../engine/bake.ts";
import { hash2 } from "../engine/rng.ts";
import { Sprite } from "../engine/sprites.ts";
import type { World } from "../game/world.ts";

export const TILE = 16;
/** Chunk size in tiles. */
export const CHUNK = 16;

/**
 * A calm grass tile: an even base with a few small tufts (a lit blade over
 * a shaded one) and the odd darker patch, so items stand out on it.
 * keys: base, shade, light.
 */
function grassTile(name: string, seed: number, keys: string): Sprite {
  const g: string[][] = Array.from({ length: TILE }, () => Array<string>(TILE).fill(keys[0]!));
  const tufts = 2 + Math.floor(hash2(seed, 99) * 3);
  for (let i = 0; i < tufts; i++) {
    const x = 1 + Math.floor(hash2(seed * 13 + i, 7) * (TILE - 3));
    const y = 2 + Math.floor(hash2(seed * 29 + i, 11) * (TILE - 3));
    g[y]![x] = keys[2]!;
    g[y - 1]![x] = keys[2]!;
    g[y]![x + 1] = keys[1]!;
  }
  if (hash2(seed, 5) < 0.5) {
    const x = Math.floor(hash2(seed, 6) * (TILE - 4));
    const y = Math.floor(hash2(seed, 8) * (TILE - 2));
    for (let dx = 0; dx < 4; dx++) g[y + 1]![x + dx] = keys[1]!;
    for (let dx = 1; dx < 3; dx++) g[y]![x + dx] = keys[1]!;
  }
  return new Sprite(name, g.map((r) => r.join("")));
}

const OWNED = Array.from({ length: 8 }, (_, i) => grassTile(`grass${i}`, i + 1, "FEG"));
const WILD = Array.from({ length: 8 }, (_, i) => grassTile(`wild${i}`, i + 21, "EDF"));

export function paintGroundChunk(world: World, ctx: Paint2D, cx: number, cy: number, k: number): void {
  for (let ty = 0; ty < CHUNK; ty++) {
    for (let tx = 0; tx < CHUNK; tx++) {
      const gx = cx * CHUNK + tx;
      const gy = cy * CHUNK + ty;
      const set = world.owned(gx, gy) ? OWNED : WILD;
      const tile = set[Math.floor(hash2(gx, gy) * set.length)]!;
      ctx.drawImage(tile.image("normal", k), tx * TILE * k, ty * TILE * k);
    }
  }
}
