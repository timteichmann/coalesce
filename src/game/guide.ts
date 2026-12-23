// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The guide: one lesson for every first unlock, worked out from the
// content, so a new era brings its own. A lesson opens once what it is
// about becomes available (an era reached, a foundation unlocked, a
// machine or container made for the first time, a plan found, land the
// player can afford); the scene then shows its card, once per save, and
// points at what to use until the player has used it. Lessons are
// ordered: when several open at once, they show one after another in
// that order. What the cards say is in play/lesson.ts.

import type { StructureRef } from "./catalog.ts";
import { canBuyPlot, canPay, hintCost, levelPartners, machineUnlocked, plotCost, type At, type GameEvent } from "./rules.ts";
import { canCopy } from "./section.ts";
import { MAP, PLOT, PLOTS, structureKey, type Structure, type World } from "./world.ts";

export type Lesson =
  /** An era reached: its currency and new spawners. */
  | { readonly type: "era"; readonly era: number }
  /** Land the player can afford: buying plots. */
  | { readonly type: "land" }
  /** A plan found: what to drop it on. */
  | { readonly type: "plan"; readonly item: number }
  /** A machine or container kind made for the first time: what it does. */
  | { readonly type: "structure"; readonly ref: StructureRef }
  /** An era's fuel, once an energy store stands on the land. */
  | { readonly type: "fuel"; readonly era: number }
  /** An era's foundation unlocked: buying it in the build menu. */
  | { readonly type: "foundation"; readonly era: number }
  /** A bought machine kind unlocked: buying it in the build menu. */
  | { readonly type: "buy"; readonly kind: number }
  /** Copying a section of the land (see section.ts), in the build menu. */
  | { readonly type: "copy" }
  /** Two equal structures that may merge a level up. */
  | { readonly type: "levels" }
  /** A hint the player can afford in the journal. */
  | { readonly type: "hints" };

/** What a lesson points at: a button to press (the build menu or the journal, with the entry in it), and tiles on the land. */
export interface Pointer {
  readonly menu: "build" | "journal" | null;
  /** In the build menu: the entry to buy. */
  readonly entry: { readonly type: "machine"; readonly kind: number } | { readonly type: "foundation"; readonly era: number } | { readonly type: "copy" } | null;
  readonly tiles: readonly At[];
}

/** How saves name a lesson. */
export function lessonKey(w: World, l: Lesson): string {
  const cat = w.cat;
  switch (l.type) {
    case "era":
    case "fuel":
    case "foundation":
      return `${l.type}:${cat.eras[l.era]!.id}`;
    case "plan":
      return `plan:${cat.key[l.item]}`;
    case "structure":
      return structureKey(cat, l.ref);
    case "buy":
      return `buy:${cat.machines[l.kind]!.key}`;
    default:
      return l.type;
  }
}

const cache = new WeakMap<object, readonly Lesson[]>();

/**
 * Every lesson the content has, in the order they show: per era, its
 * start, its foundation, bought machines, machines and containers made by
 * merging, its fuel and its plans; land, levels and hints after the
 * first era's, as they come up in play.
 */
export function lessons(w: World): readonly Lesson[] {
  const cat = w.cat;
  const known = cache.get(cat);
  if (known) return known;
  const out: Lesson[] = [];
  cat.eras.forEach((e, era) => {
    out.push({ type: "era", era });
    if (e.copy) out.push({ type: "copy" });
    if (cat.foundation[era]) out.push({ type: "foundation", era });
    cat.machines.forEach((k, kind) => {
      if (k.era === era && !k.made) out.push({ type: "buy", kind });
    });
    cat.machines.forEach((k, kind) => {
      if (k.era === era && k.made) out.push({ type: "structure", ref: { type: "machine", kind } });
    });
    cat.containers.forEach((k, kind) => {
      if (k.era === era) out.push({ type: "structure", ref: { type: "container", kind } });
    });
    if ((e.fuel ?? []).length > 0) out.push({ type: "fuel", era });
    cat.key.forEach((_, item) => {
      if (cat.blueprint[item] && cat.era[item] === era) out.push({ type: "plan", item });
    });
    if (era === 0) out.push({ type: "land" }, { type: "levels" }, { type: "hints" });
  });
  cache.set(cat, out);
  return out;
}

/** Whether a structure of a kind stands on the land. */
function has(w: World, ref: StructureRef): boolean {
  const list: readonly { readonly kind: number }[] = ref.type === "spawner" ? w.spawners : ref.type === "machine" ? w.machines : w.containers;
  return list.some((s) => s.kind === ref.kind);
}

/** Every plot the player may buy now (see canBuyPlot), as plot coordinates. */
function buyablePlots(w: World): { px: number; py: number }[] {
  const out: { px: number; py: number }[] = [];
  for (let py = 0; py < PLOTS; py++) for (let px = 0; px < PLOTS; px++) if (canBuyPlot(w, px, py)) out.push({ px, py });
  return out;
}

/** Every structure on the land, as one list. */
function structures(w: World): Structure[] {
  const out: Structure[] = [];
  const add = (x: number, y: number) => {
    const s = w.structure(x, y);
    if (s) out.push(s);
  };
  for (const s of w.spawners) add(s.x, s.y);
  for (const m of w.machines) add(m.x, m.y);
  for (const c of w.containers) add(c.x, c.y);
  return out;
}

/** Two equal structures that may merge a level up now, or null. */
function levelPair(w: World): [Structure, Structure] | null {
  for (const s of structures(w)) {
    const other = levelPartners(w, s).find((o) => o.thing !== s.thing);
    if (other) return [s, other];
  }
  return null;
}

/** Energy store kinds that burn fuel. */
function stores(w: World): number[] {
  const out: number[] = [];
  w.cat.machines.forEach((k, kind) => {
    if (k.store > 0 && !k.battery) out.push(kind);
  });
  return out;
}

/** Whether a lesson's subject has become available. */
export function lessonOpen(w: World, l: Lesson): boolean {
  const cat = w.cat;
  switch (l.type) {
    case "era":
      return w.era >= l.era;
    case "land":
      return buyablePlots(w).some((p) => canPay(w, plotCost(w, p.px, p.py)));
    case "plan":
      return w.discovered[l.item] === 1;
    case "structure":
      return w.built.has(structureKey(cat, l.ref)) || has(w, l.ref);
    case "fuel":
      return w.era >= l.era && stores(w).some((kind) => has(w, { type: "machine", kind }));
    case "foundation": {
      const f = cat.foundation[l.era]!;
      return w.era >= l.era && w.discovered[f.unlock] === 1;
    }
    case "buy":
      return machineUnlocked(w, l.kind);
    case "copy":
      return canCopy(w);
    case "levels":
      return levelPair(w) !== null;
    case "hints":
      for (let era = 0; era <= w.era; era++) {
        const cost = hintCost(w, era);
        if (cost && canPay(w, cost)) return true;
      }
      return false;
  }
}

/** The first lesson open and not seen yet, or null. */
export function nextLesson(w: World): Lesson | null {
  for (const l of lessons(w)) if (!w.guide.has(lessonKey(w, l)) && lessonOpen(w, l)) return l;
  return null;
}

/** Marks every open lesson seen: for a save from before the guide, so a player well into the game isn't shown them all at once. */
export function skipOpenLessons(w: World): void {
  for (const l of lessons(w)) if (lessonOpen(w, l)) w.guide.add(lessonKey(w, l));
}

/** Marks every lesson seen: for tests and screenshots that aren't about the guide. */
export function skipAllLessons(w: World): void {
  for (const l of lessons(w)) w.guide.add(lessonKey(w, l));
}

/** The tiles a structure kind's structures stand on. */
function tilesOf(w: World, ref: StructureRef): At[] {
  const list: readonly { readonly kind: number; readonly x: number; readonly y: number }[] = ref.type === "spawner" ? w.spawners : ref.type === "machine" ? w.machines : w.containers;
  return list.filter((s) => s.kind === ref.kind).map((s) => ({ x: s.x, y: s.y }));
}

const NOWHERE: Pointer = { menu: null, entry: null, tiles: [] };

/**
 * What a lesson points at now, or null when it points at nothing (its
 * card is enough). An era's start points at nothing: its new spawners
 * glow already.
 */
export function lessonPointer(w: World, l: Lesson): Pointer | null {
  const cat = w.cat;
  switch (l.type) {
    case "era":
      return null;
    case "land": {
      const tiles: At[] = [];
      for (const p of buyablePlots(w)) {
        if (!canPay(w, plotCost(w, p.px, p.py))) continue;
        for (let dy = 0; dy < PLOT; dy++) for (let dx = 0; dx < PLOT; dx++) tiles.push({ x: p.px * PLOT + dx, y: p.py * PLOT + dy });
      }
      return { ...NOWHERE, tiles };
    }
    case "plan": {
      const tiles: At[] = [];
      for (const u of cat.upgrades) if (u.item === l.item) tiles.push(...tilesOf(w, u.on));
      w.cells.forEach((c, i) => {
        if (c === l.item + 1) tiles.push({ x: i % MAP, y: Math.floor(i / MAP) });
      });
      return { ...NOWHERE, tiles };
    }
    case "structure":
      // A battery fills by itself: its card is enough.
      if (l.ref.type === "machine" && cat.machines[l.ref.kind]!.battery) return null;
      return { ...NOWHERE, tiles: tilesOf(w, l.ref) };
    case "fuel":
      return { ...NOWHERE, tiles: stores(w).flatMap((kind) => tilesOf(w, { type: "machine", kind })) };
    case "foundation":
      return { menu: "build", entry: { type: "foundation", era: l.era }, tiles: [] };
    case "buy":
      return { menu: "build", entry: { type: "machine", kind: l.kind }, tiles: [] };
    case "copy":
      return { menu: "build", entry: { type: "copy" }, tiles: [] };
    case "levels": {
      const pair = levelPair(w);
      return { ...NOWHERE, tiles: pair ? pair.map((s) => ({ x: s.x, y: s.y })) : [] };
    }
    case "hints":
      return { menu: "journal", entry: null, tiles: [] };
  }
}

/** Whether an event shows the player has used what a lesson is about, so its pointer goes. */
export function lessonUsed(w: World, l: Lesson, e: GameEvent): boolean {
  const cat = w.cat;
  switch (l.type) {
    case "era":
      return true;
    case "land":
      return e.kind === "plot";
    case "plan":
      return e.kind === "assembled" && cat.upgrades.some((u) => u.item === l.item && structureKey(cat, u.out) === e.key);
    case "structure": {
      const k = l.ref.kind;
      if (l.ref.type === "container") return (e.kind === "stored" && w.containers[e.container]?.kind === k) || (e.kind === "made" && e.container >= 0 && w.containers[e.container]?.kind === k);
      const m = cat.machines[k]!;
      const mine = (i: number) => w.machines[i]?.kind === k;
      if (m.store > 0) return e.kind === "fed" && mine(e.machine);
      if (m.arm > 0) return e.kind === "aimed" && w.machines[w.machineAt(e.at.x, e.at.y)]?.kind === k;
      if (m.makes) return e.kind === "targeted" && mine(e.machine);
      return e.kind === "made" && mine(e.machine);
    }
    case "fuel":
      if (e.kind !== "fed" || cat.fuel[e.item]! <= 0) return false;
      // Item keys are "chain:level" (see content.ts).
      return cat.eras[l.era]!.fuel!.some((f) => cat.key[e.item]!.split(":")[0] === f.chain);
    case "foundation":
      return e.kind === "ground" && e.era === l.era;
    case "buy":
      return e.kind === "built" && w.machines[e.machine]?.kind === l.kind;
    case "copy":
      return e.kind === "stamped";
    case "levels":
      return e.kind === "leveled";
    case "hints":
      return e.kind === "hint";
  }
}
