// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The build drawer: what the player may buy, in sections (spawners,
// machines, storage) under tabs, by default only the current era's,
// as cards with the structure, its name, what it makes and its price. It
// opens behind the hammer button and covers the screen below the top bar,
// rising from the bottom. Cards scroll when they don't all fit. Each card's Buy button hands the entry to the scene, which puts
// the structure on free land and selects it, to be dragged where wanted.

import { containerSprite, itemSprite, machineSprite, platformSprite, spawnerSprite } from "../art/index.ts";
import { coinIcon } from "../art/icons.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import { ListPress, Scroller } from "../engine/scroller.ts";
import type { ItemCost } from "../game/catalog.ts";
import { buyableCost, canPay, containerUnlocked, foundationCost, foundationEra, itemsHeld, machineUnlocked, spawnerPlaced, spawnerUnlocked, type Buyable } from "../game/rules.ts";
import type { World } from "../game/world.ts";
import { floorTiles } from "./ground.ts";
import { framePanel, type EraStyle } from "./style.ts";
import type { Overlay } from "./overlay.ts";
import { BUTTON_H, CLOSE_SIZE, INFO_SIZE, TAB_H, infoButton, closeButton, hitAt, inside, fitSprite, itemCost, labelButton, labelWidth, price, slot, tabs, textLines, tickBox, tickBoxWidth, wrap, type CostItem, type Hit } from "./widgets.ts";

/** Something the drawer offers: a structure, or an era's foundation (laid tile by tile, see the scene's laying mode). */
export type BuildEntry = Buyable | { readonly type: "foundation"; readonly era: number };

/** The drawer's sections, one per tab, by what they hold. */
export const SECTIONS: readonly Buyable["type"][] = ["spawner", "machine", "container"];

/** The section an entry shows in: a foundation with the machines that stand on it. */
function sectionOf(e: BuildEntry): Buyable["type"] {
  return e.type === "foundation" ? "machine" : e.type;
}

/** What the drawer's buttons do; the scene supplies them. */
export interface DrawerActions {
  close(): void;
  buy(entry: BuildEntry): void;
  /** Opens the info card about a structure's kind. */
  info(entry: Buyable): void;
}

const CARD_W = 54;
const CARD_H = 108;
const GAP = 3;
const HEADER = 24;

export class BuildDrawer implements Overlay {
  open = false;
  /** It covers the map, which takes no input while it is open. */
  readonly modal = true;
  readonly scroller = new Scroller();
  private readonly list = new ListPress(this.scroller);
  /** Sliding in and out. */
  readonly reveal = new Reveal();
  /** Where the drawer is on screen, set by layout(). */
  x = 0;
  y = 0;
  w = 0;
  h = 0;
  /** Everything that may be bought now, in every section and era. */
  private all: BuildEntry[] = [];
  /** What the open section shows. */
  private entries: BuildEntry[] = [];
  /** The section shown; kept between openings. */
  section: Buyable["type"] = "spawner";
  /** Only the current era's entries are shown. */
  eraOnly = true;
  /** Height of the tabs and tick box below the header, from the last draw. */
  private controlsH = 2 * (TAB_H + 3);
  private cols = 1;
  private contentH = 0;
  private hits: Hit[] = [];

  /** What may be bought now: every unlocked spawner (bought ones before start ones), the current foundation, every machine, then container, in content order. */
  static entries(w: World): BuildEntry[] {
    const out: BuildEntry[] = [];
    const floor = foundationEra(w);
    for (const start of [false, true]) {
      for (let k = 0; k < w.cat.spawners.length; k++) if (w.cat.spawners[k]!.start === start && (start || !w.cat.spawners[k]!.made) && spawnerUnlocked(w, k)) out.push({ type: "spawner", kind: k });
    }
    if (floor >= 0) out.push({ type: "foundation", era: floor });
    // Structures made by merging aren't bought.
    for (let k = 0; k < w.cat.machines.length; k++) if (!w.cat.machines[k]!.made && machineUnlocked(w, k)) out.push({ type: "machine", kind: k });
    for (let k = 0; k < w.cat.containers.length; k++) if (!w.cat.containers[k]!.made && containerUnlocked(w, k)) out.push({ type: "container", kind: k });
    return out;
  }

  /** Places the drawer on a screen of the given logical size, below a top bar of `top` pixels. */
  layout(w: World, width: number, height: number, top: number): void {
    this.all = BuildDrawer.entries(w);
    this.entries = this.shown(w);
    // The whole screen below the top bar, so the money stays in sight.
    this.cols = Math.max(1, Math.floor((width - 4 - GAP) / (CARD_W + GAP)));
    this.x = 0;
    this.y = top;
    this.w = width;
    this.h = height - top;
    this.contentH = Math.ceil(this.entries.length / this.cols) * (CARD_H + GAP) + GAP;
    this.scroller.setRange(this.contentH, this.viewH());
  }

  /** What the open section shows now (see layout). */
  get cards(): readonly BuildEntry[] {
    return this.entries;
  }

  /** The open section's entries: of the current era only, while that is ticked. */
  private shown(w: World): BuildEntry[] {
    return this.all.filter((e) => sectionOf(e) === this.section && (!this.eraOnly || this.era(w, e) === w.era));
  }

  /** Height of the scrolling cards. */
  private viewH(): number {
    return this.h - HEADER - this.controlsH - 5;
  }

  /** Turns to a section, at the top of its list. */
  private showSection(w: World, section: Buyable["type"]): void {
    if (section === this.section) return;
    this.section = section;
    this.refilter(w);
  }

  private refilter(w: World): void {
    this.entries = this.shown(w);
    this.contentH = Math.ceil(this.entries.length / this.cols) * (CARD_H + GAP) + GAP;
    this.scroller.setRange(this.contentH, this.viewH());
    this.scroller.reset();
  }

  /** Whether there is anything to build at all (the hammer button shows only then). */
  get any(): boolean {
    return this.all.length > 0;
  }

  contains(p: PointerAt): boolean {
    return this.open && inside(this, p);
  }

  /** A press on the drawer: a drag scrolls it; a tap presses a button there on letting go, so a scroll that starts on a button doesn't press it. */
  pointerDown(p: PointerAt): boolean {
    if (!this.contains(p)) return false;
    this.list.down(p);
    return true;
  }

  pointerMove(p: PointerAt): void {
    this.list.move(p);
  }

  pointerUp(p: PointerAt): void {
    if (this.list.up()) hitAt(this.hits, p)?.run();
  }

  pointerCancel(): void {
    this.list.cancel();
  }

  wheel(x: number, y: number, steps: number): boolean {
    if (!this.contains({ x, y, dx: 0, dy: 0 })) return false;
    this.scroller.wheel(steps);
    return true;
  }

  back(): boolean {
    if (!this.open) return false;
    this.open = false;
    return true;
  }

  /** Moves a glide and the sliding in or out on. */
  update(dt: number): void {
    this.scroller.update(dt);
    this.reveal.follow(this.open, dt);
  }

  /** Whether the cards glide or the drawer slides. */
  get busy(): boolean {
    return this.scroller.busy || this.reveal.busy;
  }

  /** How far the cards are scrolled, in whole pixels. */
  get scroll(): number {
    return Math.round(this.scroller.pos);
  }

  /** Top-left of the card grid on screen (before scrolling), centred in the drawer. */
  private grid(): { left: number; top: number } {
    const gridW = this.cols * CARD_W + (this.cols - 1) * GAP;
    return { left: this.x + Math.floor((this.w - gridW) / 2), top: this.y + HEADER + this.controlsH };
  }

  draw(g: Gfx, style: EraStyle, w: World, actions: DrawerActions): void {
    this.hits = [];
    const r = this.reveal;
    if (!r.visible) return;
    // Slides out from the bottom edge (the right edge in landscape), and back in as it shuts.
    const away = 1 - r.amount();
    g.layer(0, away * this.h, 1, () => this.drawCards(g, style, w, actions));
    if (!this.open) this.hits = [];
  }

  private drawCards(g: Gfx, style: EraStyle, w: World, actions: DrawerActions): void {
    const text = { key: style.text, shadow: style.shadow };
    framePanel(g, style, this.x - 1, this.y, this.w + 2, this.h + 1);
    g.text(t("Build"), this.x + 7, this.y + 7, { ...text, width: this.w - 7 - CLOSE_SIZE - 8 });
    closeButton(g, style, this.x + this.w - 4, this.y + 3, this.hits, actions.close);
    style.skin.divider(g, this.x + Math.floor(this.w / 2), this.y + HEADER - 5, this.w - 2 * (CLOSE_SIZE + 8));
    // Tabs, then the era tick box: beside them when it fits, else below.
    const cx = this.x + 6;
    const cw = this.w - 12;
    const labels = [t("Spawners"), t("Machines"), t("Storage")];
    let ch = tabs(g, style, labels, SECTIONS.indexOf(this.section), cx, this.y + HEADER, cw, this.hits, (i) => this.showSection(w, SECTIONS[i]!));
    const tick = t("Current era only");
    const lastRow = this.lastTabRight(g, labels, cx, cw);
    const beside = ch === TAB_H && lastRow + 8 + tickBoxWidth(g, tick) <= cx + cw;
    const ty = beside ? this.y + HEADER : this.y + HEADER + ch + 3;
    tickBox(g, style, tick, this.eraOnly, beside ? cx + cw - tickBoxWidth(g, tick) : cx, ty, this.hits, () => {
      this.eraOnly = !this.eraOnly;
      this.refilter(w);
    });
    if (!beside) ch += TAB_H + 3;
    const controlsH = ch + 4;
    if (controlsH !== this.controlsH) {
      this.controlsH = controlsH;
      this.scroller.setRange(this.contentH, this.viewH());
    }
    const { left, top } = this.grid();
    if (this.entries.length === 0) {
      textLines(g, t("Nothing to build here yet"), this.x + Math.floor(this.w / 2), top + 12, this.w - 12, { ...text, align: "center", alpha: 0.7 });
    }
    const viewBottom = this.y + this.h - 5;
    g.clip(this.x + 2, top, this.w - 4, viewBottom - top, () => {
      this.entries.forEach((e, i) => {
        const cx = left + (i % this.cols) * (CARD_W + GAP);
        const cy = top + Math.floor(i / this.cols) * (CARD_H + GAP) + GAP - this.scroll;
        if (cy + CARD_H < top || cy > this.y + this.h) return;
        this.card(g, style, w, e, cx, cy, coinIcon(w.cat.eras[this.era(w, e)]!.id), top, viewBottom, actions);
      });
    });
    // A hint of more below: a soft shade at the bottom edge while it scrolls.
    if (this.scroll < this.contentH - this.viewH() - 1) g.rect(this.x + 3, this.y + this.h - 8, this.w - 6, 3, "0", 0.25);
  }

  /** Right edge of the tabs' last row, laid out as tabs() does. */
  private lastTabRight(g: Gfx, labels: readonly string[], x: number, width: number): number {
    let tx = x;
    for (const label of labels) {
      const tw = g.measureText(label) + 12;
      if (tx > x && tx + tw > x + width) tx = x;
      tx += tw + 3;
    }
    return tx - 3;
  }

  private era(w: World, e: BuildEntry): number {
    if (e.type === "foundation") return e.era;
    return e.type === "spawner" ? w.cat.spawners[e.kind]!.era : e.type === "machine" ? w.cat.machines[e.kind]!.era : w.cat.containers[e.kind]!.era;
  }

  /** One card; its Buy button reacts only while wholly in view (between `top` and `bottom`), so a half-hidden one is never pressed by mistake. */
  private card(g: Gfx, style: EraStyle, w: World, e: BuildEntry, x: number, y: number, coin: ReturnType<typeof coinIcon>, top: number, bottom: number, actions: DrawerActions): void {
    if (e.type === "foundation") return this.floorCard(g, style, w, e, x, y, coin, top, bottom, actions);
    const cat = w.cat;
    const machine = e.type === "machine" ? cat.machines[e.kind]! : null;
    const c = buyableCost(w, e);
    const era = this.era(w, e);
    const cost = c.money[era]!;
    const items = c.items;
    const spawner = e.type === "spawner" ? cat.spawners[e.kind]! : null;
    // A start spawner is free, and only one may be on the map.
    const placed = e.type === "spawner" && spawnerPlaced(w, e.kind);
    const afford = canPay(w, c) && !placed;
    const name = tr(spawner ? spawner.name : machine ? machine.name : cat.containers[e.kind]!.name);
    g.panel(x, y, CARD_W, CARD_H, style.panel, "raised");
    const sx = x + Math.floor((CARD_W - 36) / 2);
    slot(g, style, sx, y + 3, 36, 36);
    const sprite = spawner ? (spawnerSprite(cat, e.kind) ?? platformSprite()) : machine ? (machineSprite(cat, e.kind) ?? platformSprite()) : containerSprite(cat, e.kind);
    fitSprite(g, sprite, sx + 2, y + 5, 32, 32, 2, afford ? 1 : 0.5);
    // What a machine makes, in the slot's corner.
    if (machine && machine.output >= 0) g.sprite(itemSprite(cat, machine.output), sx + 19, y + 21, { alpha: afford ? 1 : 0.6 });
    // More about it, in the card's top-right corner.
    const info: Hit[] = [];
    infoButton(g, style, x + CARD_W - INFO_SIZE - 2, y + 2, info, () => actions.info(e));
    if (y + 2 >= top && y + 2 + INFO_SIZE <= bottom) this.hits.push(...info);
    const room = CARD_W - 6;
    const one = wrap(g, name, room).length === 1;
    textLines(g, name, x + CARD_W / 2, y + 42 + (one ? 5 : 0), room, { key: style.text, shadow: style.shadow, align: "center" });
    // A start spawner says where it is instead of a price: two lines if need be (it costs no items to fill the second).
    if (spawner?.start) textLines(g, placed ? t("On your land") : t("Free"), x + CARD_W / 2, y + 64, room, { key: style.text, shadow: style.shadow, align: "center" });
    else price(g, style, coin, cost, x + CARD_W / 2, y + 64, w.currencies[era]! >= cost, undefined, "center");
    if (items.length > 0) itemCost(g, style, costItems(w, items), x + CARD_W / 2, y + 74, "center");
    // A start spawner on the map has nothing to press.
    if (placed) return;
    // Buy: dimmed when it can't be paid for, but it still reacts, to say why.
    const label = spawner?.start ? t("Place") : t("Buy");
    const by = y + CARD_H - BUTTON_H - 3;
    const hits: Hit[] = [];
    labelButton(g, style, label, x + Math.floor((CARD_W + labelWidth(g, label)) / 2), by, hits, () => actions.buy(e), { dim: !afford });
    if (by >= top && by + BUTTON_H <= bottom) this.hits.push(...hits);
  }

  /** A foundation's card: a patch of it, its name, what one tile costs; Buy starts laying it. */
  private floorCard(g: Gfx, style: EraStyle, w: World, e: { readonly era: number }, x: number, y: number, coin: ReturnType<typeof coinIcon>, top: number, bottom: number, actions: DrawerActions): void {
    const cost = foundationCost(w, e.era);
    const afford = canPay(w, cost);
    g.panel(x, y, CARD_W, CARD_H, style.panel, "raised");
    const sx = x + Math.floor((CARD_W - 36) / 2);
    slot(g, style, sx, y + 3, 36, 36);
    const tiles = floorTiles(w.cat.eras[e.era]!.id);
    for (let i = 0; i < 4; i++) g.sprite(tiles[i % tiles.length]!, sx + 2 + (i % 2) * 16, y + 5 + Math.floor(i / 2) * 16, { alpha: afford ? 1 : 0.5 });
    const room = CARD_W - 6;
    const name = tr(w.cat.eras[e.era]!.foundation!.name);
    const one = wrap(g, name, room).length === 1;
    textLines(g, name, x + CARD_W / 2, y + 42 + (one ? 5 : 0), room, { key: style.text, shadow: style.shadow, align: "center" });
    textLines(g, t("Per tile"), x + CARD_W / 2, y + 64, room, { key: style.text, shadow: style.shadow, align: "center" });
    const each = cost.money[e.era]!;
    price(g, style, coin, each, x + CARD_W / 2, y + 74, w.currencies[e.era]! >= each, undefined, "center");
    const label = t("Buy");
    const by = y + CARD_H - BUTTON_H - 3;
    const hits: Hit[] = [];
    labelButton(g, style, label, x + Math.floor((CARD_W + labelWidth(g, label)) / 2), by, hits, () => actions.buy(e as BuildEntry), { dim: !afford });
    if (by >= top && by + BUTTON_H <= bottom) this.hits.push(...hits);
  }
}

/** An item cost as pictures for itemCost(), each marked by whether the player has enough. */
export function costItems(w: World, cost: readonly ItemCost[]): CostItem[] {
  return cost.map((c) => ({ sprite: itemSprite(w.cat, c.item), count: c.count, ok: itemsHeld(w, c.item) >= c.count }));
}
