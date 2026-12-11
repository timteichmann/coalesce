// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Shading for hand-drawn sprite masks. Art is drawn as a silhouette in
// material symbols (% & @), plus any palette keys placed by hand, which are
// kept exactly (cracks, moss, glyphs, stitches). shadeMask() turns the
// material areas into finished pixels in one consistent style:
// - light from the top left, five tones per material;
// - a selective outline: the material's darkest tone on edges facing the
//   light, ink on edges facing away, so lit edges don't look heavy;
// - rim light: a cool reflected tone along the inner shadow-side edge;
// - a glint on the most lit pixel, for materials that shine.
// The result is ordinary sprite rows, so everything downstream is the same.

import { CLEAR, INK } from "./palette.ts";

export interface Material {
  /** Five palette keys, darkest to lightest. */
  readonly tones: string;
  /** Reflected light along the shadow-side edge, if any. */
  readonly rim?: string;
  /** The brightest single pixel, if the material shines. */
  readonly glint?: string;
}

/** Mask symbols that stand for materials, in order: first, second, third. */
export const MATERIAL_SYMBOLS = "%&@";

export function shadeMask(rows: readonly string[], materials: readonly Material[]): string[] {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const at = (x: number, y: number): string => (y >= 0 && y < h && x >= 0 && x < w ? rows[y]![x]! : CLEAR);
  const inside = (x: number, y: number) => at(x, y) !== CLEAR;
  const mat = (ch: string) => MATERIAL_SYMBOLS.indexOf(ch);

  // Bounds of the whole sprite, for the light gradient.
  let minX = w, maxX = -1, minY = h, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
    }
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const rx = Math.max(1, (maxX - minX + 1) / 2);
  const ry = Math.max(1, (maxY - minY + 1) / 2);

  const out: string[][] = rows.map((r) => [...r]);
  const glintAt = new Map<number, { x: number; y: number; t: number }>();

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const m = mat(at(x, y));
      if (m < 0) continue;
      const material = materials[m];
      if (!material) throw new Error(`mask uses material ${m + 1} but only ${materials.length} given`);
      const tones = material.tones;
      const outL = !inside(x - 1, y), outR = !inside(x + 1, y), outU = !inside(x, y - 1), outD = !inside(x, y + 1);
      if (outL || outR || outU || outD) {
        // Edges facing the light (top/left only) get the material's darkest tone.
        out[y]![x] = (outU || outL) && !outR && !outD ? tones[0]! : INK;
        continue;
      }
      // Light along the top-left diagonal, plus a bevel near the edges.
      let t = ((x - cx) / rx + (y - cy) / ry) / 2;
      if (!inside(x - 2, y) || !inside(x, y - 2)) t -= 0.25;
      if (!inside(x + 2, y) || !inside(x, y + 2)) t += 0.25;
      const tone = t < -0.6 ? 4 : t < -0.25 ? 3 : t < 0.15 ? 2 : t < 0.5 ? 1 : 0;
      const shadowEdge = !inside(x + 1, y + 1) && (!inside(x + 2, y) || !inside(x, y + 2));
      if (material.rim && shadowEdge && tone <= 1) out[y]![x] = material.rim;
      else out[y]![x] = tones[tone]!;
      if (material.glint) {
        const g = glintAt.get(m);
        if (!g || t < g.t) glintAt.set(m, { x, y, t });
      }
    }
  }
  for (const [m, g] of glintAt) {
    if (g.t < -0.45) out[g.y]![g.x] = materials[m]!.glint!;
  }
  return out.map((r) => r.join(""));
}
