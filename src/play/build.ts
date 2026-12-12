// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The build drawer: what the player may buy (spawners, machines, then
// containers),
// as cards with the structure, its name, what it makes and its price. It
// stays out of the way behind the hammer button and opens from the bottom
// in portrait, from the right in landscape. Cards scroll when they don't
// all fit. Each card's Buy button hands the entry to the scene, which puts
// the structure on free land and selects it, to be dragged where wanted.

import { containerSprite, itemSprite, machineSprite, platformSprite, spawnerSprite } from "../art/index.ts";
import { coinIcon } from "../art/icons.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import { ListPress, Scroller } from "../engine/scroller.ts";
import type { ItemCost } from "../game/catalog.ts";
import { buyableCost, canPay, containerUnlocked, itemsHeld, machineUnlocked, spawnerPlaced, spawnerUnlocked, type Buyable } from "../game/rules.ts";
import type { World } from "../game/world.ts";
import { framePanel, type EraStyle } from "./style.ts";
import type { Overlay } from "./overlay.ts";
import { BUTTON_H, CLOSE_SIZE, closeButton, hitAt, inside, fitSprite, itemCost, labelButton, labelWidth, price, slot, wrap, type CostItem, type Hit } from "./widgets.ts";

/** Something the drawer offers. */
export type BuildEntry = Buyable;

/** What the drawer's buttons do; the scene supplies them. */
export interface DrawerActions {
  close(): void;
  buy(entry: BuildEntry): void;
}

const CARD_W = 54;
const CARD_H = 108;
const GAP = 3;
const HEADER = 24;
/** Share of the screen the drawer may cover in portrait. */
const MAX_SHARE = 0.62;

export class BuildDrawer implements Overlay {
  open = false;
  /** The map beside it stays in play. */
  readonly modal = false;
  readonly scroller = new Scroller();
  private readonly list = new ListPress(this.scroller);
  /** Sliding in and out. */
  readonly reveal = new Reveal();
  vertical = false;
  /** Where the drawer is on screen, set by layout(). */
  x = 0;
  y = 0;
  w = 0;
  h = 0;
  private entries: BuildEntry[] = [];
  private cols = 1;
  private contentH = 0;
  private hits: Hit[] = [];

  /** What may be bought now: every unlocked spawner (bought ones before start ones), machine, then container, in content order. */
  static entries(w: World): BuildEntry[] {
    const out: BuildEntry[] = [];
    for (const start of [false, true]) {
      for (let k = 0; k < w.cat.spawners.length; k++) if (w.cat.spawners[k]!.start === start && spawnerUnlocked(w, k)) out.push({ type: "spawner", kind: k });
    }
    for (let k = 0; k < w.cat.machines.length; k++) if (machineUnlocked(w, k)) out.push({ type: "machine", kind: k });
    for (let k = 0; k < w.cat.containers.length; k++) if (containerUnlocked(w, k)) out.push({ type: "container", kind: k });
    return out;
  }

  /** Places the drawer on a screen of the given logical size, below a top bar of `top` pixels. */
  layout(w: World, width: number, height: number, top: number): void {
    this.entries = BuildDrawer.entries(w);
    this.vertical = width > height;
    if (this.vertical) {
      this.cols = 2;
      this.w = this.cols * CARD_W + (this.cols + 1) * GAP + 4;
      this.x = width - this.w;
      this.y = top;
      this.h = height - top;
    } else {
      this.cols = Math.max(1, Math.floor((width - 4 - GAP) / (CARD_W + GAP)));
      this.w = width;
      this.x = 0;
      const rows = Math.ceil(this.entries.length / this.cols);
      const want = HEADER + rows * (CARD_H + GAP) + GAP + 3;
      this.h = Math.min(want, Math.floor((height - top) * MAX_SHARE));
      this.y = height - this.h;
    }
    this.contentH = Math.ceil(this.entries.length / this.cols) * (CARD_H + GAP) + GAP;
    this.scroller.setRange(this.contentH, this.h - HEADER - 5);
  }

  /** Whether there is anything to build at all (the hammer button shows only then). */
  get any(): boolean {
    return this.entries.length > 0;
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
    return { left: this.x + Math.floor((this.w - gridW) / 2), top: this.y + HEADER };
  }

  draw(g: Gfx, style: EraStyle, w: World, actions: DrawerActions): void {
    this.hits = [];
    const r = this.reveal;
    if (!r.visible) return;
    // Slides out from the bottom edge (the right edge in landscape), and back in as it shuts.
    const away = 1 - r.amount();
    g.layer(this.vertical ? away * this.w : 0, this.vertical ? 0 : away * this.h, 1, () => this.drawCards(g, style, w, actions));
    if (!this.open) this.hits = [];
  }

  private drawCards(g: Gfx, style: EraStyle, w: World, actions: DrawerActions): void {
    const text = { key: style.text, shadow: style.shadow };
    framePanel(g, style, this.x - (this.vertical ? 0 : 1), this.y, this.w + (this.vertical ? 1 : 2), this.h + 1);
    g.text(t("Build"), this.x + 7, this.y + 7, text);
    closeButton(g, style, this.x + this.w - 4, this.y + 3, this.hits, actions.close);
    style.skin.divider(g, this.x + Math.floor(this.w / 2), this.y + HEADER - 5, this.w - 2 * (CLOSE_SIZE + 8));
    const { left, top } = this.grid();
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
    if (this.scroll < this.contentH - (this.h - HEADER - 5) - 1) g.rect(this.x + 3, this.y + this.h - 8, this.w - 6, 3, "0", 0.25);
  }

  private era(w: World, e: BuildEntry): number {
    return e.type === "spawner" ? w.cat.spawners[e.kind]!.era : e.type === "machine" ? w.cat.machines[e.kind]!.era : w.cat.containers[e.kind]!.era;
  }

  /** One card; its Buy button reacts only while wholly in view (between `top` and `bottom`), so a half-hidden one is never pressed by mistake. */
  private card(g: Gfx, style: EraStyle, w: World, e: BuildEntry, x: number, y: number, coin: ReturnType<typeof coinIcon>, top: number, bottom: number, actions: DrawerActions): void {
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
    const lines = wrap(g, name, CARD_W - 6);
    lines.forEach((line, i) => g.text(line, x + CARD_W / 2, y + 42 + i * 10 + (lines.length === 1 ? 5 : 0), { key: style.text, shadow: style.shadow, align: "center" }));
    if (spawner?.start) g.text(placed ? t("On the map") : t("Free"), x + CARD_W / 2, y + 64, { key: style.text, shadow: style.shadow, align: "center" });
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
}

/** An item cost as pictures for itemCost(), each marked by whether the player has enough. */
export function costItems(w: World, cost: readonly ItemCost[]): CostItem[] {
  return cost.map((c) => ({ sprite: itemSprite(w.cat, c.item), count: c.count, ok: itemsHeld(w, c.item) >= c.count }));
}
