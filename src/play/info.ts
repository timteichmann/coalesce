// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The info card: everything worth knowing about an item, or a kind of
// spawner, machine or container, opened with the small "i" button on build
// drawer cards and in the info panel's picture. What it says comes from
// infoText(), plain lines worked out from the rules, so it is tested
// without drawing. It shows only what the player has found: items not yet
// seen are "?", and recipes only once made or hinted.

import { containerSprite, itemSprite, machineSprite, platformSprite, spawnerSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import { ListPress, Scroller } from "../engine/scroller.ts";
import type { Sprite } from "../engine/sprites.ts";
import { TICKS_PER_SECOND, type Catalog, type StructureRef } from "../game/catalog.ts";
import { LEVELS } from "../game/content.ts";
import { BOOST, maxLevel, salePrice, spawnerUnlocked, machineUnlocked } from "../game/rules.ts";
import { LEVEL_DOUBLE, LEVEL_SPEED, LEVEL_UPGRADE, betterSteps, speedSteps, structureKey, type World } from "../game/world.ts";
import type { Overlay } from "./overlay.ts";
import { cardPanel, type EraStyle } from "./style.ts";
import { closeButton, hitAt, inside, slot, fitSprite, wrap, type Hit } from "./widgets.ts";

/** What a card is about: an item, or a kind of structure. */
export interface InfoSubject {
  readonly type: "item" | "spawner" | "machine" | "container";
  /** Item id, or the structure's kind. */
  readonly kind: number;
  /** The level of the structure on the map it was opened from; none for a kind (the build menu, the journal). */
  readonly level?: number;
  /** For a machine on the map: what it is set to make, from what (see Machine); none for a kind. */
  readonly set?: { readonly inputs: readonly number[]; readonly counts: readonly number[]; readonly output: number };
}

export interface InfoText {
  readonly title: string;
  readonly lines: readonly string[];
}

/** Seconds, to one decimal. */
function secs(ticks: number): number {
  return Math.round((ticks / TICKS_PER_SECOND) * 10) / 10;
}

/** An item's name once seen, else "?". */
function seen(w: World, item: number): string {
  return w.discovered[item] === 1 ? tr(w.cat.name[item]!) : "?";
}

/** What goes in and comes out, as "2 × a + b → out". */
export function recipeLine(w: World, inputs: readonly number[], counts: readonly number[], output: number): string {
  const ins = inputs.map((item, i) => (counts[i]! > 1 ? `${counts[i]!} × ${seen(w, item)}` : seen(w, item))).join(" + ");
  return `${ins} → ${seen(w, output)}`;
}

/** Everything a machine needs to work, as one "Needs:" line: `first` (what goes in, for a machine set by an item), energy, its foundation. */
export function needs(w: World, kind: number, first: readonly string[] = []): string {
  const k = w.cat.machines[kind]!;
  const what = [...first];
  if (k.energy > 0) what.push(t("{n} energy a run", { n: k.energy }));
  if (k.ground >= 0) what.push(tr(w.cat.eras[k.ground]!.foundation!.name));
  return t("Needs: {what}", { what: what.length > 0 ? what.join(", ") : t("nothing") });
}

/** A name with "a" or "an" before it, by its first letter: "a Thicket", "an Oak wood". */
export function withArticle(name: string): string {
  return `${/^[aeiou]/i.test(name) ? "an" : "a"} ${name}`;
}

/** For a blueprint, what it is for (see BlueprintDef); null for any other item. */
export function planUse(cat: Catalog, item: number): string | null {
  const u = cat.blueprint[item] ? cat.upgrades.find((x) => x.item === item) : undefined;
  return u ? t("Drop it on {on} to make {out}", { on: withArticle(tr(cat.structure(u.on).name)), out: withArticle(tr(cat.structure(u.out).name)) }) : null;
}

/**
 * What a structure kind is made from: two items, or another structure and
 * an item, which taking it apart gives back; and what it grows into with
 * an item, for each such structure the player has made.
 */
function madeFrom(w: World, ref: StructureRef, lines: string[]): void {
  const cat = w.cat;
  for (const b of cat.builds) if (b.out.type === ref.type && b.out.kind === ref.kind) lines.push(t("Made from: {a} + {b}", { a: seen(w, b.a), b: seen(w, b.b) }));
  const u = cat.upgrades.find((x) => x.out.type === ref.type && x.out.kind === ref.kind);
  if (u) lines.push(t("Made from: {a} + {b}", { a: tr(cat.structure(u.on).name), b: seen(w, u.item) }));
  for (const x of cat.upgrades) {
    if (x.on.type !== ref.type || x.on.kind !== ref.kind || !w.built.has(structureKey(cat, x.out))) continue;
    lines.push(t("Level 0 + {item} → {out}", { item: seen(w, x.item), out: tr(cat.structure(x.out).name) }));
  }
}

/** Percent, to a whole number. */
function pct(chance: number): number {
  return Math.round(chance * 100);
}

/** What level `n` of a structure kind gives; null where that level changes nothing (a belt's even levels). */
function levelGives(w: World, ref: StructureRef, n: number): string | null {
  const odd = n % 2 === 1;
  if (ref.type === "spawner") {
    return odd ? t("+1 every {s} s", { s: secs(w.refill({ kind: ref.kind, level: n })) }) : t("{p}% of drops a level higher", { p: pct(LEVEL_UPGRADE * betterSteps(n)) });
  }
  if (ref.type === "container") return t("holds {n}", { n: Math.round(w.cat.containers[ref.kind]!.capacity * 2 ** n) });
  const k = w.cat.machines[ref.kind]!;
  if (k.store > 0) {
    // A battery takes no fuel.
    if (odd && k.battery) return null;
    return odd ? t("{x}× energy from fuel", { x: Math.round(LEVEL_SPEED ** speedSteps(n) * 100) / 100 }) : t("stores {n} energy", { n: w.storeCap({ kind: ref.kind, level: n }) });
  }
  if (k.belt) return odd ? t("{s} s a tile", { s: secs(w.work({ kind: ref.kind, level: n })) }) : null;
  return odd ? t("{s} s a run", { s: secs(w.work({ kind: ref.kind, level: n })) }) : t("{p}% of runs make a second item", { p: pct(LEVEL_DOUBLE * betterSteps(n)) });
}

/**
 * A structure's levels: its own (on a card opened from the map), how far
 * two equal ones merge up now, or when the next level opens, and what the
 * next level gives.
 */
function levels(w: World, ref: StructureRef, level: number | undefined, lines: string[]): void {
  const top = LEVELS - 1;
  const at = level ?? 0;
  const max = maxLevel(w, ref.type, ref.kind);
  if (level !== undefined) lines.push(t("Level {n} of {top}", { n: level, top }));
  if (at >= top) return;
  const n = at + 1;
  const next = levelGives(w, ref, n);
  if (at < max) {
    lines.push(level === undefined ? t("Merge 2 equal ones: up to level {n}", { n: max }) : t("2 → level {n}", { n }));
    if (next) lines.push(t("Level {n}: {what}", { n, what: next }));
    return;
  }
  // Not open yet: the era it opens in, with what it gives.
  const era = w.cat.eras[w.cat.structure(ref).era + n];
  const when = era ? tr(era.name) : t("later era");
  lines.push(next ? t("Level {n} ({era}): {what}", { n, era: when, what: next }) : t("Level {n} ({era})", { n, era: when }));
}

/** What the info card says about a subject. */
export function infoText(w: World, s: InfoSubject): InfoText {
  const cat = w.cat;
  const lines: string[] = [];
  const era = (e: number) => lines.push(t("Era: {era}", { era: tr(cat.eras[e]!.name) }));
  if (s.type === "item") {
    const id = s.kind;
    era(cat.era[id]!);
    const plan = planUse(cat, id);
    const level = cat.level[id]!;
    if (plan) {
      lines.push(plan);
    } else if (level >= 0) {
      lines.push(t("Level {n} of {top}", { n: level, top: LEVELS - 1 }));
      if (level < LEVELS - 1) lines.push(t("2 → {item}", { item: seen(w, id + 1) }));
    }
    lines.push(t("Sells for {n}", { n: salePrice(w, id) }));
    for (const r of cat.recipes) {
      if ((r.a !== id && r.b !== id) || (!w.recipes.has(r.key) && !w.hints.has(r.key))) continue;
      const other = r.a === id ? r.b : r.a;
      lines.push(t("+ {other} → {out}", { other: seen(w, other), out: w.recipes.has(r.key) ? tr(cat.name[r.out.item]!) : "?" }));
    }
    if (cat.fuel[id]! > 0) lines.push(t("Fuel: {n} energy", { n: w.fuelEnergy(id) }));
    if (cat.material[id] && !plan) lines.push(t("Building material"));
    cat.spawners.forEach((k, kind) => {
      const at = k.items.indexOf(id);
      if (at < 0 || !spawnerUnlocked(w, kind)) return;
      const chance = Math.round((k.cumulative[at]! - (k.cumulative[at - 1] ?? 0)) * 100);
      lines.push(t("Dropped by {spawner}: {p}%", { spawner: tr(k.name), p: chance }));
    });
    cat.machines.forEach((k, kind) => {
      if (k.output === id && machineUnlocked(w, kind)) lines.push(t("Made by {machine}", { machine: tr(k.name) }));
    });
    return { title: tr(cat.name[id]!), lines };
  }
  if (s.type === "spawner") {
    const k = cat.spawners[s.kind]!;
    k.items.forEach((item, i) => {
      const chance = Math.round((k.cumulative[i]! - (k.cumulative[i - 1] ?? 0)) * 100);
      lines.push(t("Drops: {item} {p}%", { item: seen(w, item), p: chance }));
    });
    const better = betterSteps(s.level ?? 0);
    if (better > 0) lines.push(t("{p}% of drops a level higher", { p: pct(LEVEL_UPGRADE * better) }));
    lines.push(t("Stock: {n}, +1 every {s} s", { n: k.stock, s: secs(w.refill({ kind: s.kind, level: s.level ?? 0 })) }));
    // What energy next to it does: it refills faster, unless it drops fuel. Whatever gives the energy.
    const boosters = boostingStores(w);
    if (boosters.length > 0) {
      if (k.items.some((i) => cat.fuel[i]! > 0)) lines.push(t("Energy: no effect"));
      else for (const n of new Set(boosters.map((b) => cat.machines[b]!.boost))) lines.push(t("With energy: {x}× refill, {n} energy an item", { x: BOOST, n }));
    }
    lines.push(t("Drops on: 8 tiles around it"));
    levels(w, { type: "spawner", kind: s.kind }, s.level, lines);
    madeFrom(w, { type: "spawner", kind: s.kind }, lines);
    lines.push(t("On your land: {n}", { n: w.spawners.filter((sp) => sp.kind === s.kind).length }));
    return { title: tr(k.name), lines };
  }
  if (s.type === "machine") {
    const k = cat.machines[s.kind]!;
    const me = { kind: s.kind, level: s.level ?? 0 };
    if (k.pole) {
      lines.push(linkLine(k.link), t("Gives the grid's energy to: {n} tiles around", { n: k.reach }), needs(w, s.kind));
      lines.push(t("On your land: {n}", { n: w.machines.filter((m) => m.kind === s.kind).length }));
      return { title: tr(k.name), lines };
    }
    if (k.belt) {
      if (k.tube > 0) {
        lines.push(t("Carries: 1 item to its other end, up to {n} tiles ahead", { n: k.tube }), t("Passes: under anything in between"));
        lines.push(t("From: items, spawners, machines, containers behind"), t("To: belts, machines, containers, free land"));
      } else if (k.sort) {
        lines.push(t("Set: drop an item on it (used up)"));
        lines.push(t("Sorts: that item ahead, the rest left and right, {s} s an item", { s: secs(w.work(me)) }));
        lines.push(t("From: items, spawners, machines, containers behind"), t("To: belts, machines, containers"));
      } else if (k.cross) {
        lines.push(t("Crosses: 2 belts without mixing, {s} s an item", { s: secs(w.work(me)) }));
        lines.push(t("From: belts pointing at it"), t("To: what is straight across"));
      } else if (k.split) {
        lines.push(t("Splits: ahead, left, right in turn, {s} s an item", { s: secs(w.work(me)) }));
        lines.push(t("From: items, spawners, machines, containers behind"), t("To: belts, machines, containers"));
      } else {
        lines.push(t("Carries: 1 item to the tile ahead, {s} s a tile", { s: secs(w.work(me)) }));
        lines.push(t("From: items, spawners, machines, containers behind"), t("To: belts, machines, containers, free land"));
      }
      lines.push(needs(w, s.kind));
      levels(w, { type: "machine", kind: s.kind }, s.level, lines);
      lines.push(t("On your land: {n}", { n: w.machines.filter((m) => m.kind === s.kind).length }));
      return { title: tr(k.name), lines };
    }
    if (k.arm > 0) {
      lines.push(t("Set: drop an item on it (used up)"), t("Carries: that item to the place you choose, {s} s each", { s: secs(w.work(me)) }));
      lines.push(t("From: containers and land, {n} tiles around", { n: k.arm }), k.far ? t("To: machines, belts, containers, free land, anywhere") : t("To: machines, belts, containers, free land in reach"), needs(w, s.kind));
    } else if (k.store > 0) {
      lines.push(t("Stores: {n} energy", { n: w.storeCap(me) }));
      if (me.level > 0) lines.push(t("{x}× energy from fuel", { x: Math.round(LEVEL_SPEED ** speedSteps(me.level) * 100) / 100 }));
      const fuels = k.burns && k.burns.length > 0 ? k.burns.map((c) => tr(cat.name[cat.chains[c]!.first]!)).join(", ") : null;
      lines.push(k.battery ? t("Needs: {what}", { what: t("spare energy on the grid") }) : fuels ? t("Needs: {what}", { what: fuels }) : t("Needs: fuel"));
      if (k.link > 0) lines.push(linkLine(k.link));
      lines.push(k.reach > 0 ? t("Gives energy to: {n} tiles around", { n: k.reach }) : t("Gives energy to: 4 sides"));
      if (k.boost > 0) lines.push(k.reach > 0 ? t("Spawners in reach: {x}× refill, {n} energy an item", { x: BOOST, n: k.boost }) : t("Spawners next to it: {x}× refill, {n} energy an item", { x: BOOST, n: k.boost }));
    } else {
      const set = s.set && s.set.output >= 0 ? s.set : null;
      if (set) {
        // One on the map: what it makes, set or not.
        lines.push(recipeLine(w, set.inputs, set.counts, set.output), needs(w, s.kind));
      } else if (k.makes) {
        lines.push(t("Set: drop an item on it (used up)"));
        if (k.makes === "level" && k.steps > 1) lines.push(t("Makes: any chain item from level {n}", { n: k.steps }), needs(w, s.kind, [t("{n} of {steps} levels below", { n: 2 ** k.steps, steps: k.steps })]));
        else if (k.makes === "level") lines.push(t("Makes: any chain item above level 0"), needs(w, s.kind, [t("2 of the level below")]));
        else lines.push(t("Makes: an item from a recipe you merged by hand"), needs(w, s.kind, [k.basic ? t("level 0 items, merged up inside") : t("that recipe's 2 items")]));
      } else {
        lines.push(k.inputs.length > 0 ? recipeLine(w, k.inputs, k.counts, k.output) : t("Makes: {out}", { out: seen(w, k.output) }), needs(w, s.kind));
      }
      lines.push(t("Run: {s} s", { s: secs(w.work(me)) }));
      const better = betterSteps(me.level);
      if (better > 0) lines.push(t("{p}% of runs make a second item", { p: pct(LEVEL_DOUBLE * better) }));
      lines.push(t("In and out: 4 sides"));
    }
    levels(w, { type: "machine", kind: s.kind }, s.level, lines);
    madeFrom(w, { type: "machine", kind: s.kind }, lines);
    lines.push(t("On your land: {n}", { n: w.machines.filter((m) => m.kind === s.kind).length }));
    return { title: tr(k.name), lines };
  }
  const k = cat.containers[s.kind]!;
  const holds = Math.round(k.capacity * 2 ** (s.level ?? 0));
  lines.push(k.kinds > 1 ? t("Holds: {n} each of {kinds} items", { n: holds, kinds: k.kinds }) : t("Holds: {n} of one item", { n: holds }));
  lines.push(t("Filled and emptied by machines next to it"));
  levels(w, { type: "container", kind: s.kind }, s.level, lines);
  madeFrom(w, { type: "container", kind: s.kind }, lines);
  lines.push(t("On your land: {n}", { n: w.containers.filter((c) => c.kind === s.kind).length }));
  return { title: tr(k.name), lines };
}

/** What a pole, generator or battery links to on the power grid, and how far. */
export function linkLine(link: number): string {
  return t("Links to: poles, generators, batteries up to {n} tiles off", { n: link });
}

/** Energy store kinds unlocked so far that speed up spawners. */
function boostingStores(w: World): number[] {
  const out: number[] = [];
  w.cat.machines.forEach((k, kind) => {
    if (k.store > 0 && k.boost > 0 && machineUnlocked(w, kind)) out.push(kind);
  });
  return out;
}

/** The picture of a subject. */
export function infoSprite(w: World, s: InfoSubject): Sprite {
  const cat = w.cat;
  if (s.type === "item") return itemSprite(cat, s.kind);
  if (s.type === "spawner") return spawnerSprite(cat, s.kind) ?? platformSprite();
  if (s.type === "machine") return machineSprite(cat, s.kind) ?? platformSprite();
  return containerSprite(cat, s.kind);
}

const PICTURE = 36;
const LINE = 10;
const PAD = 7;

export class InfoCard implements Overlay {
  /** What it shows; null while shut. */
  subject: InfoSubject | null = null;
  readonly modal = true;
  readonly reveal = new Reveal();
  readonly scroller = new Scroller();
  private readonly list = new ListPress(this.scroller);
  private hits: Hit[] = [];
  private box = { x: 0, y: 0, w: 0, h: 0 };

  get open(): boolean {
    return this.subject !== null;
  }

  show(s: InfoSubject): void {
    this.subject = s;
    this.scroller.reset();
  }

  get busy(): boolean {
    return this.scroller.busy || this.reveal.busy;
  }

  /** A press: on the card it scrolls or presses a button on letting go; off it, the card shuts. */
  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    this.list.down(p);
    return true;
  }

  pointerMove(p: PointerAt): void {
    this.list.move(p);
  }

  pointerUp(p: PointerAt): void {
    if (!this.list.up()) return;
    const hit = hitAt(this.hits, p);
    if (hit) hit.run();
    else if (!inside(this.box, p)) this.subject = null;
  }

  pointerCancel(): void {
    this.list.cancel();
  }

  wheel(_x: number, _y: number, steps: number): boolean {
    if (!this.open) return false;
    this.scroller.wheel(steps);
    return true;
  }

  back(): boolean {
    if (!this.open) return false;
    this.subject = null;
    return true;
  }

  update(dt: number): void {
    this.scroller.update(dt);
    this.reveal.follow(this.open, dt);
  }

  draw(g: Gfx, style: EraStyle, w: World): void {
    this.hits = [];
    const s = this.subject;
    if (!s) return;
    const info = infoText(w, s);
    const cw = Math.min(g.width - 16, 220);
    const textW = cw - 2 * PAD;
    const lines = info.lines.flatMap((l) => wrap(g, l, textW, undefined, 4));
    const head = PAD + PICTURE + 6;
    const want = head + lines.length * LINE + PAD;
    const ch = Math.min(want, g.height - 32);
    const x = Math.floor((g.width - cw) / 2);
    const y = Math.max(20, Math.floor((g.height - ch) / 2));
    this.box = { x, y, w: cw, h: ch };
    g.cover(style.shadow, 0.35);
    cardPanel(g, style, x, y, cw, ch);
    slot(g, style, x + PAD, y + PAD, PICTURE, PICTURE);
    fitSprite(g, infoSprite(w, s), x + PAD + 2, y + PAD + 2, PICTURE - 4, PICTURE - 4, 2);
    const title = wrap(g, info.title, cw - PAD * 2 - PICTURE - 30, undefined, 2);
    title.forEach((l, i) => g.text(l, x + PAD + PICTURE + 6, y + PAD + 4 + i * LINE, { key: style.text, shadow: style.shadow, width: cw - PAD * 2 - PICTURE - 30 }));
    closeButton(g, style, x + cw - 4, y + 4, this.hits, () => (this.subject = null));
    const top = y + head;
    const viewH = y + ch - PAD - top;
    this.scroller.setRange(lines.length * LINE, viewH);
    const scroll = Math.round(this.scroller.pos);
    g.clip(x + 2, top, cw - 4, viewH, () => {
      lines.forEach((l, i) => g.text(l, x + PAD, top + i * LINE - scroll, { key: style.note, shadow: style.shadow, width: textW }));
    });
  }
}
