// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// What a guide lesson's card says (see game/guide.ts): its title and a few
// terse lines, in the info card's style: one fact per line, "Label: value".
// Worked out from the content, so it is tested without drawing. The card
// lies over the land while the world runs on behind it; "Show me" shuts
// it and starts the lesson's pointer, OK just shuts it.

import { COPY, coinIcon } from "../art/icons.ts";
import { containerSprite, itemSprite, machineSprite, platformSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import type { Sprite } from "../engine/sprites.ts";
import type { Lesson } from "../game/guide.ts";
import { burns, machineCost, type Cost } from "../game/rules.ts";
import type { World } from "../game/world.ts";
import { floorTiles } from "./ground.ts";
import { linkLine, needs, planUse, recipeLine, type InfoText } from "./info.ts";
import type { Overlay } from "./overlay.ts";
import { cardPanel, type EraStyle } from "./style.ts";
import { BUTTON_H, ButtonPress, fitSprite, inside, labelButton, labelWidth, slot, wrap, type Hit } from "./widgets.ts";

/** A cost as "4 bars" or "4 bars + 1 × timber beam". */
function costText(w: World, c: Cost): string {
  const money = c.money.flatMap((m, era) => (m > 0 ? [`${m} ${tr(w.cat.eras[era]!.currency)}`] : []));
  const items = c.items.map((i) => (i.count > 1 ? `${i.count} × ${tr(w.cat.name[i.item]!)}` : tr(w.cat.name[i.item]!)));
  return [...money, ...items].join(" + ");
}

/** An item's name once seen, else "?". */
function seen(w: World, item: number): string {
  return w.discovered[item] === 1 ? tr(w.cat.name[item]!) : "?";
}

/** Names of the energy store kinds that burn an item, as "Camp" or "Camp, Hearth". */
function storeNames(w: World, item: number): string {
  return w.cat.machines.flatMap((k, i) => (k.store > 0 && burns(w.cat, i, item) ? [tr(k.name)] : [])).join(", ");
}

/** What a lesson's card says. */
export function lessonText(w: World, l: Lesson): InfoText {
  const cat = w.cat;
  switch (l.type) {
    case "era": {
      const e = cat.eras[l.era]!;
      const lines = [t("Currency: {currency}", { currency: tr(e.currency) })];
      if (l.era === 0) lines.push(t("Tap a glowing spawner for an item"), t("Merge: drag an item onto an equal one"));
      else lines.push(t("Tap the glowing spawners"), t("New land: the next ring of plots"));
      return { title: tr(e.name), lines };
    }
    case "land":
      return { title: t("Land"), lines: [t("Buy: tap a plot next to your land"), t("Glowing plots: you can pay for them")] };
    case "plan": {
      const use = planUse(cat, l.item);
      return { title: tr(cat.name[l.item]!), lines: use ? [use] : [] };
    }
    case "structure": {
      if (l.ref.type === "container") {
        const k = cat.containers[l.ref.kind]!;
        return { title: tr(k.name), lines: [k.kinds > 1 ? t("Holds: {n} each of {kinds} items", { n: k.capacity, kinds: k.kinds }) : t("Holds: {n} of one item", { n: k.capacity }), t("Fill: drop items on it"), t("Filled and emptied by machines next to it")] };
      }
      const k = cat.machines[l.ref.kind]!;
      const lines: string[] = [];
      if (k.battery) {
        lines.push(t("Stores: {n} energy", { n: k.store }), t("Fills with: spare energy on the grid"), linkLine(k.link));
      } else if (k.store > 0) {
        lines.push(t("Set: drop fuel on it"), k.reach > 0 ? t("Gives energy to: {n} tiles around", { n: k.reach }) : t("Gives energy to: 4 sides"));
        if (k.link > 0) lines.push(linkLine(k.link));
      } else if (k.arm > 0) {
        lines.push(t("Set: drop an item on it (used up)"), k.far ? t("Place: tap where to put it, anywhere on your land") : t("Place: tap where to put it, {n} tiles around", { n: k.arm }), t("From: containers and land, {n} tiles around", { n: k.arm }), needs(w, l.ref.kind));
      } else if (k.makes) {
        lines.push(t("Set: drop an item on it (used up)"));
        if (k.makes === "level" && k.steps > 1) lines.push(t("Makes: any chain item from level {n}", { n: k.steps }), needs(w, l.ref.kind, [t("{n} of {steps} levels below", { n: 2 ** k.steps, steps: k.steps })]));
        else if (k.makes === "level") lines.push(t("Makes: any chain item above level 0"), needs(w, l.ref.kind, [t("2 of the level below")]));
        else lines.push(t("Makes: an item from a recipe you merged by hand"), needs(w, l.ref.kind, [k.basic ? t("level 0 items, merged up inside") : t("that recipe's 2 items")]));
      } else {
        lines.push(k.inputs.length > 0 ? recipeLine(w, k.inputs, k.counts, k.output) : t("Makes: {out}", { out: seen(w, k.output) }), needs(w, l.ref.kind));
      }
      if (k.store === 0 && k.arm === 0) lines.push(t("In and out: 4 sides"));
      return { title: tr(k.name), lines };
    }
    case "fuel": {
      const lines = cat.eras[l.era]!.fuel!.map((f) => {
        const first = cat.itemId(`${f.chain}:0`)!;
        return t("{item}: {n} energy", { item: seen(w, first), n: w.fuelEnergy(first) });
      });
      lines.push(t("Drop it on: {store}", { store: storeNames(w, cat.itemId(`${cat.eras[l.era]!.fuel![0]!.chain}:0`)!) }));
      return { title: t("Fuel"), lines };
    }
    case "foundation": {
      const f = cat.foundation[l.era]!;
      const e = cat.eras[l.era]!;
      return {
        title: tr(e.foundation!.name),
        lines: [t("Buy: build menu, {cost} a tile", { cost: `${f.price} ${tr(e.currency)}` }), t("For: {era} machines", { era: tr(e.name) })],
      };
    }
    case "buy": {
      const k = cat.machines[l.kind]!;
      const lines = [t("Buy: build menu, {cost}", { cost: costText(w, machineCost(w, l.kind)) })];
      if (k.pole) lines.push(linkLine(k.link), t("Gives the grid's energy to: {n} tiles around", { n: k.reach }));
      else if (k.tube > 0) lines.push(t("Carries: 1 item to its other end, up to {n} tiles ahead", { n: k.tube }), t("Passes: under anything in between"));
      else if (k.sort) lines.push(t("Set: drop an item on it (used up)"), t("Sorts: that item ahead, the rest left and right"));
      else if (k.cross) lines.push(t("Crosses: 2 belts without mixing"), t("Place it: on your land or on a belt"));
      else if (k.split) lines.push(t("Splits: ahead, left, right in turn"), t("Turn: tap it, then Turn"));
      else if (k.belt) lines.push(t("Carries: 1 item to the tile ahead"), t("Turn: tap it, then Turn"));
      lines.push(needs(w, l.kind));
      return { title: tr(k.name), lines };
    }
    case "copy":
      return { title: t("Copy"), lines: [t("Copy: build menu, drag over a section"), t("Belts and poles: bought again"), t("Machines: leave an outline"), t("Outline: put such a machine on it, it takes over the settings")] };
    case "levels":
      return { title: t("Levels"), lines: [t("Merge 2 equal structures: 1 level up"), t("Each level: faster or better")] };
    case "hints":
      return { title: t("Hints"), lines: [t("Buy: Journal, one recipe at a time"), t("Shows a recipe you haven't made")] };
  }
}

/** A lesson's picture: what it is about; four tiles of a foundation; none for land, levels and hints. */
function lessonSprites(w: World, l: Lesson): readonly Sprite[] {
  const cat = w.cat;
  switch (l.type) {
    case "era":
      return [coinIcon(cat.eras[l.era]!.id)];
    case "plan":
      return [itemSprite(cat, l.item)];
    case "structure":
      return [l.ref.type === "container" ? containerSprite(cat, l.ref.kind) : (machineSprite(cat, l.ref.kind) ?? platformSprite())];
    case "buy":
      return [machineSprite(cat, l.kind) ?? platformSprite()];
    case "fuel":
      return [itemSprite(cat, cat.itemId(`${cat.eras[l.era]!.fuel![0]!.chain}:0`)!)];
    case "copy":
      return [COPY];
    case "foundation":
      return floorTiles(cat.eras[l.era]!.id);
    default:
      return [];
  }
}

const PICTURE = 36;
const LINE = 10;
const PAD = 7;

/** What the card's buttons do; the scene supplies them. */
export interface LessonActions {
  /** Shut the card and point at what the lesson is about. */
  show(l: Lesson): void;
  /** A button pressed: its click. */
  click(): void;
}

export class LessonCard implements Overlay {
  /** The lesson shown; null while shut. */
  lesson: Lesson | null = null;
  /** Whether it has something to point at: then it offers "Show me". */
  points = false;
  readonly modal = true;
  readonly reveal = new Reveal();
  private readonly press = new ButtonPress<Hit>();
  private hits: Hit[] = [];
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private readonly actions: LessonActions;

  constructor(actions: LessonActions) {
    this.actions = actions;
  }

  get open(): boolean {
    return this.lesson !== null;
  }

  get busy(): boolean {
    return this.reveal.busy;
  }

  show(l: Lesson, points: boolean): void {
    this.lesson = l;
    this.points = points;
  }

  /** A press: on a button it fires on letting go; elsewhere it does nothing, so the card isn't shut by a stray tap before it is read. */
  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    this.press.press(this.hits, p);
    return true;
  }

  pointerMove(_p: PointerAt): void {}

  pointerUp(p: PointerAt): void {
    const b = this.press.release(p);
    if (b) {
      this.actions.click();
      b.run();
    }
  }

  pointerCancel(): void {
    this.press.cancel();
  }

  wheel(): boolean {
    return this.open;
  }

  back(): boolean {
    if (!this.open) return false;
    this.lesson = null;
    return true;
  }

  update(dt: number): void {
    this.reveal.follow(this.open, dt);
  }

  draw(g: Gfx, style: EraStyle, w: World): void {
    this.hits = [];
    const l = this.lesson;
    if (!l) return;
    const text = lessonText(w, l);
    const pics = lessonSprites(w, l);
    const cw = Math.min(g.width - 16, 200);
    const textW = cw - 2 * PAD;
    const lines = text.lines.flatMap((x) => wrap(g, x, textW, undefined, 4));
    const pic = pics.length > 0 ? PICTURE : 0;
    const head = PAD + Math.max(pic, 2 * LINE) + 6;
    const ch = head + lines.length * LINE + 6 + BUTTON_H + PAD;
    const x = Math.floor((g.width - cw) / 2);
    const y = Math.max(20, Math.floor((g.height - ch) / 2));
    this.box = { x, y, w: cw, h: ch };
    g.cover(style.shadow, 0.35);
    cardPanel(g, style, x, y, cw, ch);
    let tx = x + PAD;
    if (pic) {
      slot(g, style, x + PAD, y + PAD, PICTURE, PICTURE);
      if (pics.length === 1) fitSprite(g, pics[0]!, x + PAD + 2, y + PAD + 2, PICTURE - 4, PICTURE - 4, 2);
      else for (let i = 0; i < 4; i++) g.sprite(pics[i % pics.length]!, x + PAD + 2 + (i % 2) * 16, y + PAD + 2 + Math.floor(i / 2) * 16);
      tx += PICTURE + 6;
    }
    const titleW = x + cw - PAD - tx;
    const title = wrap(g, text.title, titleW, undefined, 2);
    const ty = y + PAD + Math.max(0, Math.floor((Math.max(pic, 2 * LINE) - title.length * LINE) / 2));
    title.forEach((line, i) => g.text(line, tx, ty + i * LINE, { key: style.text, shadow: style.shadow, width: titleW }));
    lines.forEach((line, i) => g.text(line, x + PAD, y + head + i * LINE, { key: style.note, shadow: style.shadow, width: textW }));
    const by = y + ch - PAD - BUTTON_H;
    const ok = t("OK");
    const right = x + cw - PAD;
    const shut = () => (this.lesson = null);
    labelButton(g, style, ok, right, by, this.hits, shut);
    if (this.points) {
      const label = t("Show me");
      labelButton(g, style, label, right - labelWidth(g, ok) - 4, by, this.hits, () => {
        this.lesson = null;
        this.actions.show(l);
      });
    }
  }

  /** Whether a point lies on the card, as last drawn. */
  contains(p: { x: number; y: number }): boolean {
    return this.open && inside(this.box, p);
  }
}
