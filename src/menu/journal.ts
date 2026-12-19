// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The Journal: everything the player has discovered, grouped by era, on
// three tabs. Items: each chain shows all seven levels, those not found yet
// as dark silhouettes; recipes (merges of two different items, and of two
// items into a structure) appear once they have been made. A player who
// is stuck can buy a hint per era: it shows the two ingredients of a
// recipe, both made before, the result stays hidden. Structures: each
// structure kind with its levels (reached on your land, open now, opening
// later), then the structures grown out of others with an item, once
// made. Guide: every guide card shown so far (see game/guide.ts), to read
// again. Drag to scroll, tap an entry to read its name.

import { coinIcon } from "../art/icons.ts";
import { itemSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import { ListPress, Scroller } from "../engine/scroller.ts";
import type { Sprite } from "../engine/sprites.ts";
import { LEVELS } from "../game/content.ts";
import type { StructureRef, StructureType, UpgradeInfo } from "../game/catalog.ts";
import { canPay, hintCost, hintPrice, maxLevel } from "../game/rules.ts";
import { structureKey, type World } from "../game/world.ts";
import { infoSprite, type InfoSubject } from "../play/info.ts";
import { lessonText } from "../play/lesson.ts";
import { lessonKey, lessons } from "../game/guide.ts";
import { buttonPanel, framePanel, labelText, type EraStyle } from "../play/style.ts";
import type { Overlay } from "../play/overlay.ts";
import { ButtonPress, INFO_SIZE, TAB_H, infoButton, clip, closeButton, hitAt, pointFrame, tabs, wrap, LINE, type Hit } from "../play/widgets.ts";

const CELL = 18;
/** Width of one recipe, "a + b → c". */
const RECIPE_W = 71;
/** Room between recipe columns; a standing divider runs down its middle. */
const COL_GAP = 11;
const HEADER = 19;
const FOOTER = 16;
/** How far (logical pixels) the journal rises as it comes in. */
const JOURNAL_SLIDE = 24;
/** Width of one level pip on the Structures tab, and the room after it. */
const PIP = 5;

export type JournalTab = "items" | "structures" | "guide";
const TABS: readonly JournalTab[] = ["items", "structures", "guide"];

/** A merge shown as "a + b → c": its three pictures, whether its result is known yet, what tapping it says and opens. */
interface Shown {
  readonly a: Sprite;
  readonly b: Sprite;
  readonly out: Sprite;
  readonly known: boolean;
  readonly label: string;
  readonly subject: InfoSubject | null;
}

interface Entry {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  /** What it shows, whose info card the footer's badge opens; null for something not found yet. */
  subject: InfoSubject | null;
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
  /** The close button, drawn this frame. */
  private head: Hit[] = [];
  private readonly button = new ButtonPress<Hit>();
  /** Hint buttons drawn this frame, by era. */
  private hintBoxes: { x: number; y: number; w: number; h: number; era: number }[] = [];
  private label: string | null = null;
  /** What the tapped entry shows, or null. */
  private subject: InfoSubject | null = null;
  /** Whether the guide points at the hint buttons (see game/guide.ts), and how far through its pulse the mark is (see pointFrame). */
  pointHint = false;
  pulse = -1;
  /** The tab shown; kept between openings. */
  tab: JournalTab = "items";
  private readonly click: () => void;
  private readonly buyHint: (era: number) => void;
  private readonly info: (s: InfoSubject) => void;

  /** `buyHint` buys a hint for an era (the caller tells the player how that went); `info` opens an info card. */
  constructor(click: () => void, buyHint: (era: number) => void = () => {}, info: (s: InfoSubject) => void = () => {}) {
    this.click = click;
    this.buyHint = buyHint;
    this.info = info;
  }

  show(): void {
    this.open = true;
    this.unseen = false;
    this.label = null;
    this.subject = null;
  }

  /** Turns to a tab, at the top of its list. */
  showTab(tab: JournalTab): void {
    if (tab === this.tab) return;
    this.tab = tab;
    this.scroller.reset();
    this.label = null;
    this.subject = null;
  }

  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    if (!this.button.press(this.head, p)) this.list.down(p);
    return true;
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
    this.subject = hit ? hit.subject : null;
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
    tabs(g, style, [t("Items"), t("Structures"), t("Guide")], TABS.indexOf(this.tab), px + 6, ty, pw - 12, this.head, (i) => this.showTab(TABS[i]!));
    const top = ty + TAB_H + 4;
    const viewH = py + ph - FOOTER - 2 - top;
    const left = px + 6;
    const innerW = pw - 14;
    let y = 0;
    g.clip(left, top, innerW, viewH, () => {
      if (this.tab === "items") y = this.drawItems(g, style, world, left, top, innerW, viewH);
      else if (this.tab === "structures") y = this.drawStructures(g, style, world, left, top, innerW, viewH);
      else y = this.drawGuide(g, style, world, left, top, innerW, viewH);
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
    const badge = this.subject ? INFO_SIZE + 4 : 0;
    g.text(clip(g, this.label ?? (this.tab === "guide" ? "" : t("Tap an entry to read it")), pw - 12 - 2 * badge), px + pw / 2, fy + 3, { ...text, align: "center", key: this.label ? style.text : style.note });
    const subject = this.subject;
    if (subject) infoButton(g, style, px + pw - 6 - INFO_SIZE, fy + 1, this.head, () => this.info(subject));
  }

  /** The Guide tab: every lesson's card shown so far (see game/guide.ts), in the order they show. Returns the content's height. */
  private drawGuide(g: Gfx, style: EraStyle, world: World, left: number, top: number, innerW: number, viewH: number): number {
    const text = { key: style.text, shadow: style.shadow };
    let y = 0;
    const shown = lessons(world).filter((l) => world.guide.has(lessonKey(world, l)));
    if (shown.length === 0) {
      g.text(t("Nothing here yet"), left + innerW / 2, top + 12, { ...text, align: "center", alpha: 0.7 });
      return 0;
    }
    for (const l of shown) {
      const card = lessonText(world, l);
      const title = wrap(g, card.title, innerW - 4, undefined, 2);
      const lines = card.lines.flatMap((x) => wrap(g, x, innerW - 10, undefined, 4));
      const h = 2 + (title.length + lines.length) * LINE + 4;
      const sy = top + y - this.scroll;
      if (sy + h > top && sy < top + viewH) {
        title.forEach((x, i) => g.text(x, left + 2, sy + 2 + i * LINE, { ...text, key: style.note, width: innerW - 4 }));
        lines.forEach((x, i) => g.text(x, left + 8, sy + 2 + (title.length + i) * LINE, { ...text, width: innerW - 10 }));
      }
      y += h;
    }
    return y;
  }

  /** The Items tab: per era its chains, then its recipes. Returns the content's height. */
  private drawItems(g: Gfx, style: EraStyle, world: World, left: number, top: number, innerW: number, viewH: number): number {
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
      // Merges of two items into a structure, once made: how spawners and containers come from items.
      // So are structures grown from another with an item. An era's goal structure is listed with the era it opens from.
      const allBuilds = cat.builds.filter((b) => b.recipeEra === era);
      const builds = allBuilds.filter((b) => world.built.has(structureKey(cat, b.out)));
      const hintedBuilds = allBuilds.filter((b) => !world.built.has(structureKey(cat, b.out)) && world.hints.has(b.key));
      const allGrown = cat.upgrades.filter((u) => u.recipeEra === era);
      const madeGrown = allGrown.filter((u) => world.built.has(structureKey(cat, u.out)));
      const hintedGrown = allGrown.filter((u) => !world.built.has(structureKey(cat, u.out)) && world.hints.has(u.key));

      // Era header with progress.
      const sy = top + y - this.scroll;
      const progress = `${found}/${chains.length * LEVELS}`;
      g.text(tr(cat.eras[era]!.name), left + 2, sy + 2, { ...text, key: style.note, width: innerW - 10 - g.measureText(progress) });
      g.text(progress, left + innerW - 2, sy + 2, { ...text, key: style.note, align: "right" });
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
            subject: world.discovered[id] ? { type: "item", kind: id } : null,
          });
        }
        y += CELL;
      }

      // Recipes found, in as many columns as fit.
      y += 4;
      const hint = hintCost(world, era);
      // Priced like every buy button: the era's coin, then the amount.
      const coin = coinIcon(cat.eras[era]!.id);
      const hintLabel = hint ? t("Hint {n}", { n: hintPrice(world, era) }) : "";
      const hintW = hint ? coin.width + 3 + g.measureText(hintLabel) + 12 : 0;
      g.text(t("Recipes {n}/{m}", { n: made.length + builds.length + madeGrown.length, m: recipes.length + allBuilds.length + allGrown.length }), left + 2, top + y - this.scroll, { ...text, key: style.note, width: innerW - 4 - (hint ? hintW + 6 : 0) });
      if (hint) {
        // A hint button at the right of the heading, with its price.
        const label = hintLabel;
        const bw = hintW;
        const bx = left + innerW - bw - 1;
        const by = top + y - this.scroll - 3;
        const afford = canPay(world, hint);
        if (by > top - 14 && by < top + viewH) {
          buttonPanel(g, style, bx, by, bw, 13);
          g.sprite(coin, bx + 6, by + Math.floor((13 - coin.height) / 2), { alpha: afford ? 1 : 0.6 });
          g.text(label, bx + 6 + coin.width + 3, by + 3, { ...text, ...labelText(style), alpha: afford ? 1 : 0.6 });
          if (by >= top && by + 13 <= top + viewH) this.hintBoxes.push({ x: bx, y: by, w: bw, h: 13, era });
          if (this.pointHint && afford) pointFrame(g, bx, by, bw, 13, this.pulse);
        }
      }
      y += 12;
      const shown: Shown[] = [
        ...made.map((r) => this.itemRecipe(world, r, true)),
        ...builds.map((b) => this.made(world, b, true)),
        ...madeGrown.map((u) => this.grown(world, u, true)),
        ...hinted.map((r) => this.itemRecipe(world, r, false)),
        ...hintedBuilds.map((b) => this.made(world, b, false)),
        ...hintedGrown.map((u) => this.grown(world, u, false)),
      ];
      y = this.drawMerges(g, style, shown, left, top + y, innerW, viewH, top) - top;
    }
    return y;
  }

  private cell(g: Gfx, style: EraStyle, s: Sprite, known: boolean, x: number, y: number): void {
    g.rect(x + 1, y + 1, CELL - 2, CELL - 2, style.shadow, 0.25);
    if (known) g.sprite(s, x + 1, y + 1);
    else {
      g.sprite(s, x + 1, y + 1, { variant: "ink", alpha: 0.45 });
      g.text("?", x + CELL / 2, y + 6, { key: style.note, align: "center" });
    }
  }

  /**
   * Merges as "a + b → c" in as many columns as fit, from `y` (on screen),
   * with dividers between the columns. Returns the y below them.
   */
  private drawMerges(g: Gfx, style: EraStyle, shown: readonly Shown[], left: number, y: number, innerW: number, viewH: number, top: number): number {
    const pitch = RECIPE_W + COL_GAP;
    const cols = Math.max(1, Math.floor((innerW + COL_GAP) / pitch));
    const colX = left + Math.floor((innerW - cols * pitch + COL_GAP) / 2);
    // Dividers between the columns, as tall as the rows they part.
    const rowsH = Math.ceil(shown.length / cols) * CELL;
    const ry0 = y - this.scroll;
    if (shown.length > 1 && ry0 < top + viewH && ry0 + rowsH > top) {
      for (let c = 1; c < Math.min(cols, shown.length); c++) style.skin.rule(g, colX + c * pitch - Math.ceil(COL_GAP / 2), ry0 + 1, rowsH - 2);
    }
    shown.forEach((m, i) => {
      const rx = colX + (i % cols) * pitch;
      const ry = y + Math.floor(i / cols) * CELL - this.scroll;
      if (ry > top - CELL && ry < top + viewH) this.merge(g, style, m, rx, ry);
      this.entries.push({ x: rx, y: ry, w: RECIPE_W, h: CELL, label: m.label, subject: m.subject });
    });
    return y + rowsH + 8;
  }

  private merge(g: Gfx, style: EraStyle, m: Shown, x: number, y: number): void {
    const text = { key: style.text, shadow: style.shadow, align: "center" as const };
    this.small(g, m.a, x, y + 1);
    g.text("+", x + 20, y + 5, text);
    this.small(g, m.b, x + 24, y + 1);
    g.text("→", x + 47, y + 5, text);
    if (m.known) this.small(g, m.out, x + 55, y + 1);
    else {
      g.rect(x + 55, y + 1, 16, 16, style.shadow, 0.25);
      g.text("?", x + 63, y + 5, { key: style.note, align: "center" });
    }
  }

  /** A picture in a 16 × 16 cell: an item as it is, a bigger structure scaled down to fit. */
  private small(g: Gfx, s: Sprite, x: number, y: number): void {
    if (s.width <= 16 && s.height <= 16) return void g.sprite(s, x, y);
    const k = 16 / Math.max(s.width, s.height);
    g.sprite(s, x + Math.floor((16 - s.width * k) / 2), y + Math.floor((16 - s.height * k) / 2), { scale: k });
  }

  /** An item recipe, its result shown once made. */
  private itemRecipe(world: World, r: { a: number; b: number; out: { item: number } }, known: boolean): Shown {
    const cat = world.cat;
    const out = known ? tr(cat.name[r.out.item]!) : "?";
    return {
      a: itemSprite(cat, r.a),
      b: itemSprite(cat, r.b),
      out: itemSprite(cat, r.out.item),
      known,
      label: `${tr(cat.name[r.a]!)} + ${tr(cat.name[r.b]!)} → ${out}`,
      subject: known ? { type: "item", kind: r.out.item } : null,
    };
  }

  /** Two items merged into a structure, the structure shown once made. */
  private made(world: World, b: { a: number; b: number; out: StructureRef }, known: boolean): Shown {
    const cat = world.cat;
    const out: InfoSubject = { type: b.out.type, kind: b.out.kind };
    const name = known ? tr(cat.structure(b.out).name) : "?";
    return { a: itemSprite(cat, b.a), b: itemSprite(cat, b.b), out: infoSprite(world, out), known, label: `${tr(cat.name[b.a]!)} + ${tr(cat.name[b.b]!)} → ${name}`, subject: known ? out : null };
  }

  /** A structure grown out of another with an item, as "structure + item → structure"; its result "?" until made. */
  private grown(world: World, u: UpgradeInfo, known: boolean): Shown {
    const cat = world.cat;
    const on: InfoSubject = { type: u.on.type, kind: u.on.kind };
    const out: InfoSubject = { type: u.out.type, kind: u.out.kind };
    const name = known ? tr(cat.structure(u.out).name) : "?";
    return { a: infoSprite(world, on), b: itemSprite(cat, u.item), out: infoSprite(world, out), known, label: `${tr(cat.structure(u.on).name)} + ${tr(cat.name[u.item]!)} → ${name}`, subject: known ? out : null };
  }

  /**
   * The Structures tab: per era each structure kind with its levels, then
   * the structures grown out of another with an item (made ones shown,
   * the rest as "?"). Returns the content's height.
   */
  private drawStructures(g: Gfx, style: EraStyle, world: World, left: number, top: number, innerW: number, viewH: number): number {
    const cat = world.cat;
    const text = { key: style.text, shadow: style.shadow };
    let y = 0;
    for (let era = 0; era <= world.era; era++) {
      const kinds = structureKinds(world).filter((r) => cat.structure(r).era === era);
      const known = kinds.filter((r) => knownKind(world, r));
      const sy = top + y - this.scroll;
      const progress = `${known.length}/${kinds.length}`;
      g.text(tr(cat.eras[era]!.name), left + 2, sy + 2, { ...text, key: style.note, width: innerW - 10 - g.measureText(progress) });
      g.text(progress, left + innerW - 2, sy + 2, { ...text, key: style.note, align: "right" });
      y += 13;
      const pipsW = LEVELS * PIP;
      for (const r of kinds) {
        const ry = top + y - this.scroll;
        const seen = knownKind(world, r);
        const subject: InfoSubject = { type: r.type, kind: r.kind };
        const reach = maxLevel(world, r.type, r.kind);
        const high = highestLevel(world, r);
        if (ry > top - CELL && ry < top + viewH) {
          g.rect(left + 1, ry + 1, CELL - 2, CELL - 2, style.shadow, 0.25);
          const pic = infoSprite(world, subject);
          if (seen) this.small(g, pic, left + 1, ry + 1);
          else {
            g.sprite(pic, left + 1, ry + 1, { variant: "ink", alpha: 0.45, scale: Math.min(1, 16 / Math.max(pic.width, pic.height)) });
            g.text("?", left + CELL / 2, ry + 6, { key: style.note, align: "center" });
          }
          g.text(seen ? tr(cat.structure(r).name) : "?", left + CELL + 4, ry + 6, { ...text, width: innerW - CELL - 10 - pipsW });
          // Its levels: reached on your land filled, open now framed, opening later faint.
          const lx = left + innerW - pipsW;
          for (let l = 0; l < LEVELS; l++) {
            const px = lx + l * PIP;
            if (l <= high) g.rect(px, ry + 7, PIP - 1, 4, style.accent);
            else if (l <= reach) {
              g.rect(px, ry + 7, PIP - 1, 1, style.accent, 0.8);
              g.rect(px, ry + 10, PIP - 1, 1, style.accent, 0.8);
              g.rect(px, ry + 8, 1, 2, style.accent, 0.8);
              g.rect(px + PIP - 2, ry + 8, 1, 2, style.accent, 0.8);
            } else g.rect(px, ry + 7, PIP - 1, 4, style.shadow, 0.45);
          }
        }
        const label = !seen ? t("Not made yet") : t("{name}: levels up to {n} now", { name: tr(cat.structure(r).name), n: reach });
        this.entries.push({ x: left, y: ry, w: innerW, h: CELL, label, subject: seen ? subject : null });
        y += CELL;
      }
      // Structures grown out of others with an item.
      const grown = cat.upgrades.filter((u) => u.era === era);
      if (grown.length > 0) {
        y += 4;
        const done = grown.filter((u) => world.built.has(structureKey(cat, u.out)));
        g.text(t("Grown from another {n}/{m}", { n: done.length, m: grown.length }), left + 2, top + y - this.scroll, { ...text, key: style.note, width: innerW - 4 });
        y += 12;
        const shown: Shown[] = done.map((u) => this.grown(world, u, true));
        y = this.drawMerges(g, style, shown, left, top + y, innerW, viewH, top) - top;
      } else y += 4;
    }
    return y;
  }
}

/** Every structure kind: spawners, machines, containers, in catalog order. */
function structureKinds(w: World): StructureRef[] {
  const out: StructureRef[] = [];
  const add = (type: StructureType, n: number) => {
    for (let kind = 0; kind < n; kind++) out.push({ type, kind });
  };
  add("spawner", w.cat.spawners.length);
  add("machine", w.cat.machines.length);
  add("container", w.cat.containers.length);
  return out;
}

/** The structures of a kind on your land. */
function onLand(w: World, r: StructureRef): readonly { readonly level: number }[] {
  if (r.type === "spawner") return w.spawners.filter((s) => s.kind === r.kind);
  if (r.type === "machine") return w.machines.filter((m) => m.kind === r.kind);
  return w.containers.filter((c) => c.kind === r.kind);
}

/** Whether the player knows a structure kind: they have made one, or have one on their land. */
function knownKind(w: World, r: StructureRef): boolean {
  return w.built.has(structureKey(w.cat, r)) || onLand(w, r).length > 0;
}

/** The highest level of a kind on your land, or -1 for none. */
function highestLevel(w: World, r: StructureRef): number {
  return onLand(w, r).reduce((m, s) => Math.max(m, s.level), -1);
}
