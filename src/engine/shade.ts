// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Shading for hand-drawn sprite masks. Art is drawn as a silhouette in
// material symbols (% & @), plus any palette keys placed by hand, which are
// kept exactly (cracks, moss, glyphs, stitches). shadeMask() turns the
// material areas into finished pixels in one consistent style:
// - light from the top left and in front, five tones per material; the
//   silhouette is lit as a rounded shape (its height is the distance to the
//   edge), so lighting follows the form instead of a flat gradient; the
//   thing as a whole is lit the same way over that, so it is lighter
//   towards its top left and settles into shade at its foot;
// - outlines in the material's own colours, never plain black: its deepest
//   tone on edges facing away from the light, a lighter one on edges
//   facing it, so things sit in the world as its leaves and stones do;
// - bounce light: the ground lifts the dark side just inside its outline;
//   a material may have a rim colour of its own there (glass, steel);
// - grain: surfaces that don't shine break up in short dashes;
// - a glint on the most lit pixel, for materials that shine.
// Art is seen in 3/4 view, from the front and above. A material's top
// faces (lids, rims, the upper side of a log) are drawn in its top symbol
// (^ ! ? for % & @): they face up into the light, so they take the two
// lightest tones, with the lightest along their front lip, while the
// front faces of that material keep to the middle three, so the two read
// as planes.
// Everything else in the silhouette is lit the same way, so hand-drawn
// parts don't look pasted on:
// - hand-placed keys step one tone lighter or darker with the light (not
//   ink details, glints or glowing keys), and a hand-drawn ink outline
//   facing the light turns into a dark tone of what it borders;
// - contact shade: where one material sits on another, the lower one is
//   a tone darker just under it;
// - finishes: "metal" bands sharply (highlight, a dark reflection, a lit
//   lower part), "matte" keeps to soft middle tones and never shines;
// - glow: keys or materials that give light get a soft halo of their own
//   colour around them, two pixels deep, and a sprite may ask for a faint
//   aura around its whole outline (top items). Glow is baked into the
//   sprite as see-through palette colours, so it costs nothing to draw.
// The result is ordinary sprite rows, so everything downstream is the same.

import { hash2 } from "./rng.ts";
import { CLEAR, INK, WHITE, darker, glowKey, isGlow, lighter } from "./palette.ts";

export interface Material {
  /** Five palette keys, darkest to lightest. */
  readonly tones: string;
  /** Reflected light along the shadow-side edge, if any. */
  readonly rim?: string;
  /** The brightest single pixel, if the material shines. */
  readonly glint?: string;
  /** How the surface takes light (default: smooth shading). */
  readonly finish?: "metal" | "matte";
  /** Gives light: gets a glow around it. */
  readonly emit?: boolean;
}

export interface ShadeOptions {
  /** Hand-placed keys that give light: kept as drawn, with a glow around them. */
  readonly emit?: string;
  /** A faint glow of this colour around the whole outline (top items). */
  readonly aura?: string;
  /** Part of something that runs on past its edges (belts): lit evenly, so its pieces meet without a step. */
  readonly even?: boolean;
}

/** How much the light over the whole thing counts, and how much grain breaks it up. */
const WHOLE = 0.13;
const GRAIN = 0.07;

/** Keys kept exactly as drawn: outlines, deep shadow lines, pure white. */
const FIXED = new Set(["0", "1", WHITE]);

/** Mask symbols that stand for materials, in order: first, second, third. */
export const MATERIAL_SYMBOLS = "%&@";
/** Mask symbols for the top faces of those materials, in the same order. */
export const TOP_SYMBOLS = "^!?";

export function shadeMask(rows: readonly string[], materials: readonly Material[], opts: ShadeOptions = {}): string[] {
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

  // The light over the whole silhouette, from its bounds: -1 at the bottom right to 1 at the top left, scaled.
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      x0 = Math.min(x0, x), x1 = Math.max(x1, x), y0 = Math.min(y0, y), y1 = Math.max(y1, y);
    }
  }
  // Small things have no far side to speak of.
  const across = opts.even ? 0 : Math.min(1, (Math.max(x1 - x0, y1 - y0) + 1) / 12) * WHOLE;
  const whole = (x: number, y: number) => across * (1 - (x - x0) / Math.max(1, x1 - x0) - ((y - y0) / Math.max(1, y1 - y0)));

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
        // Edges facing the light (top/left only) are lighter, lightest where they face it squarely.
        const facing = (outU || outL) && !outR && !outD;
        out[y]![x] = facing ? tones[outU && outL ? 1 : 0]! : darker(tones[0]!);
        continue;
      }
      const nx = (height(x - 1, y) - height(x + 1, y)) / 2;
      const ny = (height(x, y - 1) - height(x, y + 1)) / 2;
      const len = Math.hypot(nx, ny, 1);
      const grain = material.finish === "metal" || material.glint || material.emit ? 0 : (hash2(x >> 1, y * 5 + m) - 0.5) * 2 * GRAIN;
      const v = (nx * L[0]! + ny * L[1]! + L[2]!) / len + whole(x, y) + grain; // 0 (dark) .. 1 (lit)
      let tone =
        material.finish === "metal"
          ? v > 0.88 ? 4 : v > 0.74 ? 3 : v > 0.6 ? 1 : v > 0.38 ? 2 : 0
          : v > 0.86 ? 4 : v > 0.7 ? 3 : v > 0.5 ? 2 : v > 0.3 ? 1 : 0;
      if (material.finish === "matte") tone = Math.max(1, Math.min(3, tone));
      if (isTop(x, y)) {
        // Facing up: lit, lightest along the front lip where it turns down into the front face.
        const lip = inside(x, y + 1) && !isTop(x, y + 1);
        tone = lip || v > 0.5 ? 4 : 3;
      } else if (hasTop.has(m)) {
        tone = Math.max(1, Math.min(3, tone));
      }
      // Contact shade: just under another material, this one is in its shadow.
      const above = mat(at(x, y - 1));
      if (above >= 0 && above !== m && !isTop(x, y)) tone = Math.max(0, tone - 1);
      // Bounce light: along a straight run of the right edge, on the dark side.
      const rimRight = !inside(x + 2, y) && inside(x + 1, y - 1) && inside(x + 1, y + 1);
      if (!material.rim && rimRight && tone === 0) tone = 1;
      if (material.rim && rimRight && tone <= 1) out[y]![x] = material.rim;
      else out[y]![x] = tones[tone]!;
      if (material.glint && material.finish !== "matte" && (!hasTop.has(m) || isTop(x, y))) {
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

  // Hand-placed keys: lit like the rest, outlines like the materials'.
  const emit = new Set(opts.emit ?? "");
  const hand = (ch: string) => ch !== CLEAR && mat(ch) < 0 && !emit.has(ch) && !isGlow(ch);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const ch = at(x, y);
      if (!hand(ch)) continue;
      const outL = !inside(x - 1, y), outR = !inside(x + 1, y), outU = !inside(x, y - 1), outD = !inside(x, y + 1);
      if (outL || outR || outU || outD) {
        if (ch !== INK) continue;
        // An ink outline takes the colour of what it borders: a dark tone facing the light, the deepest facing away.
        const facing = (outU || outL) && !outR && !outD;
        const inner = facing ? (inside(x + 1, y) ? out[y]![x + 1]! : out[y + 1]![x]!) : !outL ? out[y]![x - 1]! : !outU ? out[y - 1]![x]! : CLEAR;
        if (inner !== CLEAR && !FIXED.has(inner) && !emit.has(inner) && !isGlow(inner)) out[y]![x] = darker(inner, facing ? 3 : 6);
        continue;
      }
      if (FIXED.has(ch)) continue;
      const nx = (height(x - 1, y) - height(x + 1, y)) / 2;
      const ny = (height(x, y - 1) - height(x, y + 1)) / 2;
      const v = (nx * L[0]! + ny * L[1]! + L[2]!) / Math.hypot(nx, ny, 1) + whole(x, y);
      // Steps where the material around would sit in its upper or lower tones.
      if (v > 0.7) out[y]![x] = lighter(ch);
      else if (v < 0.5) out[y]![x] = darker(ch);
    }
  }

  // Glow: a halo two pixels deep around what gives light, then the aura.
  const lit = (x: number, y: number): string | null => {
    const ch = at(x, y);
    if (ch === CLEAR) return null;
    if (emit.has(ch)) return out[y]![x]!;
    const m = mat(ch);
    return m >= 0 && materials[m]!.emit ? materials[m]!.tones[4]! : null;
  };
  const halo: (string | null)[] = new Array(w * h).fill(null);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (inside(x, y)) continue;
      let best: { key: string; d: number } | null = null;
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          const key = lit(x + dx, y + dy);
          if (key === null) continue;
          const d = Math.max(Math.abs(dx), Math.abs(dy));
          if (!best || d < best.d) best = { key, d };
        }
      }
      if (best) halo[y * w + x] = glowKey(best.key, best.d - 1);
      else if (opts.aura && (inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1))) {
        halo[y * w + x] = glowKey(opts.aura, 1);
      }
    }
  }
  halo.forEach((g, i) => {
    if (g !== null) out[Math.floor(i / w)]![i % w] = g;
  });
  return out.map((r) => r.join(""));
}
