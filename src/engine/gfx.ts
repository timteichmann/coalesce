// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The interface drawing layer. Coordinates are logical pixels, snapped to
// whole numbers, scaled to the screen by the display's whole-number scale.
// It draws through Draw2D, the small part of Canvas 2D we use, so a frame
// recorder or a software canvas in tests can stand in for the real one.

import { bake, type Baked, type Paint2D } from "./bake.ts";
import { REGULAR, type Font } from "./font.ts";
import { INK, colour, darker, lighter } from "./palette.ts";
import type { Sprite, Variant } from "./sprites.ts";

/** The subset of CanvasRenderingContext2D the game draws with. */
export interface Draw2D {
  fillStyle: string | CanvasGradient | CanvasPattern;
  globalAlpha: number;
  imageSmoothingEnabled: boolean;
  fillRect(x: number, y: number, w: number, h: number): void;
  drawImage(image: Baked, dx: number, dy: number, dw: number, dh: number): void;
  drawImage(image: Baked, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void;
  save(): void;
  restore(): void;
  beginPath(): void;
  rect(x: number, y: number, w: number, h: number): void;
  clip(): void;
}

export type Align = "left" | "center" | "right";

export interface SpriteOpts {
  variant?: Variant;
  /** Treat (x, y) as the sprite's centre instead of its top-left. */
  center?: boolean;
  /** Size multiplier: rounded to a whole number from 1 up; below 1 it shrinks the sprite as is. */
  scale?: number;
  flipX?: boolean;
  alpha?: number;
}

export interface TextOpts {
  key?: string;
  /** Palette key of a one-pixel drop shadow; none if omitted. */
  shadow?: string;
  align?: Align;
  font?: Font;
  alpha?: number;
  /**
   * Width of the box the text must fit in. Wider text is cut short with
   * "..." so it never runs out of its box, and is noted in textOverflows
   * so a test can find it (see tools/textfit.test.ts): give such text more
   * room or wrap it instead.
   */
  width?: number;
}

/** Text that didn't fit its box (see TextOpts.width), noted for tests; cleared by whoever reads it. */
export const textOverflows: { text: string; width: number; needed: number }[] = [];

export type PanelStyle = "plain" | "raised" | "inset";

/**
 * Extra detail painted into a panel when it is baked (texture, stitching,
 * corner pieces...), so a decorated panel costs one image draw like a plain
 * one. `id` must differ between decorations; it is part of the cache key.
 */
export interface PanelDeco {
  readonly id: string;
  paint(ctx: Paint2D, w: number, h: number, key: string): void;
}

const PANEL_CAP = 128;

export class Gfx {
  readonly ctx: Draw2D;
  /** Device pixels per logical pixel. */
  scale = 1;
  /** Logical size of the screen. */
  width = 0;
  height = 0;
  private readonly panels = new Map<string, Baked>();
  /** Offset (whole logical pixels) and opacity of the layer being drawn; see layer(). */
  private ox = 0;
  private oy = 0;
  private fade = 1;

  constructor(ctx: Draw2D) {
    this.ctx = ctx;
  }

  /** Starts interface drawing for a screen of `width × height` logical pixels. */
  begin(scale: number, width: number, height: number): void {
    this.scale = scale;
    this.width = width;
    this.height = height;
    this.ox = 0;
    this.oy = 0;
    this.fade = 1;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.imageSmoothingEnabled = false;
    this.ctx.globalAlpha = 1;
  }

  /**
   * Draws `fn` moved by (dx, dy), rounded to whole logical pixels so pixel
   * art stays sharp, and faded to `alpha`: a panel sliding and fading in.
   * Layers nest; offsets add up and opacities multiply.
   */
  layer(dx: number, dy: number, alpha: number, fn: () => void): void {
    const { ox, oy, fade } = this;
    this.ox += Math.round(dx);
    this.oy += Math.round(dy);
    this.fade *= Math.max(0, Math.min(1, alpha));
    this.ctx.setTransform(this.scale, 0, 0, this.scale, this.ox * this.scale, this.oy * this.scale);
    try {
      fn();
    } finally {
      this.ox = ox;
      this.oy = oy;
      this.fade = fade;
      this.ctx.setTransform(this.scale, 0, 0, this.scale, ox * this.scale, oy * this.scale);
    }
  }

  /**
   * Fills the whole screen: a dim behind a menu, a fade. The logical size
   * rounds down, so up to one logical pixel at the right and bottom edges
   * lies outside `width × height`; this covers it too, where a rect of
   * `width × height` would leave a bright strip.
   */
  cover(key: string, alpha = 1): void {
    this.rect(-this.ox, -this.oy, this.width + 1, this.height + 1, key, alpha);
  }

  rect(x: number, y: number, w: number, h: number, key: string, alpha = 1): void {
    if (w <= 0 || h <= 0 || alpha <= 0) return;
    this.ctx.globalAlpha = alpha * this.fade;
    this.ctx.fillStyle = colour(key);
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    this.ctx.globalAlpha = 1;
  }

  /** A soft code-cast shadow: an ink ellipse of `w × h` centred on (cx, cy). */
  shadow(cx: number, cy: number, w: number, h: number, alpha = 0.25): void {
    const img = this.ellipse(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    this.ctx.globalAlpha = alpha * this.fade;
    this.ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(cy - img.height / 2), img.width, img.height);
    this.ctx.globalAlpha = 1;
  }

  image(img: Baked, x: number, y: number, alpha = 1): void {
    this.ctx.globalAlpha = alpha * this.fade;
    this.ctx.drawImage(img, Math.round(x), Math.round(y), img.width, img.height);
    this.ctx.globalAlpha = 1;
  }

  sprite(s: Sprite, x: number, y: number, opts: SpriteOpts = {}): void {
    // Whole steps up; below 1 (a big sprite in a small slot) it shrinks smoothly by the device's pixels.
    const scale = opts.scale ?? 1;
    const k = scale < 1 ? scale : Math.round(scale);
    const pt = s.part(opts.variant ?? "normal", 1);
    const w = s.width * k;
    const h = s.height * k;
    const dx = Math.round(opts.center ? x - w / 2 : x);
    const dy = Math.round(opts.center ? y - h / 2 : y);
    this.ctx.globalAlpha = (opts.alpha ?? 1) * this.fade;
    if (opts.flipX) {
      this.ctx.save();
      this.ctx.setTransform(-this.scale, 0, 0, this.scale, (dx + w + this.ox) * this.scale, this.oy * this.scale);
      this.ctx.drawImage(pt.img, pt.sx, pt.sy, pt.sw, pt.sh, 0, dy, w, h);
      this.ctx.restore();
    } else {
      this.ctx.drawImage(pt.img, pt.sx, pt.sy, pt.sw, pt.sh, dx, dy, w, h);
    }
    this.ctx.globalAlpha = 1;
  }

  /** Width of one line of text in logical pixels. */
  measureText(str: string, font: Font = REGULAR): number {
    return font.measure(str);
  }

  /** One line of text; `y` is the top of the line. Returns its width. */
  text(str: string, x: number, y: number, opts: TextOpts = {}): number {
    const font = opts.font ?? REGULAR;
    let w = font.measure(str);
    if (w === 0) return 0;
    if (opts.width !== undefined && w > opts.width) {
      if (textOverflows.length < 100) textOverflows.push({ text: str, width: opts.width, needed: w });
      let s = str;
      while (s.length > 1 && font.measure(`${s.trimEnd()}...`) > opts.width) s = s.slice(0, -1);
      str = `${s.trimEnd()}...`;
      w = font.measure(str);
    }
    const left = opts.align === "center" ? x - Math.floor(w / 2) : opts.align === "right" ? x - w : x;
    this.image(font.image(str, opts.key ?? "6", opts.shadow), left, y, opts.alpha ?? 1);
    return w;
  }

  /**
   * A panel with an ink outline, cut corners and three-tone shading in the
   * ramp of `key`, with an optional decoration on top. Baked per size,
   * colour, style and decoration.
   */
  panel(x: number, y: number, w: number, h: number, key = "2", style: PanelStyle = "raised", alpha = 1, deco?: PanelDeco): void {
    const pw = Math.max(3, Math.round(w));
    const ph = Math.max(3, Math.round(h));
    const id = `${pw}x${ph}:${key}:${style}:${deco?.id ?? ""}`;
    let img = this.panels.get(id);
    if (!img) {
      if (this.panels.size >= PANEL_CAP) this.panels.clear();
      img = bakePanel(pw, ph, key, style, deco);
      this.panels.set(id, img);
    }
    this.image(img, x, y, alpha);
  }

  /** Clips drawing to a logical rectangle until `fn` returns. */
  clip(x: number, y: number, w: number, h: number, fn: () => void): void {
    this.ctx.save();
    this.ctx.beginPath();
    this.ctx.rect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    this.ctx.clip();
    try {
      fn();
    } finally {
      this.ctx.restore();
    }
  }

  private readonly ellipses = new Map<string, Baked>();

  private ellipse(w: number, h: number): Baked {
    const id = `${w}x${h}`;
    let img = this.ellipses.get(id);
    if (!img) {
      if (this.ellipses.size >= PANEL_CAP) this.ellipses.clear();
      img = bake(w, h, (ctx) => {
        ctx.fillStyle = colour(INK);
        const rx = w / 2;
        const ry = h / 2;
        for (let py = 0; py < h; py++) {
          const dy = (py + 0.5 - ry) / ry;
          const half = rx * Math.sqrt(Math.max(0, 1 - dy * dy));
          const x0 = Math.round(rx - half);
          const x1 = Math.round(rx + half);
          if (x1 > x0) ctx.fillRect(x0, py, x1 - x0, 1);
        }
      });
      this.ellipses.set(id, img);
    }
    return img;
  }
}

function bakePanel(w: number, h: number, key: string, style: PanelStyle, deco?: PanelDeco): Baked {
  return bake(w, h, (ctx) => {
    paintPanel(ctx, w, h, key, style);
    if (deco) {
      ctx.save();
      deco.paint(ctx, w, h, key);
      ctx.restore();
    }
    ctx.save();
    lightPanel(ctx, w, h, key, style);
    ctx.restore();
  });
}

/**
 * The panel's light, laid over it and its decoration like the shader lays
 * light over items: light from the top left, so a raised panel has a lit
 * rim with a soft falloff, a glint in its top-left corner, a shaded lip
 * along its foot and, on a tall card, a slow dusk towards the foot; an
 * inset one has its shadow inside under the top edge. It only ever
 * darkens the middle, where text sits, so text keeps its contrast.
 */
function lightPanel(ctx: Paint2D, w: number, h: number, key: string, style: PanelStyle): void {
  if (style === "plain" || w < 5 || h < 5) return;
  const iw = w - 2;
  const band = (y: number, k: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour(k);
    ctx.fillRect(1, y, iw, 1);
  };
  const column = (x: number, k: string, alpha: number) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = colour(k);
    ctx.fillRect(x, 2, 1, h - 4);
  };
  const lit = lighter(key);
  const shade = darker(key);
  if (style === "inset") {
    band(1, darker(key, 2), 0.55);
    if (h > 6) band(2, shade, 0.35);
    column(1, shade, 0.35);
    band(h - 2, lit, 0.35);
    return;
  }
  band(1, lighter(key, 2), 0.35);
  if (h > 8) band(2, lit, 0.2);
  column(1, lit, 0.2);
  // A tall card darkens slowly towards its foot, in a few even bands.
  if (h > 30) {
    const from = Math.floor(h * 0.45);
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const y0 = from + Math.floor(((h - 4 - from) * i) / steps);
      const y1 = from + Math.floor(((h - 4 - from) * (i + 1)) / steps);
      ctx.globalAlpha = 0.05 * (i + 1);
      ctx.fillStyle = colour(shade);
      ctx.fillRect(1, y0, iw, y1 - y0);
    }
  }
  if (h > 8) band(h - 3, shade, 0.3);
  band(h - 2, darker(key, 2), 0.45);
  column(w - 2, shade, 0.3);
  // The glint: a short bright stroke where the rim catches the light.
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = colour(lighter(key, 3));
  ctx.fillRect(2, 1, Math.min(3, w - 4), 1);
  ctx.fillRect(1, 2, 1, Math.min(2, h - 4));
}

function paintPanel(ctx: Paint2D, w: number, h: number, key: string, style: PanelStyle): void {
  const fill = colour(key);
  const light = colour(lighter(key));
  const dark = colour(darker(key));
  // Outline with cut corners.
  ctx.fillStyle = colour(INK);
  ctx.fillRect(1, 0, w - 2, 1);
  ctx.fillRect(1, h - 1, w - 2, 1);
  ctx.fillRect(0, 1, 1, h - 2);
  ctx.fillRect(w - 1, 1, 1, h - 2);
  ctx.fillStyle = fill;
  ctx.fillRect(1, 1, w - 2, h - 2);
  if (style === "plain" || w < 5 || h < 5) return;
  const top = style === "raised" ? light : dark;
  const bottom = style === "raised" ? dark : light;
  ctx.fillStyle = top;
  ctx.fillRect(1, 1, w - 2, 1);
  ctx.fillRect(1, 2, 1, h - 4);
  ctx.fillStyle = bottom;
  ctx.fillRect(1, h - 2, w - 2, 1);
  ctx.fillRect(w - 2, 2, 1, h - 4);
}

