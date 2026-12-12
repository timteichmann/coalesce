// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Small interface pieces shared by the bars, the build drawer and the info
// panel, all in the era's look: recessed slots for items, icon and label
// buttons, price tags with the era's coin, progress bars and wrapped text.
// Buttons report where they are, so the caller can hit-test them.

import type { Font } from "../engine/font.ts";
import { REGULAR, SMALL } from "../engine/font.ts";
import type { Gfx } from "../engine/gfx.ts";
import { darker } from "../engine/palette.ts";
import type { Sprite } from "../engine/sprites.ts";
import { buttonPanel, type EraStyle } from "./style.ts";

export interface Hit {
  x: number;
  y: number;
  w: number;
  h: number;
  run: () => void;
}

/** Height of a label button. */
export const BUTTON_H = 16;

/** A recessed slot, darker than the panel, for an item or machine to sit in. */
export function slot(g: Gfx, style: EraStyle, x: number, y: number, w: number, h: number): void {
  g.panel(x, y, w, h, darker(style.panel), "inset");
}

/** A sprite centred in a box, as big as fits at a whole-number scale (at most `max`). */
export function fitSprite(g: Gfx, s: Sprite, x: number, y: number, w: number, h: number, max = 2, alpha = 1): void {
  const k = Math.max(1, Math.min(max, Math.floor(Math.min(w / s.width, h / s.height))));
  g.sprite(s, x + Math.floor((w - s.width * k) / 2), y + Math.floor((h - s.height * k) / 2), { scale: k, alpha });
}

/** A square button with an icon in the middle. */
export function iconButton(g: Gfx, style: EraStyle, x: number, y: number, size: number, icon: Sprite, hits: Hit[], run: () => void): void {
  buttonPanel(g, style, x, y, size, size);
  g.sprite(icon, x + Math.floor((size - icon.width) / 2), y + Math.floor((size - icon.height) / 2));
  hits.push({ x, y, w: size, h: size, run });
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
  g.text(label, tx, y + 4, { key: opts.dim ? style.shadow : style.text, shadow: opts.dim ? undefined : style.shadow });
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

/** A thin progress bar with an ink frame; `key` colours the filled part. */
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

/** Text cut short with "..." to fit `width`. (The small font has digits only, so long words can't shrink instead.) */
export function clip(g: Gfx, text: string, width: number, font: Font = REGULAR): string {
  if (g.measureText(text, font) <= width) return text;
  let s = text;
  while (s.length > 1 && g.measureText(`${s.trimEnd()}...`, font) > width) s = s.slice(0, -1);
  return `${s.trimEnd()}...`;
}
