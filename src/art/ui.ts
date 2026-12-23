// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Interface skins: the small details that dress bars, menus and buttons in
// an era's materials. They are painted into the baked panels (see
// PanelDeco), so a dressed panel costs one image draw like a plain one.
// Everything comes from fixed hashes of the pixel position, so a panel
// looks the same every time it is baked.

import { bake, type Baked, type Paint2D } from "../engine/bake.ts";
import type { Gfx, PanelDeco } from "../engine/gfx.ts";
import { colour, darker, lighter } from "../engine/palette.ts";
import { hash2 } from "../engine/rng.ts";
import { parseRows, type Parsed } from "../engine/sprites.ts";

export interface Skin {
  /** Panels, bars and cards. */
  readonly frame: PanelDeco;
  /** Buttons. */
  readonly button: PanelDeco;
  /** Draws a divider `w` wide centred on `cx`, with its top at `y` (5 pixels tall). */
  divider(g: Gfx, cx: number, y: number, w: number): void;
  /** Draws a standing divider `h` tall centred on `cx`, with its top at `y` (5 pixels wide), to part columns. */
  rule(g: Gfx, cx: number, y: number, h: number): void;
}

/** Panels at least this big in both directions are cards and get corner pieces; smaller ones are bars. */
const CARD = 48;

function dot(ctx: Paint2D, x: number, y: number, key: string, alpha = 1): void {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour(key);
  ctx.fillRect(x, y, 1, 1);
}

function run(ctx: Paint2D, x: number, y: number, w: number, h: number, key: string, alpha = 1): void {
  if (w <= 0 || h <= 0) return;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = colour(key);
  ctx.fillRect(x, y, w, h);
}

/** Smooth value noise in [0, 1) on a grid of `cell` pixels. */
function noise(x: number, y: number, cell: number, seed: number): number {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  const fx = x / cell - gx;
  const fy = y / cell - gy;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash2(gx * 7 + seed, gy);
  const b = hash2((gx + 1) * 7 + seed, gy);
  const c = hash2(gx * 7 + seed, gy + 1);
  const d = hash2((gx + 1) * 7 + seed, gy + 1);
  return (a + (b - a) * sx) * (1 - sy) + (c + (d - c) * sx) * sy;
}

/** A small piece of pixel art, painted at (x, y), optionally mirrored. */
function piece(ctx: Paint2D, p: Parsed, x: number, y: number, flipX = false, flipY = false): void {
  ctx.globalAlpha = 1;
  for (let py = 0; py < p.height; py++) {
    for (let px = 0; px < p.width; px++) {
      const k = p.keys[py * p.width + px]!;
      if (k === ".") continue;
      ctx.fillStyle = colour(k);
      ctx.fillRect(x + (flipX ? p.width - 1 - px : px), y + (flipY ? p.height - 1 - py : py), 1, 1);
    }
  }
}

/** The same piece in all four corners of a w × h panel, `inset` pixels in. */
function corners(ctx: Paint2D, p: Parsed, w: number, h: number, inset: number): void {
  piece(ctx, p, inset, inset);
  piece(ctx, p, w - inset - p.width, inset, true);
  piece(ctx, p, inset, h - inset - p.height, false, true);
  piece(ctx, p, w - inset - p.width, h - inset - p.height, true, true);
}

/** Dividers baked per width. */
function dividers(paint: (ctx: Paint2D, w: number) => void): (g: Gfx, cx: number, y: number, w: number) => void {
  const cache = new Map<number, Baked>();
  return (g, cx, y, w) => {
    const dw = Math.max(9, Math.round(w));
    let img = cache.get(dw);
    if (!img) {
      if (cache.size > 32) cache.clear();
      img = bake(dw, 5, (ctx) => paint(ctx, dw));
      cache.set(dw, img);
    }
    g.image(img, Math.round(cx - dw / 2), y);
  };
}

/** Standing dividers baked per height. */
function rules(paint: (ctx: Paint2D, h: number) => void): (g: Gfx, cx: number, y: number, h: number) => void {
  const cache = new Map<number, Baked>();
  return (g, cx, y, h) => {
    const dh = Math.max(5, Math.round(h));
    let img = cache.get(dh);
    if (!img) {
      if (cache.size > 32) cache.clear();
      img = bake(5, dh, (ctx) => paint(ctx, dh));
      cache.set(dh, img);
    }
    g.image(img, Math.round(cx) - 2, y);
  };
}

// --- Stone Age: hide stretched on a frame of sticks, lashed with cord. ---

/** A flint point, the centre of a Stone Age divider. */
const POINT = parseRows("ui:point", [
  "...3...",
  "..243..",
  ".12N32.",
  "0123210",
  ".01210.",
]);

/** A three-pixel stick from (x, y), `len` long, lying along x (or along y when `down`). */
function stick(ctx: Paint2D, x: number, y: number, len: number, down: boolean, seed: number): void {
  const tones = ["m", "k", "i"];
  tones.forEach((k, i) => (down ? run(ctx, x + i, y, 1, len, k) : run(ctx, x, y + i, len, 1, k)));
  // Grain and knots along the stick.
  for (let t = 1; t < len - 1; t++) {
    const n = hash2(t + seed * 31, seed);
    const at = (i: number, k: string, a = 1) => (down ? dot(ctx, x + i, y + t, k, a) : dot(ctx, x + t, y + i, k, a));
    if (n < 0.1) at(1, "j", 0.8);
    else if (n < 0.14) {
      at(0, "k");
      at(1, "i");
    } else if (n > 0.93) at(0, "n", 0.7);
  }
}

/** Cord wrapped round a stick: diagonal turns of light and dark sinew, `len` along the stick. */
function wrap(ctx: Paint2D, x: number, y: number, len: number, across: number, down: boolean): void {
  for (let t = 0; t < len; t++) {
    for (let i = 0; i < across; i++) {
      const k = (t + i) % 3 === 0 ? "d" : (t + i) % 3 === 1 ? "f" : "e";
      if (down) dot(ctx, x + i, y + t, k);
      else dot(ctx, x + t, y + i, k);
    }
  }
}

/** A corner where the sticks cross: a square lashing of cord. */
function lashCorner(ctx: Paint2D, w: number, h: number, right: boolean, bottom: boolean): void {
  const X = (x: number) => (right ? w - 1 - x : x);
  const Y = (y: number) => (bottom ? h - 1 - y : y);
  for (let y = 1; y < 8; y++) {
    for (let x = 1; x < 8; x++) {
      const edge = x === 7 || y === 7;
      const k = edge ? "a" : (x + y) % 3 === 0 ? "d" : (x + y) % 3 === 1 ? "f" : "e";
      if (x === 7 && y === 7) continue;
      dot(ctx, X(x), Y(y), k, edge ? 0.8 : 1);
    }
  }
}

/** Mottled hide: soft blotches and a few flecks. */
function hide(ctx: Paint2D, x0: number, y0: number, x1: number, y1: number, key: string): void {
  const dark = darker(key);
  const light = lighter(key);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const n = noise(x, y, 6, 11);
      if (n > 0.68) dot(ctx, x, y, dark, 0.22);
      else if (n < 0.26) dot(ctx, x, y, light, 0.1);
      const f = hash2(x * 3 + 5, y);
      if (f < 0.012) dot(ctx, x, y, dark, 0.5);
      else if (f < 0.02) dot(ctx, x, y, light, 0.35);
    }
  }
}

/** Lacing that holds the hide to a stick: a turn of cord over the stick into a hole in the hide. */
function lacesH(ctx: Paint2D, x0: number, x1: number, y: number, inward: number): void {
  for (let x = x0; x < x1 - 1; x += 16) {
    wrap(ctx, x, y, 2, 3, false);
    run(ctx, x - 1, y, 1, 3, "0", 0.35);
    run(ctx, x + 2, y, 1, 3, "0", 0.35);
    const hy = inward > 0 ? y + 3 : y - 1;
    dot(ctx, x, hy, "e");
    dot(ctx, x + 1, hy, "d");
    dot(ctx, x, hy + inward, "a", 0.7);
    dot(ctx, x + 1, hy + inward, "a", 0.4);
  }
}

function lacesV(ctx: Paint2D, x: number, y0: number, y1: number, inward: number): void {
  for (let y = y0; y < y1 - 1; y += 16) {
    wrap(ctx, x, y, 2, 3, true);
    run(ctx, x, y - 1, 3, 1, "0", 0.35);
    run(ctx, x, y + 2, 3, 1, "0", 0.35);
    const hx = inward > 0 ? x + 3 : x - 1;
    dot(ctx, hx, y, "e");
    dot(ctx, hx, y + 1, "d");
    dot(ctx, hx + inward, y, "a", 0.7);
    dot(ctx, hx + inward, y + 1, "a", 0.4);
  }
}

const STONE_FRAME: PanelDeco = {
  id: "stone-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    hide(ctx, 1, 1, w - 1, h - 1, key);
    if (card) {
      stick(ctx, 1, 1, w - 2, false, 1);
      stick(ctx, 1, h - 4, w - 2, false, 2);
      stick(ctx, 1, 1, h - 2, true, 3);
      stick(ctx, w - 4, 1, h - 2, true, 4);
      // Shade cast by the sticks onto the hide.
      run(ctx, 4, 4, w - 8, 1, "0", 0.3);
      run(ctx, 4, 5, 1, h - 9, "0", 0.22);
      lacesH(ctx, 12, w - 12, 1, 1);
      lacesH(ctx, 12, w - 12, h - 4, -1);
      lacesV(ctx, 1, 12, h - 12, 1);
      lacesV(ctx, w - 4, 12, h - 12, -1);
      lashCorner(ctx, w, h, false, false);
      lashCorner(ctx, w, h, true, false);
      lashCorner(ctx, w, h, false, true);
      lashCorner(ctx, w, h, true, true);
    } else {
      // A bar: two-pixel sticks along its long edges, bound with cord now and then.
      for (const y of [1, h - 3]) {
        run(ctx, 1, y, w - 2, 1, y === 1 ? "l" : "k");
        run(ctx, 1, y + 1, w - 2, 1, "i");
        for (let x = 2; x < w - 2; x++) if (hash2(x, y + 3) < 0.1) dot(ctx, x, y, "j", 0.7);
        for (let x = 10; x < w - 10; x += 24) wrap(ctx, x, y, 3, 2, false);
      }
      run(ctx, 1, 3, w - 2, 1, "0", 0.25);
    }
  },
};

const STONE_BUTTON: PanelDeco = {
  id: "stone-button",
  paint(ctx, w, h, key) {
    // Wood grain: long streaks along the plank.
    const dark = darker(key);
    for (let y = 2; y < h - 2; y++) {
      let x = 2 + Math.floor(hash2(y, w) * 6);
      while (x < w - 3) {
        const len = 3 + Math.floor(hash2(x, y * 5 + w) * 8);
        if (hash2(x * 7, y) < 0.45) run(ctx, x, y, Math.min(len, w - 2 - x), 1, dark, 0.28);
        x += len + 2 + Math.floor(hash2(x, y) * 6);
      }
    }
    // A knot.
    if (w >= 20) {
      const kx = 4 + Math.floor(hash2(w, h) * (w - 8));
      dot(ctx, kx, Math.floor(h / 2), darker(key, 2), 0.6);
      dot(ctx, kx + 1, Math.floor(h / 2), dark, 0.5);
    }
    // Cord lashed round both ends, clear of the label.
    if (w >= 24) {
      for (const x of [1, w - 3]) {
        for (let y = 1; y < h - 1; y++) {
          for (let i = 0; i < 2; i++) dot(ctx, x + i, y, (y + i) % 3 === 0 ? "d" : (y + i) % 3 === 1 ? "f" : "e");
        }
      }
      run(ctx, 3, 1, 1, h - 2, "0", 0.3);
      run(ctx, w - 4, 1, 1, h - 2, "0", 0.3);
    }
  },
};

const stoneDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  // A twisted cord either side of a flint point, with a bone bead at each side.
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 6) continue;
    dot(ctx, x, 2, x % 3 === 0 ? "d" : x % 3 === 1 ? "f" : "e");
    dot(ctx, x, 3, "0", 0.3);
  }
  piece(ctx, POINT, mid - 3, 0);
  for (const x of [mid - 6, mid + 5]) {
    run(ctx, x, 1, 2, 3, "f");
    dot(ctx, x, 1, "g");
    dot(ctx, x + 1, 3, "d");
  }
});

/** A twisted cord hanging between two bone beads. */
const stoneRule = rules((ctx, h) => {
  for (let y = 2; y < h - 2; y++) {
    dot(ctx, 2, y, y % 3 === 0 ? "d" : y % 3 === 1 ? "f" : "e");
    dot(ctx, 3, y, "0", 0.3);
  }
  for (const y of [0, h - 2]) {
    run(ctx, 1, y, 3, 2, "f");
    dot(ctx, 1, y, "g");
    dot(ctx, 3, y + 1, "d");
  }
});

// --- Fire & Clay: fired clay plaques, incised and stamped. ---

/** A stamped rosette for the corners of a card (its top-left pixel stays clear for the cut corner). */
const ROSETTE = parseRows("ui:rosette", [
  ".000000",
  "0jkllk0",
  "0klmlj0",
  "0lmAml0",
  "0lmlkj0",
  "0kljji0",
  "0000000",
]);

/** A small flame, the centre of a Fire & Clay divider. */
const FLAME = parseRows("ui:flame", [
  "..r..",
  ".rsr.",
  ".szs.",
  "rzABr",
  ".qzq.",
]);

/** Grit in the clay: flecks of darker and lighter. */
function grit(ctx: Paint2D, x0: number, y0: number, x1: number, y1: number, key: string): void {
  const dark = darker(key);
  const light = lighter(key);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const n = noise(x, y, 9, 23);
      if (n > 0.72) dot(ctx, x, y, dark, 0.09);
      const f = hash2(x + 101, y * 7);
      if (f < 0.018) dot(ctx, x, y, dark, 0.55);
      else if (f < 0.03) dot(ctx, x, y, light, 0.45);
    }
  }
}

/** A band three pixels tall of dark slip with light triangles painted on it, pointing away from the edge it sits on. */
function teeth(ctx: Paint2D, x0: number, x1: number, y: number, up: boolean): void {
  run(ctx, x0, y, x1 - x0, 3, "h");
  const widths = [5, 3, 1];
  for (let x = x0; x < x1 - 5; x += 6) {
    widths.forEach((tw, i) => run(ctx, x + (5 - tw) / 2 + 1, up ? y + 2 - i : y + i, tw, 1, i === 0 ? "l" : "m"));
  }
}

/** The same band down a side, its teeth pointing right (or left when `left`). */
function teethV(ctx: Paint2D, x: number, y0: number, y1: number, left: boolean): void {
  run(ctx, x, y0, 3, y1 - y0, "h");
  const widths = [5, 3, 1];
  for (let y = y0 + 1; y < y1 - 5; y += 6) {
    widths.forEach((tw, i) => run(ctx, left ? x + 2 - i : x + i, y + (5 - tw) / 2 + 1, 1, tw, i === 0 ? "l" : "m"));
  }
}

const CLAY_FRAME: PanelDeco = {
  id: "clay-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    grit(ctx, 2, 2, w - 2, h - 2, key);
    if (card) {
      // The painted band round all four edges, a stamped rosette on each corner.
      teeth(ctx, 1, w - 1, 1, false);
      teeth(ctx, 1, w - 1, h - 4, true);
      teethV(ctx, 1, 4, h - 4, false);
      teethV(ctx, w - 4, 4, h - 4, true);
      run(ctx, 4, 4, w - 8, 1, "0", 0.3);
      run(ctx, 4, 5, 1, h - 9, "0", 0.22);
      corners(ctx, ROSETTE, w, h, 0);
    } else {
      // A bar: a painted band of teeth along each long edge, as on a pot's rim.
      teeth(ctx, 1, w - 1, 1, false);
      teeth(ctx, 1, w - 1, h - 4, true);
    }
  },
};

const CLAY_BUTTON: PanelDeco = {
  id: "clay-button",
  paint(ctx, w, h, key) {
    // A glaze: a soft highlight along the top.
    const hi = lighter(key, 2);
    run(ctx, 3, 2, Math.floor((w - 6) * 0.6), 1, hi, 0.55);
    run(ctx, 3, 3, Math.floor((w - 6) * 0.3), 1, hi, 0.25);
    dot(ctx, 3, 2, "B", 0.9);
    // Clay studs at the ends.
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [4, w - 6]) {
        run(ctx, x, y, 2, 2, "j");
        dot(ctx, x, y, "l");
        dot(ctx, x + 1, y + 1, "h");
      }
    }
  },
};

const clayDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  const rows = [3, 2, 1, 2];
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 5) continue;
    const r = rows[x % 4]!;
    dot(ctx, x, r, "h", 0.85);
    dot(ctx, x, r + 1, "m", 0.4);
  }
  piece(ctx, FLAME, mid - 2, 0);
});

/** The divider's incised zigzag, standing up, fading out at both ends. */
const clayRule = rules((ctx, h) => {
  const cols = [3, 2, 1, 2];
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 4);
    const c = cols[y % 4]!;
    dot(ctx, c, y, "g", fade);
    dot(ctx, c + 1, y, "m", 0.5 * fade);
  }
});

// --- No era look yet. ---

const NONE: PanelDeco = { id: "", paint() {} };

const plainDivider = dividers((ctx, w) => {
  run(ctx, 0, 2, w, 1, "0", 0.4);
});

const plainRule = rules((ctx, h) => {
  run(ctx, 2, 0, 1, h, "0", 0.4);
});

export const STONE_SKIN: Skin = { frame: STONE_FRAME, button: STONE_BUTTON, divider: stoneDivider, rule: stoneRule };
// --- Bronze Age: oak boards with bronze bands and rivets, a patina-green ring. ---

/** A bronze rivet: a domed head with a glint. */
const RIVET = parseRows("ui:rivet", [
  ".yy.",
  "yAzx",
  "yzxw",
  ".xw.",
]);

/** A bronze corner plate, riveted. */
const PLATE = parseRows("ui:plate", [
  "wxxxxxw",
  "xzAzyyx",
  "xAByyx.",
  "xzyyx..",
  "xyyx...",
  "xyx....",
  "wx.....",
]);

/** A ring of bronze with a patina-green rim, the centre of a Bronze Age divider. */
const RING = parseRows("ui:ring", [
  ".xzx.",
  "xM.zx",
  "z...z",
  "xM.yx",
  ".xyx.",
]);

/** Oak grain: long faint streaks along the boards, a knot now and then. */
function grain(ctx: Paint2D, x0: number, y0: number, x1: number, y1: number, key: string): void {
  const dark = darker(key);
  const light = lighter(key);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const n = noise(x * 0.25, y * 3, 3, 41);
      if (n > 0.7) dot(ctx, x, y, dark, 0.14);
      else if (n < 0.18) dot(ctx, x, y, light, 0.1);
    }
    // A seam between boards every 9 pixels.
    if ((y - y0) % 9 === 8) run(ctx, x0, y, x1 - x0, 1, dark, 0.3);
  }
}

/** A bronze band one pixel bright over one dark, along a bar's edge, riveted. */
function band(ctx: Paint2D, x0: number, x1: number, y: number): void {
  run(ctx, x0, y, x1 - x0, 1, "z", 0.7);
  run(ctx, x0, y + 1, x1 - x0, 1, "x", 0.7);
  for (let x = x0 + 4; x + 4 < x1; x += 16) piece(ctx, RIVET, x, y - 1);
}

const BRONZE_FRAME: PanelDeco = {
  id: "bronze-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    grain(ctx, 2, 2, w - 2, h - 2, key);
    band(ctx, 2, w - 2, 2);
    band(ctx, 2, w - 2, h - 4);
    if (card) {
      run(ctx, 2, 4, 1, h - 8, "z", 0.5);
      run(ctx, w - 3, 4, 1, h - 8, "x", 0.6);
      corners(ctx, PLATE, w, h, 1);
    }
  },
};

const BRONZE_BUTTON: PanelDeco = {
  id: "bronze-button",
  paint(ctx, w, h, key) {
    // Polished: a bright streak along the top.
    const hi = lighter(key, 2);
    run(ctx, 3, 2, Math.floor((w - 6) * 0.7), 1, hi, 0.5);
    dot(ctx, 3, 2, "B", 0.9);
    // Small bronze studs at the ends, clear of the label.
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [2, w - 4]) {
        run(ctx, x, y, 2, 2, "y");
        dot(ctx, x, y, "A");
        dot(ctx, x + 1, y + 1, "w");
      }
    }
  },
};

const bronzeDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 5) continue;
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    dot(ctx, x, 1, "z", 0.8 * fade);
    dot(ctx, x, 2, "x", 0.8 * fade);
    dot(ctx, x, 3, "0", 0.25 * fade);
  }
  piece(ctx, RING, mid - 2, 0);
});

/** The divider's bronze band, standing up, riveted, fading out at both ends. */
const bronzeRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    dot(ctx, 1, y, "z", 0.8 * fade);
    dot(ctx, 2, y, "x", 0.8 * fade);
    dot(ctx, 3, y, "0", 0.25 * fade);
  }
  for (let y = 8; y + 8 < h; y += 20) piece(ctx, RIVET, 0, y);
});

export const BRONZE_SKIN: Skin = { frame: BRONZE_FRAME, button: BRONZE_BUTTON, divider: bronzeDivider, rule: bronzeRule };

// --- Iron Age: hammered iron plates bound with straps, square nail heads, a twisted bar. ---

/** A square nail head, hammered flat, lit at the top left. */
const NAIL = parseRows("ui:nail", [
  "433",
  "321",
  "310",
]);

/** An iron corner bracket, nailed. */
const BRACKET = parseRows("ui:bracket", [
  "4444443",
  "4322221",
  "421....",
  "421....",
  "421....",
  "421....",
  "31.....",
]);

/** Hammer marks: small shallow dents all over, each in shade at its top left and catching the light at its bottom right. */
function hammered(ctx: Paint2D, x0: number, y0: number, x1: number, y1: number, key: string): void {
  const dark = darker(key);
  const light = lighter(key);
  const inside = (x: number, y: number) => x >= x0 && y >= y0 && x < x1 && y < y1;
  const put = (x: number, y: number, k: string, alpha: number) => {
    if (inside(x, y)) dot(ctx, x, y, k, alpha);
  };
  // One dent to a cell, somewhere in it, some cells left smooth.
  const CELL = 7;
  for (let cy = 0; cy * CELL < y1; cy++) {
    for (let cx = 0; cx * CELL < x1; cx++) {
      const h = hash2(cx * 3 + 67, cy);
      if (h < 0.3) continue;
      const x = cx * CELL + Math.floor(hash2(cx, cy * 5 + 1) * 3);
      const y = cy * CELL + Math.floor(hash2(cx * 7, cy + 2) * 3);
      const deep = h > 0.75 ? 0.2 : 0.11;
      for (const [dx, dy] of [[1, 0], [2, 0], [0, 1], [0, 2]] as const) put(x + dx, y + dy, dark, deep);
      for (const [dx, dy] of [[3, 1], [3, 2], [1, 3], [2, 3]] as const) put(x + dx, y + dy, light, deep * 0.7);
    }
  }
}

/** An iron strap along a bar's edge, one pixel lit over one dark, nailed. */
function strap(ctx: Paint2D, x0: number, x1: number, y: number): void {
  run(ctx, x0, y, x1 - x0, 1, "4", 0.55);
  run(ctx, x0, y + 1, x1 - x0, 1, "1", 0.6);
  for (let x = x0 + 5; x + 5 < x1; x += 20) piece(ctx, NAIL, x, y - 1);
}

const IRON_FRAME: PanelDeco = {
  id: "iron-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    hammered(ctx, 2, 2, w - 2, h - 2, key);
    strap(ctx, 2, w - 2, 2);
    strap(ctx, 2, w - 2, h - 4);
    if (card) corners(ctx, BRACKET, w, h, 1);
  },
};

const IRON_BUTTON: PanelDeco = {
  id: "iron-button",
  paint(ctx, w, h) {
    // Cold steel: a blue-white edge along the top.
    run(ctx, 3, 2, Math.floor((w - 6) * 0.6), 1, "W", 0.45);
    dot(ctx, 3, 2, "*", 0.8);
    // Nail heads at the ends, clear of the label.
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [2, w - 5]) piece(ctx, NAIL, x, y);
    }
  },
};

/** A bar of iron twisted along its length: light and dark turns in turn. */
function twist(along: number, fade: number, put: (t: number, across: number, key: string, alpha: number) => void): void {
  const turn = along % 4;
  put(along, 1, turn < 2 ? "4" : "2", 0.85 * fade);
  put(along, 2, turn < 2 ? "2" : "4", 0.85 * fade);
  put(along, 3, "0", 0.25 * fade);
}

const ironDivider = dividers((ctx, w) => {
  for (let x = 0; x < w; x++) {
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    twist(x, fade, (t, across, key, alpha) => dot(ctx, t, across, key, alpha));
  }
  piece(ctx, NAIL, Math.floor(w / 2) - 1, 0);
});

/** The divider's twisted bar, standing up. */
const ironRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    twist(y, fade, (t, across, key, alpha) => dot(ctx, across, t, key, alpha));
  }
  for (let y = 8; y + 8 < h; y += 20) piece(ctx, NAIL, 1, y);
});

export const IRON_SKIN: Skin = { frame: IRON_FRAME, button: IRON_BUTTON, divider: ironDivider, rule: ironRule };

// --- Classical Age: dyed purple cloth edged in gold dentils, gold rosettes at the corners. ---

/** A gold rosette: four petals round a bright centre. */
const GOLD_ROSETTE = parseRows("ui:gold-rosette", [
  ".xzx.",
  "xzAzx",
  "zABAz",
  "xzAzx",
  ".xzx.",
]);

/** Woven cloth: a faint fine weave, threads along and across. */
function weave(ctx: Paint2D, x0: number, y0: number, x1: number, y1: number, key: string): void {
  const dark = darker(key);
  const light = lighter(key);
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if ((x + y) % 4 === 0) dot(ctx, x, y, dark, 0.12);
      else if (noise(x * 0.5, y * 0.5, 3, 23) > 0.78) dot(ctx, x, y, light, 0.1);
    }
  }
}

/** A gold edge: a bright line and, on its inner side, a row of dentils (small blocks two apart). */
function dentils(ctx: Paint2D, x0: number, x1: number, y: number, down: boolean): void {
  run(ctx, x0, y, x1 - x0, 1, "z", 0.75);
  const d = down ? y + 1 : y - 1;
  for (let x = x0 + 1; x + 1 < x1; x += 3) run(ctx, x, d, 2, 1, "x", 0.7);
}

const CLASSICAL_FRAME: PanelDeco = {
  id: "classical-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    weave(ctx, 2, 2, w - 2, h - 2, key);
    dentils(ctx, 2, w - 2, 2, true);
    dentils(ctx, 2, w - 2, h - 3, false);
    if (card) corners(ctx, GOLD_ROSETTE, w, h, 1);
  },
};

const CLASSICAL_BUTTON: PanelDeco = {
  id: "classical-button",
  paint(ctx, w, h, key) {
    // Gilded: a bright streak along the top.
    run(ctx, 3, 2, Math.floor((w - 6) * 0.7), 1, lighter(key, 2), 0.5);
    dot(ctx, 3, 2, "B", 0.9);
    // Small gold bosses at the ends, clear of the label.
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [2, w - 4]) {
        run(ctx, x, y, 2, 2, "y");
        dot(ctx, x, y, "B");
      }
    }
  },
};

const classicalDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 4) continue;
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    dot(ctx, x, 1, "z", 0.8 * fade);
    if (x % 3 !== 2) dot(ctx, x, 3, "x", 0.7 * fade);
  }
  piece(ctx, GOLD_ROSETTE, mid - 2, 0);
});

/** The divider's gold line, standing up, dentils along it and a rosette now and then. */
const classicalRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    dot(ctx, 1, y, "z", 0.8 * fade);
    if (y % 3 !== 2) dot(ctx, 3, y, "x", 0.7 * fade);
  }
  for (let y = 8; y + 8 < h; y += 20) piece(ctx, GOLD_ROSETTE, 0, y);
});

export const CLASSICAL_SKIN: Skin = { frame: CLASSICAL_FRAME, button: CLASSICAL_BUTTON, divider: classicalDivider, rule: classicalRule };

// --- Medieval Age: heraldic blue cloth, a stitched hem, gold fleurs at the corners. ---

/** A gold fleur: three petals over a band. */
const FLEUR = parseRows("ui:fleur", [
  "..z..",
  ".zAz.",
  "zAzAz",
  "yzBzy",
  ".yzy.",
  "..x..",
]);

/** A running stitch: short dashes of pale thread along a hem, `y` down from the top. */
function stitch(ctx: Paint2D, x0: number, x1: number, y: number): void {
  for (let x = x0 + 1; x + 1 < x1; x += 4) run(ctx, x, y, 2, 1, "A", 0.6);
}

const MEDIEVAL_FRAME: PanelDeco = {
  id: "medieval-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    weave(ctx, 2, 2, w - 2, h - 2, key);
    run(ctx, 2, 2, w - 4, 1, darker(key), 0.5);
    stitch(ctx, 2, w - 2, 3);
    stitch(ctx, 2, w - 2, h - 4);
    run(ctx, 2, h - 3, w - 4, 1, darker(key), 0.5);
    if (card) corners(ctx, FLEUR, w, h, 2);
  },
};

const MEDIEVAL_BUTTON: PanelDeco = {
  id: "medieval-button",
  paint(ctx, w, h, key) {
    // Dyed red cloth: a soft sheen along the top.
    run(ctx, 3, 2, Math.floor((w - 6) * 0.6), 1, lighter(key), 0.45);
    // Iron studs at the ends, clear of the label.
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [2, w - 4]) {
        run(ctx, x, y, 2, 2, "1");
        dot(ctx, x, y, "4");
      }
    }
  },
};

/** A chain of iron links: open ovals in turn with links seen edge on. */
function links(along: number, fade: number, put: (t: number, across: number, key: string, alpha: number) => void): void {
  const at = along % 6;
  if (at < 4) {
    put(along, at === 0 || at === 3 ? 2 : 1, "4", 0.85 * fade);
    if (at === 1 || at === 2) put(along, 3, "2", 0.85 * fade);
  } else put(along, 2, "3", 0.85 * fade);
}

const medievalDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 4) continue;
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    links(x, fade, (t, across, k, alpha) => dot(ctx, t, across, k, alpha));
  }
  piece(ctx, FLEUR, mid - 2, -1);
});

/** The divider's chain, hanging. */
const medievalRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    links(y, fade, (t, across, k, alpha) => dot(ctx, across, t, k, alpha));
  }
});

export const MEDIEVAL_SKIN: Skin = { frame: MEDIEVAL_FRAME, button: MEDIEVAL_BUTTON, divider: medievalDivider, rule: medievalRule };

// --- Steam Age: dark enamelled iron bound with a brass line, cog wheels at the corners. ---

/** A brass cog wheel. */
const COG = parseRows("ui:cog", [
  "..z.z..",
  ".zAAAz.",
  "zAxxxyz",
  ".Ax.xy.",
  "zAxxxyz",
  ".zyyyx.",
  "..x.x..",
]);

const STEAM_FRAME: PanelDeco = {
  id: "steam-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    // A brass line let into the enamel, and rivets along it on cards.
    run(ctx, 3, 3, w - 6, 1, "y", 0.8);
    run(ctx, 3, h - 4, w - 6, 1, "x", 0.8);
    run(ctx, 2, 2, w - 4, 1, darker(key), 0.5);
    run(ctx, 2, h - 3, w - 4, 1, darker(key), 0.5);
    if (card) {
      for (let x = 12; x < w - 12; x += 12) {
        dot(ctx, x, 3, "A");
        dot(ctx, x, h - 4, "z");
      }
      corners(ctx, COG, w, h, 1);
    }
  },
};

const STEAM_BUTTON: PanelDeco = {
  id: "steam-button",
  paint(ctx, w, h, key) {
    // Polished brass: a sheen along the top, slotted screws at the ends, clear of the label.
    run(ctx, 3, 2, Math.floor((w - 6) * 0.6), 1, lighter(key), 0.6);
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [2, w - 4]) {
        run(ctx, x, y, 2, 2, "w");
        dot(ctx, x, y, "B");
      }
    }
  },
};

/** A steam pipe of brass: a lit top, a shaded foot, a flange now and then. */
function pipe(along: number, fade: number, put: (t: number, across: number, key: string, alpha: number) => void): void {
  const flange = along % 14 < 2;
  if (flange) put(along, 0, "z", 0.85 * fade);
  put(along, 1, flange ? "A" : "z", 0.85 * fade);
  put(along, 2, flange ? "z" : "y", 0.85 * fade);
  put(along, 3, flange ? "y" : "x", 0.85 * fade);
  if (flange) put(along, 4, "x", 0.85 * fade);
}

const steamDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 5) continue;
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    pipe(x, fade, (t, across, k, alpha) => dot(ctx, t, across, k, alpha));
  }
  piece(ctx, COG, mid - 3, -1);
});

/** The divider's pipe, standing. */
const steamRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    pipe(y, fade, (t, across, k, alpha) => dot(ctx, across, t, k, alpha));
  }
});

export const STEAM_SKIN: Skin = { frame: STEAM_FRAME, button: STEAM_BUTTON, divider: steamDivider, rule: steamRule };

// --- Electric Age: dark slate strung with copper wire, lit bulbs at the corners. ---

/** A light bulb, lit, in its brass socket. */
const BULB = parseRows("ui:bulb", [
  ".zAz.",
  "zB*Bz",
  "A***A",
  "zB*Bz",
  ".zAz.",
  "..y..",
  ".wxw.",
]);

/** A porcelain insulator holding a wire. */
function insulator(ctx: Paint2D, x: number, y: number): void {
  dot(ctx, x, y - 1, "6");
  dot(ctx, x, y, "5");
  dot(ctx, x, y + 1, "4");
}

const ELECTRIC_FRAME: PanelDeco = {
  id: "electric-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    // Copper wire along the edges, on insulators.
    run(ctx, 3, 3, w - 6, 1, "k", 0.9);
    run(ctx, 3, h - 4, w - 6, 1, "j", 0.9);
    run(ctx, 3, 4, w - 6, 1, darker(key), 0.6);
    for (let x = 14; x < w - 14; x += 18) insulator(ctx, x, 3);
    if (card) {
      run(ctx, 3, 3, 1, h - 6, "k", 0.9);
      run(ctx, w - 4, 3, 1, h - 6, "j", 0.9);
      corners(ctx, BULB, w, h, 1);
    }
  },
};

const ELECTRIC_BUTTON: PanelDeco = {
  id: "electric-button",
  paint(ctx, w, h, key) {
    // A lamp's glow along the top, brass contacts at the ends, clear of the label.
    run(ctx, 3, 2, w - 6, 1, lighter(key), 0.7);
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [2, w - 4]) {
        run(ctx, x, y, 2, 3, "y");
        dot(ctx, x, y, "*");
      }
    }
  },
};

/** A twisted pair of wires, copper and black, along a line. */
function pair(along: number, fade: number, put: (t: number, across: number, key: string, alpha: number) => void): void {
  const up = along % 8 < 4;
  put(along, up ? 1 : 3, "k", 0.9 * fade);
  put(along, up ? 3 : 1, "3", 0.9 * fade);
  if (along % 4 === 0) put(along, 2, "j", 0.9 * fade);
}

const electricDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 4) continue;
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    pair(x, fade, (t, across, k, alpha) => dot(ctx, t, across, k, alpha));
  }
  piece(ctx, BULB, mid - 2, -1);
});

/** The divider's wires, standing. */
const electricRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    pair(y, fade, (t, across, k, alpha) => dot(ctx, across, t, k, alpha));
  }
});

export const ELECTRIC_SKIN: Skin = { frame: ELECTRIC_FRAME, button: ELECTRIC_BUTTON, divider: electricDivider, rule: electricRule };

// --- Industrial Age: concrete edged in warning stripes, bolted at the corners. ---

/** A big hexagon bolt. */
const BOLT = parseRows("ui:hexbolt", [
  "..ααα..",
  ".αηζεα.",
  "αηζζεδα",
  "αζζγεδα",
  "αζεεδγα",
  ".αδδγα.",
  "..ααα..",
]);

/** Pixel i of a yellow and black warning stripe, its rows leaning by `row`. */
const warning = (i: number, row: number): string => ((i + row) % 8 < 4 ? "z" : "0");

const INDUSTRIAL_FRAME: PanelDeco = {
  id: "industrial-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    for (let x = 3; x < w - 3; x++) for (let r = 0; r < 2; r++) dot(ctx, x, 2 + r, warning(x, r), 0.9);
    run(ctx, 3, 4, w - 6, 1, darker(key), 0.6);
    run(ctx, 3, h - 3, w - 6, 1, darker(key), 0.6);
    if (card) {
      run(ctx, 3, 4, 1, h - 7, lighter(key), 0.5);
      run(ctx, w - 4, 4, 1, h - 7, darker(key), 0.6);
      corners(ctx, BOLT, w, h, 1);
    }
  },
};

const INDUSTRIAL_BUTTON: PanelDeco = {
  id: "industrial-button",
  paint(ctx, w, h, key) {
    // Moulded plastic: a soft light along the top, a screw at each end, clear of the label.
    run(ctx, 3, 2, w - 6, 1, lighter(key), 0.8);
    if (w >= 32) {
      const y = Math.floor(h / 2) - 1;
      for (const x of [2, w - 4]) {
        run(ctx, x, y, 2, 2, darker(key));
        dot(ctx, x, y, lighter(key));
      }
    }
  },
};

const industrialDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 5) continue;
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    for (let r = 0; r < 2; r++) dot(ctx, x, 1 + r, warning(x, r), 0.9 * fade);
  }
  piece(ctx, BOLT, mid - 3, -1);
});

/** The divider's stripes, standing. */
const industrialRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    for (let r = 0; r < 2; r++) dot(ctx, 1 + r, y, warning(y, r), 0.9 * fade);
  }
});

export const INDUSTRIAL_SKIN: Skin = { frame: INDUSTRIAL_FRAME, button: INDUSTRIAL_BUTTON, divider: industrialDivider, rule: industrialRule };

// --- Digital Age: a dark board, green traces along its edge, soldered at the corners. ---

/** A soldered hole in the board. */
const VIA = parseRows("ui:via", [
  ".GGG.",
  "GHGFG",
  "GG0FG",
  "GFFEG",
  ".GGG.",
]);

/** A black chip with gold legs. */
const CHIP = parseRows("ui:chip", [
  ".A.A.A.",
  "0000000",
  "0544420",
  "0000000",
  ".y.y.y.",
]);

const DIGITAL_FRAME: PanelDeco = {
  id: "digital-frame",
  paint(ctx, w, h, key) {
    const card = w >= CARD && h >= CARD;
    run(ctx, 3, 2, w - 6, 1, "F", 0.9);
    run(ctx, 3, h - 3, w - 6, 1, "E", 0.9);
    if (card) {
      run(ctx, 2, 3, 1, h - 6, "F", 0.9);
      run(ctx, w - 3, 3, 1, h - 6, "E", 0.9);
      run(ctx, 4, 4, w - 8, 1, lighter(key), 0.4);
      corners(ctx, VIA, w, h, 1);
    }
  },
};

const DIGITAL_BUTTON: PanelDeco = {
  id: "digital-button",
  paint(ctx, w, h, key) {
    // A lit key: light along its top, a corner mark at each end, clear of the label.
    run(ctx, 3, 2, w - 6, 1, lighter(key), 0.8);
    if (w < 32) return;
    for (const [x, d] of [[2, 1], [w - 3, -1]] as const) {
      run(ctx, x, 3, 1, 3, darker(key));
      run(ctx, x, h - 6, 1, 3, darker(key));
      dot(ctx, x + d, h - 4, darker(key));
    }
  },
};

const digitalDivider = dividers((ctx, w) => {
  const mid = Math.floor(w / 2);
  for (let x = 0; x < w; x++) {
    if (Math.abs(x - mid) < 5) continue;
    const fade = Math.min(1, (Math.min(x, w - 1 - x) + 1) / 6);
    // Two traces, stepping past each other every few pixels.
    dot(ctx, x, x % 16 < 8 ? 1 : 2, "F", 0.9 * fade);
  }
  piece(ctx, CHIP, mid - 3, -1);
});

/** The divider's trace, standing. */
const digitalRule = rules((ctx, h) => {
  for (let y = 0; y < h; y++) {
    const fade = Math.min(1, (Math.min(y, h - 1 - y) + 1) / 6);
    dot(ctx, y % 16 < 8 ? 1 : 2, y, "F", 0.9 * fade);
  }
});

export const DIGITAL_SKIN: Skin = { frame: DIGITAL_FRAME, button: DIGITAL_BUTTON, divider: digitalDivider, rule: digitalRule };

export const CLAY_SKIN: Skin = { frame: CLAY_FRAME, button: CLAY_BUTTON, divider: clayDivider, rule: clayRule };

export const PLAIN_SKIN: Skin = { frame: NONE, button: NONE, divider: plainDivider, rule: plainRule };
