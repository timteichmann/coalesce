// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The Journal: everything the player has discovered, grouped by era. Each
// chain shows all seven levels, those not found yet as dark silhouettes;
// recipes (merges of two different items) appear once they have been made.
// A player who is stuck can buy a hint per era: it shows the two
// ingredients of a recipe they could make now, the result stays hidden.
// A second tab shows research: per chain, how many top items went into its
// perk and what the perk gives now; a perk stays hidden until its top item
// is found.
// Drag to scroll, tap an entry to read its name.

import { itemSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { REGULAR } from "../engine/font.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import { ListPress, Scroller } from "../engine/scroller.ts";
import type { Sprite } from "../engine/sprites.ts";
import { LEVELS } from "../game/content.ts";
import type { RecipeInfo } from "../game/catalog.ts";
import { canPay, hintCost, hintPrice } from "../game/rules.ts";
import { perkBonus, type World } from "../game/world.ts";
import { buttonPanel, framePanel, type EraStyle } from "../play/style.ts";
import type { Overlay } from "../play/overlay.ts";
import { ButtonPress, INFO_SIZE, TAB_H, infoButton, clip, closeButton, hitAt, percent, tabs, wrap, type Hit } from "../play/widgets.ts";

const CELL = 18;
/** Width of one recipe, "a + b → c". */
const RECIPE_W = 71;
/** Room between recipe columns; a standing divider runs down its middle. */
const COL_GAP = 11;
const HEADER = 19;
/** Height of a chain's row on the research tab: perk and progress. */
const PERK_H = 22;
const FOOTER = 16;
/** How far (logical pixels) the journal rises as it comes in. */
const JOURNAL_SLIDE = 24;

export type JournalTab = "chains" | "research";

const TABS: readonly JournalTab[] = ["chains", "research"];

interface Entry {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  /** The found item it shows, whose info card the footer's badge opens; -1 for none. */
  item: number;
}

export class Journal implements Overlay {
  open = false;
  readonly modal = true;
  /** Something new was found since the journal was last opened. */
  unseen = false;
  private readonly scroller = new Scroller();
  private readonly list = new ListPress(this.scroller);
  /** Coming in and going out. */
  readonly reveal = new Reveal();
  private contentH = 0;
  private entries: Entry[] = [];
  /** The tab shown; kept between openings. */
  tab: JournalTab = "chains";
  /** The close button and the tabs, drawn this frame. */
  private head: Hit[] = [];
  private readonly button = new ButtonPress<Hit>();
  /** Hint buttons drawn this frame, by era. */
  private hintBoxes: { x: number; y: number; w: number; h: number; era: number }[] = [];
  private label: string | null = null;
  /** The found item of the tapped entry, or -1. */
  private item = -1;
  private readonly click: () => void;
  private readonly buyHint: (era: number) => void;
  private readonly info: (item: number) => void;

  /** `buyHint` buys a hint for an era (the caller tells the player how that went); `info` opens an item's info card. */
  constructor(click: () => void, buyHint: (era: number) => void = () => {}, info: (item: number) => void = () => {}) {
    this.click = click;
    this.buyHint = buyHint;
    this.info = info;
  }

  show(): void {
    this.open = true;
    this.unseen = false;
    this.label = null;
    this.item = -1;
  }

  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    if (!this.button.press(this.head, p)) this.list.down(p);
    return true;
  }

  /** Turns to a tab, at the top of its list. */
  private showTab(tab: JournalTab): void {
    if (tab === this.tab) return;
    this.tab = tab;
    this.scroller.reset();
    this.label = null;
    this.item = -1;
  }

  pointerMove(p: PointerAt): void {
    this.list.move(p);
  }

  pointerUp(p: PointerAt): void {
    if (this.button.pressing) {
      const b = this.button.release(p);
      if (b) {
        this.click();
        b.run();
      }
      return;
    }
    if (!this.list.up()) return;
    const hb = hitAt(this.hintBoxes, p);
    if (hb) {
      this.click();
      this.buyHint(hb.era);
      return;
    }
    const hit = hitAt(this.entries, p);
    this.label = hit ? hit.label : null;
    this.item = hit ? hit.item : -1;
    if (hit) this.click();
  }

  pointerCancel(): void {
    this.list.cancel();
    this.button.cancel();
  }

  wheel(_x: number, _y: number, steps: number): boolean {
    if (!this.open) return false;
    this.scroller.wheel(steps);
    return true;
  }

  back(): boolean {
    if (!this.open) return false;
    this.open = false;
    this.list.cancel();
    return true;
  }

  /** Moves a glide and the coming in or going out on. */
  update(dt: number): void {
    this.scroller.update(dt);
    this.reveal.follow(this.open, dt);
  }

  /** Whether the list glides or the journal comes in or goes out. */
  get busy(): boolean {
    return this.scroller.busy || this.reveal.busy;
  }

  /** How far the list is scrolled, in whole pixels. */
  private get scroll(): number {
    return Math.round(this.scroller.pos);
  }

  draw(g: Gfx, style: EraStyle, world: World): void {
    this.entries = [];
    this.hintBoxes = [];
    const r = this.reveal;
    if (!r.visible) return;
    // The book rises into place, and sinks away as it shuts.
    g.layer(0, (1 - r.amount(true)) * JOURNAL_SLIDE, r.alpha, () => this.drawBook(g, style, world));
    if (!this.open) {
      this.entries = [];
      this.hintBoxes = [];
    }
  }

  private drawBook(g: Gfx, style: EraStyle, world: World): void {
    const text = { key: style.text, shadow: style.shadow };
    const px = 3;
    const py = 16;
    const pw = g.width - 6;
    const ph = g.height - py - 3;
    framePanel(g, style, px, py, pw, ph);
    g.text(t("Journal"), px + 8, py + 7, { ...text, width: pw / 2 - Math.min(pw - 90, 70) / 2 - 12 });
    style.skin.divider(g, px + pw / 2, py + 8, Math.min(pw - 90, 70));
    // Close button.
    this.head = [];
    closeButton(g, style, px + pw - 4, py + 4, this.head, () => (this.open = false));

    const ty = py + HEADER;
    tabs(g, style, [t("Chains"), t("Research")], TABS.indexOf(this.tab), px + 6, ty, pw - 12, this.head, (i) => this.showTab(TABS[i]!));

    const top = ty + TAB_H + 4;
    const viewH = py + ph - FOOTER - 2 - top;
    const left = px + 6;
    const innerW = pw - 14;
    let y = 0;
    g.clip(left, top, innerW, viewH, () => {
      y = this.tab === "chains" ? this.drawChains(g, style, world, left, top, innerW, viewH) : this.drawResearch(g, style, world, left, top, innerW, viewH);
    });
    this.contentH = y;
    this.scroller.setRange(this.contentH, viewH);
    // Only entries inside the visible area can be tapped.
    this.entries = this.entries.filter((e) => e.y + e.h > top && e.y < top + viewH);

    // Scroll bar.
    if (this.contentH > viewH) {
      const barH = Math.max(10, (viewH * viewH) / this.contentH);
      const barY = top + ((viewH - barH) * this.scroll) / (this.contentH - viewH);
      g.rect(px + pw - 7, barY, 2, barH, style.accent);
    }
    // Footer: the tapped entry, with the info badge for a found item.
    const fy = py + ph - FOOTER;
    g.rect(px + 5, fy - 1, pw - 10, 1, style.shadow, 0.5);
    const badge = this.item >= 0 ? INFO_SIZE + 4 : 0;
    g.text(clip(g, this.label ?? t("Tap an entry to read it"), pw - 12 - 2 * badge), px + pw / 2, fy + 3, { ...text, align: "center", key: this.label ? style.text : style.accent });
    const item = this.item;
    if (item >= 0) infoButton(g, style, px + pw - 6 - INFO_SIZE, fy + 1, this.head, () => this.info(item));
  }

  /** The discovery tab: per era its chains, then its recipes. Returns the content's height. */
  private drawChains(g: Gfx, style: EraStyle, world: World, left: number, top: number, innerW: number, viewH: number): number {
    const cat = world.cat;
    const text = { key: style.text, shadow: style.shadow };
    let y = 0;
    for (let era = 0; era <= world.era; era++) {
      const chains = cat.chains.filter((c) => c.era === era);
      const recipes = cat.recipes.filter((r) => r.era === era);
      let found = 0;
      for (const c of chains) for (let l = 0; l < LEVELS; l++) found += world.discovered[c.first + l]!;
      const made = recipes.filter((r) => world.recipes.has(r.key));
      const hinted = recipes.filter((r) => !world.recipes.has(r.key) && world.hints.has(r.key));

      // Era header with progress.
      const sy = top + y - this.scroll;
      const progress = `${found}/${chains.length * LEVELS}`;
      g.text(tr(cat.eras[era]!.name), left + 2, sy + 2, { ...text, key: style.accent, width: innerW - 10 - g.measureText(progress) });
      g.text(progress, left + innerW - 2, sy + 2, { ...text, key: style.accent, align: "right" });
      y += 13;

      // Chains: seven levels per row.
      const rowW = LEVELS * CELL;
      const cx = left + Math.floor((innerW - rowW) / 2);
      for (const c of chains) {
        const ry = top + y - this.scroll;
        for (let l = 0; l < LEVELS; l++) {
          const id = c.first + l;
          const x = cx + l * CELL;
          if (ry > top - CELL && ry < top + viewH) this.cell(g, style, itemSprite(cat, id), world.discovered[id] === 1, x, ry);
          this.entries.push({
            x,
            y: ry,
            w: CELL,
            h: CELL,
            label: world.discovered[id] ? `${tr(cat.name[id]!)}, ${t("level {n}", { n: l })}` : t("Not found yet"),
            item: world.discovered[id] ? id : -1,
          });
        }
        y += CELL;
      }

      // Recipes found, in as many columns as fit.
      y += 4;
      const hint = hintCost(world, era);
      const hintLabel = hint ? t("Hint {n} {currency}", { n: hintPrice(world, era), currency: tr(cat.eras[era]!.currency) }) : "";
      const hintW = hint ? g.measureText(hintLabel) + 12 : 0;
      g.text(t("Recipes {n}/{m}", { n: made.length, m: recipes.length }), left + 2, top + y - this.scroll, { ...text, key: style.accent, width: innerW - 4 - (hint ? hintW + 6 : 0) });
      if (hint) {
        // A hint button at the right of the heading, with its price.
        const label = hintLabel;
        const bw = hintW;
        const bx = left + innerW - bw - 1;
        const by = top + y - this.scroll - 3;
        const afford = canPay(world, hint);
        if (by > top - 14 && by < top + viewH) {
          buttonPanel(g, style, bx, by, bw, 13);
          g.text(label, bx + bw / 2, by + 3, { ...text, align: "center", alpha: afford ? 1 : 0.6 });
          if (by >= top && by + 13 <= top + viewH) this.hintBoxes.push({ x: bx, y: by, w: bw, h: 13, era });
        }
      }
      y += 12;
      const pitch = RECIPE_W + COL_GAP;
      const cols = Math.max(1, Math.floor((innerW + COL_GAP) / pitch));
      const colX = left + Math.floor((innerW - cols * pitch + COL_GAP) / 2);
      // Made recipes first, then hinted ones with their result hidden.
      const shown = [...made, ...hinted];
      // Dividers between the columns, as tall as the rows they part.
      const rowsH = Math.ceil(shown.length / cols) * CELL;
      const ry0 = top + y - this.scroll;
      if (shown.length > 1 && ry0 < top + viewH && ry0 + rowsH > top) {
        for (let c = 1; c < Math.min(cols, shown.length); c++) style.skin.rule(g, colX + c * pitch - Math.ceil(COL_GAP / 2), ry0 + 1, rowsH - 2);
      }
      shown.forEach((r, i) => {
        const known = i < made.length;
        const rx = colX + (i % cols) * pitch;
        const ry = top + y + Math.floor(i / cols) * CELL - this.scroll;
        if (ry > top - CELL && ry < top + viewH) this.recipe(g, style, world, r, rx, ry, known);
        this.entries.push({ x: rx, y: ry, w: RECIPE_W, h: CELL, label: this.recipeLabel(world, r, known), item: known ? r.out.item : -1 });
      });
      y += Math.ceil(shown.length / cols) * CELL + 8;
    }
    return y;
  }

  /** The research tab: per era each chain with a perk, its top item, what the perk does and how far it has grown. Returns the content's height. */
  private drawResearch(g: Gfx, style: EraStyle, world: World, left: number, top: number, innerW: number, viewH: number): number {
    const cat = world.cat;
    const text = { key: style.text, shadow: style.shadow };
    let y = 0;
    for (let era = 0; era <= world.era; era++) {
      const chains = cat.chains.map((c, i) => ({ c, i })).filter(({ c }) => c.era === era && c.perk !== null);
      if (chains.length === 0) continue;
      const given = chains.reduce((n, { i }) => n + world.research[i]!, 0);
      const sy = top + y - this.scroll;
      const count = t("{n} researched", { n: given });
      g.text(tr(cat.eras[era]!.name), left + 2, sy + 2, { ...text, key: style.accent, width: innerW - 10 - g.measureText(count) });
      g.text(count, left + innerW - 2, sy + 2, { ...text, key: style.accent, align: "right" });
      y += 13;
      for (const { c, i } of chains) {
        const perk = c.perk!;
        const id = c.first + LEVELS - 1;
        const found = world.discovered[id] === 1;
        const n = world.research[i]!;
        const ry = top + y - this.scroll;
        const tx = left + CELL + 4;
        const tw = left + innerW - 2 - tx;
        // The perk's text on up to two lines, then how far it has grown.
        // Until its top item is found, the perk stays a secret like the item.
        const lines = wrap(g, found ? tr(perk.text) : "?", tw, REGULAR, 2);
        const h = PERK_H + (lines.length - 1) * 10;
        if (ry > top - h && ry < top + viewH) {
          this.cell(g, style, itemSprite(cat, id), found, left, ry + Math.floor((h - CELL) / 2));
          lines.forEach((line, k) => g.text(line, tx, ry + 2 + k * 10, { ...text, alpha: n > 0 ? 1 : 0.7, width: tw }));
          const sy = ry + 2 + lines.length * 10;
          const done = n > 0 ? t("{n} researched", { n }) : t("None yet");
          g.text(done, tx, sy, { ...text, key: style.accent, width: tw });
          if (n > 0) g.text(percent(perkBonus(perk.step, n)), tx + g.measureText(done) + 6, sy, { ...text, width: tw - g.measureText(done) - 6 });
        }
        const next = t("next {p}", { p: percent(perk.step / (n + 1)) });
        this.entries.push({ x: left, y: ry, w: innerW, h, label: found ? `${tr(cat.name[id]!)}: ${next}` : t("Not found yet"), item: found ? id : -1 });
        y += h;
      }
      y += 6;
    }
    return y;
  }

  private cell(g: Gfx, style: EraStyle, s: Sprite, known: boolean, x: number, y: number): void {
    g.rect(x + 1, y + 1, CELL - 2, CELL - 2, style.shadow, 0.25);
    if (known) g.sprite(s, x + 1, y + 1);
    else {
      g.sprite(s, x + 1, y + 1, { variant: "ink", alpha: 0.45 });
      g.text("?", x + CELL / 2, y + 6, { key: style.accent, align: "center" });
    }
  }

  private recipe(g: Gfx, style: EraStyle, world: World, r: RecipeInfo, x: number, y: number, known: boolean): void {
    const text = { key: style.text, shadow: style.shadow, align: "center" as const };
    g.sprite(itemSprite(world.cat, r.a), x, y + 1);
    g.text("+", x + 20, y + 5, text);
    g.sprite(itemSprite(world.cat, r.b), x + 24, y + 1);
    g.text("→", x + 47, y + 5, text);
    if (known) g.sprite(itemSprite(world.cat, r.out.item), x + 55, y + 1);
    else {
      g.rect(x + 55, y + 1, 16, 16, style.shadow, 0.25);
      g.text("?", x + 63, y + 5, { key: style.accent, align: "center" });
    }
  }

  private recipeLabel(world: World, r: RecipeInfo, known: boolean): string {
    const cat = world.cat;
    const out = !known ? "?" : tr(cat.name[r.out.item]!);
    return `${tr(cat.name[r.a]!)} + ${tr(cat.name[r.b]!)} → ${out}`;
  }
}
