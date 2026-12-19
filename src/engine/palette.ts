// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The palette: twelve ramps of seven tones, dark to light, plus pure white.
// Ramps shift hue along their length (cool, saturated shadows; warm, softer
// highlights), which is what makes shading look painted rather than tinted.
// Every colour has a one-character key so sprites can be written as text;
// "." is transparent. Within a ramp the keys run dark to light, so
// lighter()/darker() just step along it. Nothing may use colours outside it.

export interface Ramp {
  readonly name: string;
  /** Keys from darkest to lightest. */
  readonly keys: string;
  readonly colours: readonly string[];
}

const RAMP_DEFS: readonly (readonly [string, string, readonly string[]])[] = [
  ["ink", "0123456", ["#13151f", "#2d2f3e", "#4c4e62", "#727289", "#9a99ae", "#c4c2d2", "#e8e6ef"]],
  ["stone", "abcdefg", ["#21120c", "#412a1f", "#664838", "#8c6d59", "#b09580", "#d4c0ae", "#efe6dc"]],
  ["wood", "hijklmn", ["#2d0701", "#561a01", "#81360b", "#ab5d2c", "#ce8959", "#ebb890", "#fbe3cd"]],
  ["red", "opqrstu", ["#37000b", "#680016", "#9b0021", "#cc3436", "#f16c59", "#ffa58c", "#ffdbc9"]],
  ["gold", "vwxyzAB", ["#2c0a00", "#522100", "#794100", "#9e6900", "#be9500", "#dbc370", "#f1e9c1"]],
  ["green", "CDEFGHI", ["#002005", "#003f0a", "#006311", "#3d882b", "#78ad54", "#b1d18b", "#e2eeca"]],
  ["teal", "JKLMNOP", ["#001d24", "#003c44", "#006066", "#008888", "#43afaa", "#8cd4cc", "#cef0ea"]],
  ["blue", "QRSTUVW", ["#07103b", "#0d2a6b", "#164b9d", "#2d74c9", "#57a0ea", "#8ecbff", "#ccedff"]],
  ["violet", "XYZ789#", ["#27022c", "#491058", "#6d2d89", "#9154b9", "#b182e0", "#d0b4fe", "#ebe1ff"]],
  // Softer living greens for the ground and the wild, from blue-green
  // shade to sunlit yellow-green, so the land looks lit by a warm sun and
  // the saturated "green" ramp stays free for items to stand out.
  ["moss", ",;:-=+~", ["#0e241d", "#173a29", "#215231", "#336b35", "#4f8639", "#79a244", "#a9bf5c"]],
  // Two more greys, so grey materials don't all share "ink": a cold blue
  // for worked steel and bright metal, and a warm, dull grey for matte
  // things (lead, ash, pewter). Their keys are Greek letters: they live
  // in materials, hand-drawn art rarely needs them.
  ["steel", "αβγδεζη", ["#121a26", "#243246", "#3a4b62", "#586b83", "#7e90a6", "#aebccb", "#e3eaf1"]],
  ["pewter", "κλμνξοπ", ["#1d1b16", "#35322a", "#504c41", "#6d685b", "#8b8677", "#aca697", "#d0cbbd"]],
];

export const RAMPS: readonly Ramp[] = RAMP_DEFS.map(([name, keys, colours]) => ({ name, keys, colours }));

/** Key for transparent pixels in sprite text. */
export const CLEAR = ".";
/** Pure white, for flashes and the brightest glints. */
export const WHITE = "*";

/** Colour by key. */
export const PALETTE: Readonly<Record<string, string>> = (() => {
  const out: Record<string, string> = { [WHITE]: "#ffffff" };
  for (const ramp of RAMPS) {
    for (let i = 0; i < ramp.keys.length; i++) out[ramp.keys[i]!] = ramp.colours[i]!;
  }
  return out;
})();

const rampOf = new Map<string, { ramp: Ramp; index: number }>();
for (const ramp of RAMPS) for (let i = 0; i < ramp.keys.length; i++) rampOf.set(ramp.keys[i]!, { ramp, index: i });

/** Colour for a key; throws on unknown keys so typos surface at once. */
export function colour(key: string): string {
  const c = PALETTE[key];
  if (c === undefined) throw new Error(`unknown palette key "${key}"`);
  return c;
}

/** The key `steps` tones lighter in the same ramp (clamped; white stays white). */
export function lighter(key: string, steps = 1): string {
  return shift(key, steps);
}

/** The key `steps` tones darker in the same ramp (clamped; white maps to ink). */
export function darker(key: string, steps = 1): string {
  if (key === WHITE) return shift("6", 1 - steps);
  return shift(key, -steps);
}

function shift(key: string, steps: number): string {
  if (key === WHITE || key === CLEAR) return key;
  const at = rampOf.get(key);
  if (!at) throw new Error(`unknown palette key "${key}"`);
  const i = Math.max(0, Math.min(at.ramp.keys.length - 1, at.index + steps));
  return at.ramp.keys[i]!;
}

/** `rgba()` CSS string for a key at the given opacity (for code-cast shadows and glows). */
export function rgba(key: string, alpha: number): string {
  const hex = colour(key);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

/**
 * Glow: a palette colour at partial opacity, for the soft light the
 * shader bakes around glowing things (see engine/shade.ts). Each colour
 * has GLOW_LEVELS strengths, strongest first; their keys are made here,
 * from Unicode's private use area, and never typed by hand.
 */
export const GLOW_ALPHA: readonly number[] = [0.5, 0.22];
const glowKeys = new Map<string, string>();
const glowFill = new Map<string, string>();
{
  let next = 0xe000;
  for (const key of [WHITE, ...RAMPS.flatMap((r) => [...r.keys])]) {
    GLOW_ALPHA.forEach((a, level) => {
      const g = String.fromCharCode(next++);
      glowKeys.set(`${key}${level}`, g);
      glowFill.set(g, rgba(key, a));
    });
  }
}

/** The glow key for a colour at a strength (0 strongest). */
export function glowKey(key: string, level: number): string {
  const g = glowKeys.get(`${key}${level}`);
  if (g === undefined) throw new Error(`no glow for "${key}" at level ${level}`);
  return g;
}

/** Whether a key is a glow key. */
export function isGlow(key: string): boolean {
  return glowFill.has(key);
}

/** The fill for any key: a palette colour or a glow's rgba(). */
export function fill(key: string): string {
  return glowFill.get(key) ?? colour(key);
}

/** Ink used for outlines and cast shadows. */
export const INK = "0";
