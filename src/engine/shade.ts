// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Shading for hand-drawn sprite masks. Art is drawn as a silhouette in
// material symbols (% & @), plus any palette keys placed by hand, which are
// kept exactly (cracks, moss, glyphs, stitches). shadeMask() turns the
// material areas into finished pixels in one consistent style:
// - light from the top left and in front, five tones per material; the
//   silhouette is lit as a rounded shape (its height is the distance to the
//   edge), so lighting follows the form instead of a flat gradient;
// - a selective outline: the material's darkest tone on edges facing the
//   light, ink on edges facing away, so lit edges don't look heavy;
// - rim light: a reflected tone along a straight run of the right edge;
// - a glint on the most lit pixel, for materials that shine.
// Art is seen in 3/4 view, from the front and above. A material's top
// faces (lids, rims, the upper side of a log) are drawn in its top symbol
// (^ ! ? for % & @): they face up into the light, so they take the two
// lightest tones, with the lightest along their front lip, while the
// front faces of that material keep to the middle three, so the two read
// as planes.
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
/** Mask symbols for the top faces of those materials, in the same order. */
export const TOP_SYMBOLS = "^!?";

export function shadeMask(rows: readonly string[], materials: readonly Material[]): string[] {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const at = (x: number, y: number): string => (y >= 0 && y < h && x >= 0 && x < w ? rows[y]![x]! : CLEAR);
  const inside = (x: number, y: number) => at(x, y) !== CLEAR;
  const mat = (ch: string) => {
    const m = MATERIAL_SYMBOLS.indexOf(ch);
    return m >= 0 ? m : TOP_SYMBOLS.indexOf(ch);
  };
  const isTop = (x: number, y: number) => TOP_SYMBOLS.includes(at(x, y));
  // Materials with a top face somewhere: their front faces keep to the middle tones.
  const hasTop = new Set<number>();
  for (const r of rows) for (const ch of r) if (TOP_SYMBOLS.includes(ch)) hasTop.add(TOP_SYMBOLS.indexOf(ch));

  // Distance of every pixel to the outside (chamfer 3-4), as a height field:
  // the silhouette is treated as a rounded shape, so lighting follows its form.
  const dist = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) dist[y * w + x] = inside(x, y) ? 1e6 : 0;
  const d = (x: number, y: number) => (y >= 0 && y < h && x >= 0 && x < w ? dist[y * w + x]! : 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      if (dist[i] === 0) continue;
      dist[i] = Math.min(dist[i]!, d(x - 1, y) + 3, d(x, y - 1) + 3, d(x - 1, y - 1) + 4, d(x + 1, y - 1) + 4);
    }
  }
  for (let y = h - 1; y >= 0; y--) {
    for (let x = w - 1; x >= 0; x--) {
      const i = y * w + x;
      if (dist[i] === 0) continue;
      dist[i] = Math.min(dist[i]!, d(x + 1, y) + 3, d(x, y + 1) + 3, d(x + 1, y + 1) + 4, d(x - 1, y + 1) + 4);
    }
  }
  const height = (x: number, y: number) => Math.sqrt(d(x, y) / 3);

  // Light from the top left and in front.
  const L = [-0.55, -0.6, 0.58];

  const out: string[][] = rows.map((r) => [...r]);
  const glintAt = new Map<number, { x: number; y: number; v: number }>();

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
      const nx = (height(x - 1, y) - height(x + 1, y)) / 2;
      const ny = (height(x, y - 1) - height(x, y + 1)) / 2;
      const len = Math.hypot(nx, ny, 1);
      const v = (nx * L[0]! + ny * L[1]! + L[2]!) / len; // 0 (dark) .. 1 (lit)
      let tone = v > 0.86 ? 4 : v > 0.7 ? 3 : v > 0.5 ? 2 : v > 0.3 ? 1 : 0;
      if (isTop(x, y)) {
        // Facing up: lit, lightest along the front lip where it turns down into the front face.
        const lip = inside(x, y + 1) && !isTop(x, y + 1);
        tone = lip || v > 0.5 ? 4 : 3;
      } else if (hasTop.has(m)) {
        tone = Math.max(1, Math.min(3, tone));
      }
      // Rim light: along a straight run of the right edge, on the dark side.
      const rimRight = !inside(x + 2, y) && inside(x + 1, y - 1) && inside(x + 1, y + 1);
      if (material.rim && rimRight && tone <= 1) out[y]![x] = material.rim;
      else out[y]![x] = tones[tone]!;
      if (material.glint && (!hasTop.has(m) || isTop(x, y))) {
        // A top face catches the light anyway: its most lit pixel always shines.
        const shine = isTop(x, y) ? v + 0.5 : v;
        const g = glintAt.get(m);
        if (!g || shine > g.v) glintAt.set(m, { x, y, v: shine });
      }
    }
  }
  for (const [m, g] of glintAt) {
    if (g.v > 0.8) out[g.y]![g.x] = materials[m]!.glint!;
  }
  return out.map((r) => r.join(""));
}
