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

import { itemSprite, spawnerSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { REGULAR } from "../engine/font.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import { Scroller } from "../engine/scroller.ts";
import type { Sprite } from "../engine/sprites.ts";
import { LEVELS } from "../game/content.ts";
import type { MergeResult, RecipeInfo } from "../game/catalog.ts";
import { canPay, hintCost, hintPrice } from "../game/rules.ts";
import { perkBonus, type World } from "../game/world.ts";
import { buttonPanel, framePanel, type EraStyle } from "../play/style.ts";
import { clip, closeButton, wrap, type Hit } from "../play/widgets.ts";

const CELL = 18;
/** Width of one recipe, "a + b → c". */
const RECIPE_W = 71;
/** Room between recipe columns; a standing divider runs down its middle. */
const COL_GAP = 11;
const HEADER = 19;
const TAB_H = 13;
/** Height of a chain's row on the research tab: perk and progress. */
const PERK_H = 22;
const FOOTER = 16;
/** How far (logical pixels) the journal rises as it comes in. */
const JOURNAL_SLIDE = 24;
/** Logical pixels a press may move and still be a tap. */
const SLOP = 3;

export type JournalTab = "chains" | "research";

const TABS: readonly JournalTab[] = ["chains", "research"];

/** A bonus as a percentage with at most one decimal, e.g. "+18.3 %". */
function percent(b: number): string {
  return `+${Math.round(b * 1000) / 10} %`;
}

interface Entry {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export class Journal {
  open = false;
  /** Something new was found since the journal was last opened. */
  unseen = false;
  private readonly scroller = new Scroller();
  /** Coming in and going out. */
  readonly reveal = new Reveal();
  private contentH = 0;
  private entries: Entry[] = [];
  /** The tab shown; kept between openings. */
  tab: JournalTab = "chains";
  private closeBox = { x: 0, y: 0, w: 0, h: 0 };
  private tabBoxes: { x: number; y: number; w: number; h: number; tab: JournalTab }[] = [];
  /** Hint buttons drawn this frame, by era. */
  private hintBoxes: { x: number; y: number; w: number; h: number; era: number }[] = [];
  private press: { moved: boolean; start: PointerAt } | null = null;
  private label: string | null = null;
  private readonly click: () => void;
  private readonly buyHint: (era: number) => boolean;

  /** `buyHint` buys a hint for an era and says whether it could. */
  constructor(click: () => void, buyHint: (era: number) => boolean = () => false) {
    this.click = click;
    this.buyHint = buyHint;
  }

  show(): void {
    this.open = true;
    this.unseen = false;
    this.label = null;
  }

  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    const c = this.closeBox;
    if (p.x >= c.x && p.x < c.x + c.w && p.y >= c.y && p.y < c.y + c.h) {
      this.click();
      this.open = false;
      return true;
    }
    const tb = this.tabBoxes.find((b) => p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h);
    if (tb) {
      if (tb.tab !== this.tab) {
        this.click();
        this.tab = tb.tab;
        this.scroller.reset();
        this.label = null;
      }
      return true;
    }
    // A press that stops a glide only stops it.
    this.press = { moved: this.scroller.grab(p.y), start: p };
    return true;
  }

  pointerMove(p: PointerAt): void {
    const pr = this.press;
    if (!pr) return;
    if (Math.abs(p.y - pr.start.y) > SLOP || Math.abs(p.x - pr.start.x) > SLOP) pr.moved = true;
    if (pr.moved) this.scroller.drag(p.y);
  }

  pointerUp(p: PointerAt): void {
    const pr = this.press;
    this.press = null;
    this.scroller.release();
    if (!pr || pr.moved) return;
    const hb = this.hintBoxes.find((b) => p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h);
    if (hb) {
      this.click();
      this.label = this.buyHint(hb.era) ? t("A new recipe is in the journal") : t("Not enough to buy a hint");
      return;
    }
    const hit = this.entries.find((e) => p.x >= e.x && p.x < e.x + e.w && p.y >= e.y && p.y < e.y + e.h);
    this.label = hit ? hit.label : null;
    if (hit) this.click();
  }

  pointerCancel(): void {
    this.press = null;
    this.scroller.cancel();
  }

  wheel(steps: number): void {
    this.scroller.wheel(steps);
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
    g.text(t("Journal"), px + 8, py + 7, text);
    style.skin.divider(g, px + pw / 2, py + 8, Math.min(pw - 90, 70));
    // Close button.
    const hits: Hit[] = [];
    closeButton(g, style, px + pw - 4, py + 4, hits, () => {});
    this.closeBox = hits[0]!;

    // Tabs: the chosen one raised, the others sunk in.
    this.tabBoxes = [];
    let tx = px + 6;
    const ty = py + HEADER;
    for (const tab of TABS) {
      const label = tab === "chains" ? t("Chains") : t("Research");
      const tw = g.measureText(label) + 12;
      if (tab === this.tab) buttonPanel(g, style, tx, ty, tw, TAB_H);
      else g.panel(tx, ty, tw, TAB_H, style.panel, "inset");
      g.text(label, tx + tw / 2, ty + 3, { ...text, align: "center", alpha: tab === this.tab ? 1 : 0.7 });
      this.tabBoxes.push({ x: tx, y: ty, w: tw, h: TAB_H, tab });
      tx += tw + 3;
    }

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
    // Footer: the tapped entry.
    const fy = py + ph - FOOTER;
    g.rect(px + 5, fy - 1, pw - 10, 1, style.shadow, 0.5);
    g.text(clip(g, this.label ?? t("Tap an entry to read it"), pw - 12), px + pw / 2, fy + 3, { ...text, align: "center", key: this.label ? style.text : style.accent });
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
      g.text(tr(cat.eras[era]!.name), left + 2, sy + 2, { ...text, key: style.accent });
      g.text(`${found}/${chains.length * LEVELS}`, left + innerW - 2, sy + 2, { ...text, key: style.accent, align: "right" });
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
          });
        }
        y += CELL;
      }

      // Recipes found, in as many columns as fit.
      y += 4;
      g.text(t("Recipes {n}/{m}", { n: made.length, m: recipes.length }), left + 2, top + y - this.scroll, { ...text, key: style.accent });
      const hint = hintCost(world, era);
      if (hint) {
        // A hint button at the right of the heading, with its price.
        const label = t("Hint {n} {currency}", { n: hintPrice(world, era), currency: tr(cat.eras[era]!.currency) });
        const bw = g.measureText(label) + 12;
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
        this.entries.push({ x: rx, y: ry, w: RECIPE_W, h: CELL, label: this.recipeLabel(world, r, known) });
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
      g.text(tr(cat.eras[era]!.name), left + 2, sy + 2, { ...text, key: style.accent });
      g.text(t("{n} researched", { n: given }), left + innerW - 2, sy + 2, { ...text, key: style.accent, align: "right" });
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
          lines.forEach((line, k) => g.text(line, tx, ry + 2 + k * 10, { ...text, alpha: n > 0 ? 1 : 0.7 }));
          const sy = ry + 2 + lines.length * 10;
          const done = n > 0 ? t("{n} researched", { n }) : t("None yet");
          g.text(done, tx, sy, { ...text, key: style.accent });
          if (n > 0) g.text(percent(perkBonus(perk.step, n)), tx + g.measureText(done) + 6, sy, text);
        }
        const next = t("next {p}", { p: percent(perk.step / (n + 1)) });
        this.entries.push({ x: left, y: ry, w: innerW, h, label: found ? `${tr(cat.name[id]!)}: ${next}` : t("Not found yet") });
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

  private outSprite(world: World, out: MergeResult): Sprite {
    return "item" in out ? itemSprite(world.cat, out.item) : (spawnerSprite(world.cat, out.spawner) ?? itemSprite(world.cat, 0));
  }

  private recipe(g: Gfx, style: EraStyle, world: World, r: RecipeInfo, x: number, y: number, known: boolean): void {
    const text = { key: style.text, shadow: style.shadow, align: "center" as const };
    g.sprite(itemSprite(world.cat, r.a), x, y + 1);
    g.text("+", x + 20, y + 5, text);
    g.sprite(itemSprite(world.cat, r.b), x + 24, y + 1);
    g.text("→", x + 47, y + 5, text);
    if (known) g.sprite(this.outSprite(world, r.out), x + 55, y + 1);
    else {
      g.rect(x + 55, y + 1, 16, 16, style.shadow, 0.25);
      g.text("?", x + 63, y + 5, { key: style.accent, align: "center" });
    }
  }

  private recipeLabel(world: World, r: RecipeInfo, known: boolean): string {
    const cat = world.cat;
    const out = !known ? "?" : "item" in r.out ? tr(cat.name[r.out.item]!) : tr(cat.spawners[r.out.spawner]!.name);
    return `${tr(cat.name[r.a]!)} + ${tr(cat.name[r.b]!)} → ${out}`;
  }
}
