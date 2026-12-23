// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The info panel for the selection (an item or a structure) or the land on
// offer. The scene describes what it shows once, as a PanelSpec: a picture,
// a title, body text and rows, and actions. Two layouts draw the same
// description: a bar along the bottom of a tall screen, and a column down
// the left edge of a wide one. In both, the actions keep their order and
// the last one (selling, where there is one) is the lowest. Where there is
// more to know, tapping the title and body opens the info card; a small
// "i" after the title shows it.

import { REGULAR, SMALL } from "../engine/font.ts";
import type { Gfx } from "../engine/gfx.ts";
import type { Sprite } from "../engine/sprites.ts";
import { ARROW, INFO } from "../art/icons.ts";
import { framePanel, type EraStyle } from "./style.ts";
import { BUTTON_H, INFO_SIZE, Stack, clip, fitSprite, itemCost, itemCostWidth, labelButton, labelWidth, meter, price, slot, wrap, type CostItem, type Hit } from "./widgets.ts";

/** Least height of the bar, in logical pixels. */
export const PANEL_H = 48;
/** Width of the column on a wide screen. */
export const COLUMN_W = 100;
/** Side of the picture slot. */
const PICTURE = 36;
/** Line height of body text. */
const LINE = 10;
/** Room between parts of a row, and between stacked buttons. */
const GAP = 3;
const BUTTON_GAP = 2;
/** Room between the title and its "i". */
const INFO_GAP = 3;

/** Something drawn in a row: `w` × `h`, drawn at (x, y) as `width` wide (narrower than `w` only if it has a `min`). */
export interface Part {
  readonly w: number;
  readonly h: number;
  /** The narrowest it may be drawn when room is short; without one it keeps its width or is left out. */
  readonly min?: number;
  draw(x: number, y: number, width: number): void;
}

/** A piece of the panel's body: text (in the accent colour, on up to `lines` lines), or a row of parts. */
export type Block = { readonly kind: "text"; readonly text: string; readonly lines?: number } | { readonly kind: "row"; readonly parts: readonly Part[] };

/** A button of the panel; without `run`, a note in its place (like "Max"). */
export interface Action {
  readonly label: string;
  readonly icon?: Sprite;
  /** Shown dimmed (it can't be done now); it still reacts, to say why. */
  readonly dim?: boolean;
  readonly run?: () => void;
  /** What else it costs or pays, shown beside it in the bar and over it in the column. */
  readonly extra?: Part;
}

export interface PanelSpec {
  /** The picture in the slot, scaled up to `pictureMax` times (whole steps) to fill it. */
  readonly picture: Sprite;
  readonly pictureMax?: number;
  /** Drawn over the picture slot, its top-left at (x, y): a padlock, upgrade pips. */
  readonly overlay?: (x: number, y: number) => void;
  /** What tapping the picture slot does, if anything. */
  readonly onPicture?: () => void;
  /** Opens the info card about it: tapping the title and body does, and an "i" after the title says so. */
  readonly info?: () => void;
  readonly title: string;
  readonly body: readonly Block[];
  /** In order of importance; selling, where there is one, last. */
  readonly actions: readonly Action[];
}

/** Width an action takes in the bar: its button (or note) and what is shown beside it. */
function actionWidth(g: Gfx, a: Action): number {
  const own = a.run ? labelWidth(g, a.label, { icon: a.icon }) : g.measureText(a.label) + 6;
  return own + (a.extra ? a.extra.w + GAP : 0);
}

/** Parts in lines no wider than `width`: each goes on the line so far if it fits, else starts the next; one wider than a whole line shrinks to it if it may (see Part.min), else is left out. */
function rowLines(parts: readonly Part[], width: number): { part: Part; w: number }[][] {
  const lines: { part: Part; w: number }[][] = [];
  let line: { part: Part; w: number }[] = [];
  let x = 0;
  for (const part of parts) {
    const w = Math.min(part.w, width);
    if (w < (part.min ?? part.w)) continue;
    if (line.length > 0 && x + GAP + w > width) {
      lines.push(line);
      line = [];
      x = 0;
    }
    x += (line.length > 0 ? GAP : 0) + w;
    line.push({ part, w });
  }
  if (line.length > 0) lines.push(line);
  return lines;
}

/**
 * The panel as a bar `width` wide whose bottom is at `bottom`: the picture
 * on the left, the actions stacked on the right, the title and body
 * between them. A row that doesn't fit across there goes under all of
 * them, across the whole bar, and so does everything after it; rows that
 * don't fit even so go on over more lines. As tall as it takes, at least
 * PANEL_H. Returns where the bar's top is.
 */
export function panelBar(g: Gfx, style: EraStyle, spec: PanelSpec, hits: Hit[], width: number, bottom: number): number {
  // Measure first: the actions' room on the right, then the body in what is left.
  const right = width - 5;
  const n = spec.actions.length;
  const left = right - Math.max(0, ...spec.actions.map((a) => actionWidth(g, a)));
  const tx = 4 + PICTURE + 5;
  const tw = (n > 0 ? left - 4 : right) - tx;
  // The room under the picture and the actions: the whole bar.
  const ux = 4;
  const uw = right - ux;
  let below = false;
  const blocks = spec.body.map((b) => {
    if (b.kind === "text") {
      const lines = wrap(g, b.text, below ? uw : tw, REGULAR, b.lines ?? 1);
      return { text: lines, rows: [], below, h: lines.length * LINE };
    }
    let rows = below ? rowLines(b.parts, uw) : rowLines(b.parts, tw);
    if (!below && rows.length > 1) {
      below = true;
      rows = rowLines(b.parts, uw);
    }
    return { text: [], rows, below, h: rows.reduce((sum, line) => sum + 4 + Math.max(...line.map((p) => p.part.h)), 0) };
  });
  // The title on one line, or with the "i" after it on up to two.
  const title = spec.info ? wrap(g, spec.title, tw - INFO_GAP - INFO_SIZE, REGULAR, 2) : [clip(g, spec.title, tw)];
  const content = title.length * LINE + blocks.reduce((sum, b) => sum + (b.below ? 0 : b.h), 0);
  const under = blocks.reduce((sum, b) => sum + (b.below ? b.h : 0), 0);
  const actionsH = n * BUTTON_H + (n - 1) * BUTTON_GAP;
  // The top part, with the picture, the actions, the title and the body beside them; then what goes under.
  const th = Math.max(actionsH + 10, content + 8, PICTURE + 12);
  const h = Math.max(PANEL_H, th + (under > 0 ? under + 6 : 0));
  const top = under > 0 ? th : h;
  const py = bottom - h;
  framePanel(g, style, -1, py, width + 1, h + 1);
  picture(g, style, spec, hits, 4, py + 6);
  // Actions, stacked down the right in their order, centred on the top part; what each costs or pays left of it.
  let by = py + Math.floor((top - actionsH) / 2);
  for (const a of spec.actions) {
    const l = action(g, style, a, hits, right, by);
    if (a.extra) a.extra.draw(l - GAP - a.extra.w, by + Math.floor((BUTTON_H - a.extra.h) / 2), a.extra.w);
    by += BUTTON_H + BUTTON_GAP;
  }
  // Title and body, centred on the top part.
  let y = py + Math.max(4, Math.floor((top - content) / 2));
  for (const line of title) {
    g.text(line, tx, y, { key: style.text, shadow: style.shadow });
    y += LINE;
  }
  if (spec.info) {
    g.sprite(INFO, tx + g.measureText(title.at(-1)!) + INFO_GAP, y - LINE - 2);
    // All between the picture and the actions, top to bottom, and all under them.
    hits.push({ x: tx - 2, y: py, w: tw + 4, h: top, run: spec.info });
    if (under > 0) hits.push({ x: 0, y: py + top, w: width, h: h - top, run: spec.info });
  }
  for (const b of blocks) {
    if (b.below && y < py + top) y = py + top;
    const x0 = b.below ? ux : tx;
    for (const line of b.text) {
      g.text(line, x0, y + 1, { key: style.note, shadow: style.shadow, width: b.below ? uw : tw });
      y += LINE;
    }
    for (const line of b.rows) {
      let x = x0;
      for (const { part, w } of line) {
        part.draw(x, y + 4, w);
        x += w + GAP;
      }
      y += 4 + Math.max(...line.map((p) => p.part.h));
    }
  }
  return py;
}

/**
 * The panel as a column `COLUMN_W` wide from `top` for `h` pixels: the
 * picture at the top with the title and body under it, the actions stacked
 * up from the bottom, the last lowest.
 */
export function panelColumn(g: Gfx, style: EraStyle, spec: PanelSpec, hits: Hit[], top: number, h: number): void {
  framePanel(g, style, -1, top, COLUMN_W + 1, h + 1);
  const sx = Math.floor((COLUMN_W - PICTURE) / 2);
  const sy = top + 5;
  picture(g, style, spec, hits, sx, sy);
  const s = new Stack(g, style, hits, 7, COLUMN_W - 14, sy + PICTURE + 4, top + h - 5);
  for (let i = spec.actions.length - 1; i >= 0; i--) {
    const a = spec.actions[i]!;
    if (a.run) s.button(a.label, a.run, { icon: a.icon, dim: a.dim });
    else s.above(8, (y) => g.text(a.label, s.cx, y, { key: style.note, shadow: style.shadow, align: "center", width: s.w }));
    const extra = a.extra;
    if (extra) s.above(extra.h, (y) => extra.draw(s.cx - Math.floor(Math.min(extra.w, s.w) / 2), y, Math.min(extra.w, s.w)));
  }
  const textTop = s.y;
  if (spec.info) {
    // The title wrapped short of the "i", which follows its last line.
    const lines = wrap(g, spec.title, s.w - INFO_GAP - INFO_SIZE, REGULAR, 2);
    lines.forEach((line, i) => {
      const last = i === lines.length - 1;
      const lw = g.measureText(line) + (last ? INFO_GAP + INFO_SIZE : 0);
      const lx = s.cx - Math.floor(lw / 2);
      g.text(line, lx, s.y, { key: style.text, shadow: style.shadow });
      if (last) g.sprite(INFO, lx + lw - INFO_SIZE, s.y - 2);
      s.gap(LINE);
    });
  } else s.text(spec.title, false, 2);
  s.gap(2);
  for (const b of spec.body) {
    if (b.kind === "text") s.text(b.text, true, b.lines ?? 1);
    else {
      s.gap(1);
      s.row(
        b.parts.map((p) => ({ w: Math.min(p.w, s.w), draw: (x: number, y: number) => p.draw(x, y, Math.min(p.w, s.w)) })),
        Math.max(0, ...b.parts.map((p) => p.h)),
      );
    }
  }
  if (spec.info) hits.push({ x: 0, y: textTop - 3, w: COLUMN_W, h: Math.max(LINE, s.y - textTop + 3), run: spec.info });
}

/** The picture slot with its picture and overlay; tapping it runs onPicture. */
function picture(g: Gfx, style: EraStyle, spec: PanelSpec, hits: Hit[], x: number, y: number): void {
  slot(g, style, x, y, PICTURE, PICTURE);
  fitSprite(g, spec.picture, x + 2, y + 2, PICTURE - 4, PICTURE - 4, spec.pictureMax ?? 2);
  spec.overlay?.(x, y);
  if (spec.onPicture) hits.push({ x, y, w: PICTURE, h: PICTURE, run: spec.onPicture });
}

/** An action right-aligned at `right`: a button, or its note. Returns its left edge. */
function action(g: Gfx, style: EraStyle, a: Action, hits: Hit[], right: number, y: number): number {
  if (a.run) return labelButton(g, style, a.label, right, y, hits, a.run, { icon: a.icon, dim: a.dim });
  g.text(a.label, right - 3, y + 4, { key: style.note, shadow: style.shadow, align: "right" });
  return right - g.measureText(a.label) - 6;
}

// ---- Parts ----

/** An item (or any small sprite) in a slot, with an optional count beside it in the small font. */
export function slotPart(g: Gfx, style: EraStyle, sprite: Sprite | null, count?: string): Part {
  const cw = count === undefined ? 0 : 2 + g.measureText(count, SMALL);
  return {
    w: 20 + cw,
    h: 20,
    draw: (x, y) => {
      slot(g, style, x, y, 20, 20);
      if (sprite) g.sprite(sprite, x + 2, y + 2);
      if (count !== undefined) g.text(count, x + 22, y + 13, { key: style.text, shadow: style.shadow, font: SMALL });
    },
  };
}

/** The arrow from what goes in to what comes out. */
export function arrowPart(g: Gfx): Part {
  return { w: ARROW.width, h: 20, draw: (x, y) => g.sprite(ARROW, x, y + 6) };
}

/** A gauge: a label (in the accent colour when `accent`) over a meter `fill` full, coloured `key` (see gauge()). */
export function gaugePart(g: Gfx, style: EraStyle, label: string, fill: number, key: string, accent = false): Part {
  return {
    // As wide as its label wants, at least a short meter's width.
    w: Math.max(44, g.measureText(label) + 1),
    h: 18,
    min: 30,
    draw: (x, y, width) => {
      g.text(clip(g, label, width), x, y + 2, { key: accent ? style.note : style.text, shadow: style.shadow });
      meter(g, x, y + 13, width, 5, fill, key);
    },
  };
}

/** Prices in coins (each currency's coin and amount) and items, in a row. */
export function pricePart(g: Gfx, style: EraStyle, coins: readonly { coin: Sprite; amount: number }[], items: readonly CostItem[], enough = true): Part {
  const chip = (c: { coin: Sprite; amount: number }) => c.coin.width + 2 + g.measureText(String(c.amount), SMALL);
  const coinsW = coins.reduce((sum, c, i) => sum + chip(c) + (i > 0 ? 4 : 0), 0);
  const itemsW = itemCostWidth(g, items);
  const both = coins.length > 0 && items.length > 0 ? 4 : 0;
  return {
    w: coinsW + both + itemsW,
    h: items.length > 0 ? 16 : 8,
    draw: (x, y) => {
      let cx = x;
      const cy = items.length > 0 ? y + 4 : y;
      for (const c of coins) cx += price(g, style, c.coin, c.amount, cx, cy, enough) + 4;
      if (items.length > 0) itemCost(g, style, items, x + coinsW + both, y);
    },
  };
}
