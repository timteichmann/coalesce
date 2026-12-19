// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Small interface pieces shared by the bars, the build drawer and the info
// panel, all in the era's look: recessed slots for items, icon and label
// buttons, price tags with the era's coin, progress bars and wrapped text.
// Buttons report where they are, so the caller can hit-test them.

import type { Font } from "../engine/font.ts";
import { REGULAR, SMALL } from "../engine/font.ts";
import type { Gfx, TextOpts } from "../engine/gfx.ts";
import { darker } from "../engine/palette.ts";
import type { Sprite } from "../engine/sprites.ts";
import { CLOSE, INFO } from "../art/icons.ts";
import { buttonPanel, labelText, type EraStyle } from "./style.ts";

export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  run: () => void;
}

/** Whether a point lies in a box. */
export function inside(b: { x: number; y: number; w: number; h: number }, p: { x: number; y: number }): boolean {
  return p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h;
}

/** The last of `hits` under a point (drawn last, so on top), or null. */
export function hitAt<T extends { x: number; y: number; w: number; h: number }>(hits: readonly T[], p: { x: number; y: number }): T | null {
  for (let i = hits.length - 1; i >= 0; i--) {
    if (inside(hits[i]!, p)) return hits[i]!;
  }
  return null;
}

/**
 * A press on one of a set of buttons, the same for every button in the
 * game: it fires when the finger lifts still on the button it went down
 * on, so sliding off cancels it.
 */
export class ButtonPress<T extends { x: number; y: number; w: number; h: number }> {
  private down: T | null = null;

  /** A finger goes down: whether it is on one of `hits`. */
  press(hits: readonly T[], p: { x: number; y: number }): boolean {
    this.down = hitAt(hits, p);
    return this.down !== null;
  }

  /** Whether a press on a button is in progress. */
  get pressing(): boolean {
    return this.down !== null;
  }

  /** The finger lifts: the button it went down on, if it is still on it; else null. */
  release(p: { x: number; y: number }): T | null {
    const d = this.down;
    this.down = null;
    return d && inside(d, p) ? d : null;
  }

  cancel(): void {
    this.down = null;
  }
}

/** Height of a label button. */
export const BUTTON_H = 16;

/** A recessed slot, darker than the panel, for an item or machine to sit in. */
export function slot(g: Gfx, style: EraStyle, x: number, y: number, w: number, h: number): void {
  g.panel(x, y, w, h, darker(style.panel), "inset");
}

/** A sprite centred in a box, as big as fits at a whole-number scale (at most `max`), or shrunk if it is bigger than the box. */
export function fitSprite(g: Gfx, s: Sprite, x: number, y: number, w: number, h: number, max = 2, alpha = 1): void {
  // Too big for the box even at 1: shrunk to fit.
  const fit = Math.min(w / s.width, h / s.height);
  const k = fit < 1 ? fit : Math.min(max, Math.floor(fit));
  g.sprite(s, x + Math.floor((w - s.width * k) / 2), y + Math.floor((h - s.height * k) / 2), { scale: k, alpha });
}

/** A square button with an icon in the middle. */
export function iconButton(g: Gfx, style: EraStyle, x: number, y: number, size: number, icon: Sprite, hits: Hit[], run: () => void, enabled = true): void {
  buttonPanel(g, style, x, y, size, size);
  // A button that can't do anything now shows its icon faint and only keeps the press off the map.
  g.sprite(icon, x + Math.floor((size - icon.width) / 2), y + Math.floor((size - icon.height) / 2), { alpha: enabled ? 1 : 0.35 });
  hits.push({ x, y, w: size, h: size, run: enabled ? run : () => {} });
}

/** Height of a tab. */
export const TAB_H = 13;

/**
 * A row of tabs at (x, y), the chosen one raised and the others sunk in,
 * wrapping onto another row when the next one wouldn't fit in `width`.
 * Returns the height used.
 */
export function tabs(g: Gfx, style: EraStyle, labels: readonly string[], chosen: number, x: number, y: number, width: number, hits: Hit[], pick: (i: number) => void): number {
  const text = { key: style.text, shadow: style.shadow, align: "center" as const };
  let tx = x;
  let ty = y;
  labels.forEach((label, i) => {
    const tw = g.measureText(label) + 12;
    if (tx > x && tx + tw > x + width) {
      tx = x;
      ty += TAB_H + 3;
    }
    if (i === chosen) buttonPanel(g, style, tx, ty, tw, TAB_H);
    else g.panel(tx, ty, tw, TAB_H, style.panel, "inset");
    g.text(label, tx + tw / 2, ty + 3, i === chosen ? { ...text, ...labelText(style) } : { ...text, alpha: 0.7 });
    hits.push({ x: tx, y: ty, w: tw, h: TAB_H, run: () => pick(i) });
    tx += tw + 3;
  });
  return ty + TAB_H - y;
}

/** Height of a tick box with its label. */
export const TICK_H = 13;

/** Size of a tick box's box. */
const TICK = 9;

/** Width of a tick box with its label. */
export function tickBoxWidth(g: Gfx, label: string): number {
  return TICK + 4 + g.measureText(label);
}

/** A tick box with its label after it at (x, y), TICK_H high; the whole of it toggles. */
export function tickBox(g: Gfx, style: EraStyle, label: string, ticked: boolean, x: number, y: number, hits: Hit[], toggle: () => void): void {
  const by = y + Math.floor((TICK_H - TICK) / 2);
  g.panel(x, by, TICK, TICK, darker(style.panel), "inset");
  if (ticked) {
    // A tick, two pixels thick: down to the bottom, then up to the right.
    for (const [dx, dy] of [[2, 4], [3, 5], [4, 6], [5, 5], [6, 4], [7, 3], [8, 2]] as const) g.rect(x + dx - 1, by + dy - 1, 1, 2, style.text);
  }
  g.text(label, x + TICK + 4, y + 3, { key: style.text, shadow: style.shadow });
  hits.push({ x: x - 2, y: y - 2, w: tickBoxWidth(g, label) + 4, h: TICK_H + 4, run: toggle });
}

/** Side of the small "i" button that opens an info card. */
export const INFO_SIZE = 11;

/** The info badge (a round blue "i") at (x, y) that opens an info card; it reacts a little beyond its edges, so it is easy to hit. */
export function infoButton(g: Gfx, _style: EraStyle, x: number, y: number, hits: Hit[], run: () => void): void {
  g.sprite(INFO, x, y);
  const pad = 3;
  hits.push({ x: x - pad, y: y - pad, w: INFO_SIZE + 2 * pad, h: INFO_SIZE + 2 * pad, run });
}

/** Size of the close button of menus and drawers. */
export const CLOSE_SIZE = 20;

/** The close button of a menu or drawer, its top-right corner at (right, y); it reacts a little beyond its edges, so it is easy to hit. */
export function closeButton(g: Gfx, style: EraStyle, right: number, y: number, hits: Hit[], run: () => void): void {
  const x = right - CLOSE_SIZE;
  buttonPanel(g, style, x, y, CLOSE_SIZE, CLOSE_SIZE);
  g.sprite(CLOSE, x + Math.floor((CLOSE_SIZE - CLOSE.width) / 2), y + Math.floor((CLOSE_SIZE - CLOSE.height) / 2));
  const pad = 4;
  hits.push({ x: x - pad, y: y - pad, w: CLOSE_SIZE + 2 * pad, h: CLOSE_SIZE + 2 * pad, run });
}

export interface LabelOpts {
  /** An icon before the label (a coin before a price, an arrow before an upgrade). */
  icon?: Sprite;
  /** Shown dimmed, e.g. when the player can't afford it; it still reacts, to say why. */
  dim?: boolean;
}

/** Width of a label button. */
export function labelWidth(g: Gfx, label: string, opts: LabelOpts = {}): number {
  return g.measureText(label) + 12 + (opts.icon ? opts.icon.width + 3 : 0);
}

/** A button with a label (and an optional icon), right-aligned at `right`. Returns its left edge. */
export function labelButton(g: Gfx, style: EraStyle, label: string, right: number, y: number, hits: Hit[], run: () => void, opts: LabelOpts = {}): number {
  const w = labelWidth(g, label, opts);
  const x = right - w;
  buttonPanel(g, style, x, y, w, BUTTON_H);
  let tx = x + 6;
  if (opts.icon) {
    g.sprite(opts.icon, tx, y + Math.floor((BUTTON_H - opts.icon.height) / 2), { alpha: opts.dim ? 0.6 : 1 });
    tx += opts.icon.width + 3;
  }
  g.text(label, tx, y + 4, opts.dim ? { key: style.label, alpha: 0.5 } : labelText(style));
  hits.push({ x, y, w, h: BUTTON_H, run });
  return x;
}

/** A price: the era's coin and the amount, red when the player can't pay it. Returns its width. */
export function price(g: Gfx, style: EraStyle, coin: Sprite, amount: number, x: number, y: number, afford: boolean, font: Font = SMALL, align: "left" | "center" = "left"): number {
  const label = String(amount);
  const w = coin.width + 2 + g.measureText(label, font);
  const left = align === "center" ? x - Math.floor(w / 2) : x;
  g.sprite(coin, left, y);
  const ty = y + Math.floor((coin.height - (font === SMALL ? 5 : 7)) / 2);
  g.text(label, left + coin.width + 2, ty, { key: afford ? style.text : "s", shadow: style.shadow, font });
  return w;
}

/** One item of a cost: its picture, how many, and whether the player has them. */
export interface CostItem {
  readonly sprite: Sprite;
  readonly count: number;
  readonly ok: boolean;
}

/** Width of an item cost drawn by itemCost(). */
export function itemCostWidth(g: Gfx, items: readonly CostItem[]): number {
  let w = 0;
  for (const it of items) w += it.sprite.width + (it.count > 1 ? 1 + g.measureText(`x${it.count}`, SMALL) : 0) + 2;
  return Math.max(0, w - 2);
}

/** Items something costs, in a row: each picture (dimmed if the player lacks it) with "xN" when more than one. Returns its width. */
export function itemCost(g: Gfx, style: EraStyle, items: readonly CostItem[], x: number, y: number, align: "left" | "center" | "right" = "left"): number {
  const w = itemCostWidth(g, items);
  let cx = align === "center" ? x - Math.floor(w / 2) : align === "right" ? x - w : x;
  for (const it of items) {
    g.sprite(it.sprite, cx, y, { alpha: it.ok ? 1 : 0.6 });
    cx += it.sprite.width;
    if (it.count > 1) {
      const label = `x${it.count}`;
      g.text(label, cx + 1, y + it.sprite.height - 6, { key: it.ok ? style.text : "s", shadow: style.shadow, font: SMALL });
      cx += 1 + g.measureText(label, SMALL);
    }
    cx += 2;
  }
  return w;
}

/**
 * What a gauge shows: still filling; full and fine (a spawner's stock, an
 * energy store); or stuck full (a finished run with nowhere to go, a full
 * jar that keeps machines waiting).
 */
export type GaugeState = "filling" | "full" | "stuck";

/** One colour per gauge state, the same on the map and in panels. */
export const GAUGE: Readonly<Record<GaugeState, string>> = { filling: "z", full: "A", stuck: "s" };

/** The colour of a gauge `fill` (0 to 1) full: filling below 1, else what full means for it. */
export function gauge(fill: number, whenFull: "full" | "stuck"): string {
  return GAUGE[fill >= 1 ? whenFull : "filling"];
}

/** A thin progress bar with an ink frame; `key` colours the filled part (see gauge()). */
export function meter(g: Gfx, x: number, y: number, w: number, h: number, fill: number, key: string): void {
  g.rect(x, y, w, h, "0");
  g.rect(x + 1, y + 1, w - 2, h - 2, "1");
  const f = Math.max(0, Math.min(1, fill));
  if (f > 0) {
    g.rect(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), h - 2, key);
    // A lighter line along the top of the fill.
    if (h > 3) g.rect(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), 1, "*", 0.35);
  }
}

/** Whole pixels filled of a `width`-pixel bar after `done` of `total`: the bar is full only when done. */
export function barPixels(done: number, total: number, width: number): number {
  return Math.floor((width * Math.max(0, Math.min(done, total))) / total);
}

/** The smallest count above `done` at which barPixels() grows (past `total` once full). */
export function nextBarStep(done: number, total: number, width: number): number {
  return Math.floor(((barPixels(done, total, width) + 1) * total + width - 1) / width);
}

/** Breaks text into lines no wider than `width`, at spaces; at most `max` lines, the last cut short with "..." if needed. */
export function wrap(g: Gfx, text: string, width: number, font: Font = REGULAR, max = 2): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next, font) <= width || !line) line = next;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= max) return lines;
  const kept = lines.slice(0, max);
  kept[max - 1] = clip(g, `${kept[max - 1]!} ${lines.slice(max).join(" ")}`, width, font);
  return kept;
}

/**
 * Text wrapped into at most `max` lines no wider than `width`, drawn from
 * `y` down, LINE apart, each line held to the box (see TextOpts.width).
 * With `opts.align` "center", `x` is the middle of the box. Returns the
 * number of lines.
 */
export function textLines(g: Gfx, text: string, x: number, y: number, width: number, opts: TextOpts, max = 2): number {
  const lines = wrap(g, text, width, opts.font ?? REGULAR, max);
  lines.forEach((line, i) => g.text(line, x, y + i * LINE, { ...opts, width }));
  return lines.length;
}

/** Text cut short with "..." to fit `width`. (The small font has digits only, so long words can't shrink instead.) */
export function clip(g: Gfx, text: string, width: number, font: Font = REGULAR): string {
  if (g.measureText(text, font) <= width) return text;
  let s = text;
  while (s.length > 1 && g.measureText(`${s.trimEnd()}...`, font) > width) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}

/** Line height of wrapped regular text. */
export const LINE = 10;

/**
 * A narrow panel filled from both ends: centred text and rows stack down
 * from the top, buttons stack up from the bottom, and text stops short of
 * the buttons rather than running under them.
 */
export class Stack {
  readonly g: Gfx;
  readonly style: EraStyle;
  readonly hits: Hit[];
  /** Left edge and width of the room inside the panel's border. */
  readonly x: number;
  readonly w: number;
  /** Top of the next row. */
  y: number;
  /** Bottom of the room left above what is stacked at the bottom. */
  bottom: number;

  constructor(g: Gfx, style: EraStyle, hits: Hit[], x: number, w: number, y: number, bottom: number) {
    this.g = g;
    this.style = style;
    this.hits = hits;
    this.x = x;
    this.w = w;
    this.y = y;
    this.bottom = bottom;
  }

  get cx(): number {
    return this.x + Math.floor(this.w / 2);
  }

  /** Centred text in the era's text colour (or its accent), wrapped to at most `max` lines that fit above the buttons. */
  text(str: string, accent = false, max = 1): void {
    const room = Math.max(1, Math.min(max, Math.floor((this.bottom - this.y + 3) / LINE)));
    const opts = { key: accent ? this.style.note : this.style.text, shadow: this.style.shadow, align: "center" as const };
    for (const line of wrap(this.g, str, this.w, REGULAR, room)) {
      this.g.text(line, this.cx, this.y, { ...opts, width: this.w });
      this.y += LINE;
    }
  }

  /** Space before the next row. */
  gap(n: number): void {
    this.y += n;
  }

  /** Pieces of the same height side by side, centred, wrapping onto more lines when they don't fit across. */
  row(parts: readonly { w: number; draw(x: number, y: number): void }[], h: number, gap = 3): void {
    let i = 0;
    while (i < parts.length) {
      let width = parts[i]!.w;
      let j = i + 1;
      while (j < parts.length && width + gap + parts[j]!.w <= this.w) width += gap + parts[j++]!.w;
      let x = this.cx - Math.floor(width / 2);
      for (; i < j; i++) {
        parts[i]!.draw(x, this.y);
        x += parts[i]!.w + gap;
      }
      this.y += h + 2;
    }
  }

  /** Something `h` high on top of what is at the bottom, drawn by `draw` at its top. */
  above(h: number, draw: (y: number) => void): void {
    draw(this.bottom - h);
    this.bottom -= h + 3;
  }

  /** A centred label button on top of what is at the bottom. */
  button(label: string, run: () => void, opts: LabelOpts = {}): void {
    this.above(BUTTON_H, (y) => labelButton(this.g, this.style, label, this.cx + Math.ceil(labelWidth(this.g, label, opts) / 2), y, this.hits, run, opts));
  }
}

/**
 * The guide's mark on something to press (see game/guide.ts): gold
 * corner marks around a box and, while `k` is 0 to 1, a frame growing out
 * of it and fading, like the glow of a spawner not tapped yet.
 */
export function pointFrame(g: Gfx, x: number, y: number, w: number, h: number, k: number): void {
  const arm = 4;
  const x0 = x - 2;
  const y0 = y - 2;
  const x1 = x + w + 1;
  const y1 = y + h + 1;
  for (const [cx, cy, sx, sy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]] as const) {
    g.rect(sx > 0 ? cx : cx - arm + 1, cy, arm, 1, "A", 0.95);
    g.rect(cx, sy > 0 ? cy : cy - arm + 1, 1, arm, "A", 0.95);
  }
  if (k < 0) return;
  const grow = Math.round(2 + k * 4);
  const a = 0.8 * (1 - k);
  g.rect(x - grow, y - grow, w + grow * 2, 1, "A", a);
  g.rect(x - grow, y + h + grow - 1, w + grow * 2, 1, "A", a);
  g.rect(x - grow, y - grow, 1, h + grow * 2, "A", a);
  g.rect(x + w + grow - 1, y - grow, 1, h + grow * 2, "A", a);
}
