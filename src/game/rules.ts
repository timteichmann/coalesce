// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The game's rules as plain functions on a World: no drawing, no clocks, no
// Math.random. Each player action returns an event saying what happened,
// for the scene to animate and sound. Time advances only through step(),
// one fixed tick at a time (TICKS_PER_SECOND), so the same actions on the
// same world always give the same result.

import { random } from "../engine/rng.ts";
import { recipeKey, type BuildInfo, type ItemCost, type RecipeInfo, type StructureRef, type StructureType, type UpgradeInfo } from "./catalog.ts";
import { LEVELS } from "./content.ts";
import { LEVEL_DOUBLE, LEVEL_UPGRADE, MAP, PLOTS, betterSteps, bonusChance, plotRing, structureKey, type Container, type Machine, type Spawner, type Structure, type World } from "./world.ts";

export interface At {
  readonly x: number;
  readonly y: number;
}

export type GameEvent =
  | { readonly kind: "none" }
  | { readonly kind: "move"; readonly from: At; readonly to: At }
  /**
   * Swapped places with what was there: `items` lists where each item or
   * structure (by its top-left tile) went, from the tile the dragged thing
   * now covers. Two items that would make a structure whose era hasn't
   * opened yet swap too: `later` is that era's index.
   */
  | { readonly kind: "swap"; readonly from: At; readonly to: At; readonly items: readonly Shove[]; readonly later?: number }
  | {
      readonly kind: "merge";
      readonly from: At;
      readonly to: At;
      readonly item: number;
      readonly recipe: boolean;
      readonly newEra: boolean;
      readonly found: boolean;
      /** The item made was never seen before (`found` alone may be only a new recipe). */
      readonly newItem: boolean;
      /** Tiles where spawners appeared because a new era opened. */
      readonly spawners: readonly At[];
    }
  | { readonly kind: "spawn"; readonly from: At; readonly to: At; readonly item: number; readonly found: boolean }
  /**
   * Two items merged into a structure on `to` (see MadeDef): `type` and
   * `index` find it in the world, `key` names it ("type:key"). `found` the
   * first time the player makes that kind; making an era's goal opens the
   * next era, its start spawners landing on `spawners`. Made from a
   * structure (an item dropped onto it, see MadeDef), what that held came
   * out: `spilled` lists each item and where it landed, `lost` counts
   * those that found no room.
   */
  | {
      readonly kind: "assembled";
      readonly from: At;
      readonly to: At;
      readonly type: StructureType;
      readonly index: number;
      readonly key: string;
      readonly found: boolean;
      readonly newEra: boolean;
      readonly spawners: readonly At[];
      readonly spilled: readonly { readonly item: number; readonly to: At }[];
      readonly lost: number;
    }
  /** The player asked for something that can't be done now, and why (see Reason); `at` is where, if anywhere. */
  | { readonly kind: "refused"; readonly at: At | null; readonly reason: Reason }
  /** `count` items sold together (more than one from a container). */
  | { readonly kind: "sold"; readonly at: At; readonly item: number; readonly amount: number; readonly count: number }
  /** Loose items sold off the land in one go (Declutter, or every copy of one item): `money` per era index. */
  | { readonly kind: "cleared"; readonly tiles: readonly At[]; readonly items: readonly number[]; readonly money: readonly number[] }
  /** A spawner, machine or container sold off: `at` its top-left tile, `key` its catalog key, `items` where given-back items landed. */
  | { readonly kind: "dismantled"; readonly at: At; readonly key: string; readonly size: number; readonly money: readonly number[]; readonly items: readonly At[] }
  /** The player bought a plot, paying `cost` in era `era`'s currency. */
  | { readonly kind: "plot"; readonly px: number; readonly py: number; readonly era: number; readonly cost: number }
  /** The player laid a foundation of era `era` on `at`, or took one off (`era` -1); what was given back (an older foundation replaced, or the one taken off) is `item` on `to`, or -1 and null. */
  | { readonly kind: "ground"; readonly at: At; readonly era: number; readonly item: number; readonly to: At | null }
  | { readonly kind: "fed"; readonly from: At; readonly to: At; readonly item: number; readonly machine: number }
  /** A machine took an item from a tile or spawner next to it (machine ≥ 0); or, rolled from a spawner but not one it takes, the item spilled onto `to` (see outlet; machine -1), or was thrown away for want of any room (machine -1, `to` equal to `from`). */
  | { readonly kind: "pulled"; readonly from: At; readonly to: At; readonly item: number; readonly machine: number; readonly found: boolean }
  /** A machine finished an item: straight into the machine covering `to` (into ≥ 0), into the container there (container ≥ 0), or onto the free tile `to`. */
  | { readonly kind: "made"; readonly from: At; readonly to: At; readonly item: number; readonly machine: number; readonly into: number; readonly container: number; readonly found: boolean; readonly newEra?: true; readonly spawners?: readonly At[] }
  /** A goal machine finished a run that counts towards its row (see GoalDef). */
  | { readonly kind: "ran"; readonly machine: number; readonly streak: number }
  /** The player put an item into a container. */
  | { readonly kind: "stored"; readonly from: At; readonly to: At; readonly item: number; readonly container: number }
  /** The player took an item out of a container onto a free tile. */
  | { readonly kind: "taken"; readonly from: At; readonly to: At; readonly item: number; readonly container: number }
  | { readonly kind: "placed"; readonly at: At; readonly container: number; readonly cost: number }
  | { readonly kind: "upgraded"; readonly container: number; readonly cost: number }
  /** A belt took an item from behind it (from a tile, container or spawner), or passed it on to the belt `to`. */
  | { readonly kind: "conveyed"; readonly from: At; readonly to: At; readonly item: number; readonly belt: number }
  /** The player turned the cart or belt on `at` to a new heading. */
  | { readonly kind: "turned"; readonly at: At; readonly dir: number }
  /** The player locked (or unlocked) the structure on `at` in place. */
  | { readonly kind: "locked"; readonly at: At; readonly locked: boolean }
  | { readonly kind: "built"; readonly at: At; readonly machine: number; readonly cost: number }
  /** The player bought a spawner of a kind (or put a start spawner back) on `at`. */
  | { readonly kind: "raised"; readonly at: At; readonly spawner: number; readonly cost: number; readonly retired: readonly Retired[] }
  /**
   * The player took the structure on `at` apart (see takeApart): `items`
   * lists the items it gave back and where each landed, `copy` where the
   * second structure of a level-down went (or null), `spilled` what it held
   * that came out, `lost` how many of those found no room.
   */
  | { readonly kind: "parted"; readonly at: At; readonly key: string; readonly items: readonly { readonly item: number; readonly to: At }[]; readonly copy: At | null; readonly spilled: readonly { readonly item: number; readonly to: At }[]; readonly lost: number }
  /** Two equal structures merged: the one on `to` went a level up to `level`; what the other held came out (see the "assembled" event's `spilled`). */
  | { readonly kind: "leveled"; readonly from: At; readonly to: At; readonly type: StructureType; readonly index: number; readonly level: number; readonly spilled: readonly { readonly item: number; readonly to: At }[]; readonly lost: number }
  /** The player dropped `item` onto an unset machine on `to` (see MachineDef.makes): it makes that item from now on. */
  | { readonly kind: "targeted"; readonly from: At; readonly to: At; readonly machine: number; readonly item: number }
  /** A workbench set to a new merge; what it held went onto the free tiles `to` (see outlet; `items`, in order), and `lost` more found no room at all. */
  | { readonly kind: "bench"; readonly machine: number; readonly output: number; readonly items: readonly number[]; readonly to: readonly At[]; readonly lost: number }
  | { readonly kind: "hint"; readonly recipe: string; readonly era: number; readonly cost: number }
  /** The player researched with a top item: its chain's perk grew a step (now `count` items in). */
  | { readonly kind: "researched"; readonly at: At; readonly item: number; readonly chain: number; readonly count: number };

/**
 * Why an action the player asked for can't be done: a spawner or container
 * is empty; there is no free tile nearby for what it gives; a cost can't be
 * paid (`short`, see shortOf); a structure is locked in place; a start
 * spawner is on the map already (`one`); or no free land of a structure's
 * size is left.
 */
export type Reason =
  | { readonly why: "empty"; readonly refills: boolean }
  | { readonly why: "full" }
  | { readonly why: "short"; readonly short: NonNullable<ReturnType<typeof shortOf>> }
  | { readonly why: "locked" }
  | { readonly why: "one" }
  | { readonly why: "noRoom"; readonly size: number }
  /** A cart on its way can't be turned. */
  | { readonly why: "busy" }
  /** A machine must stand on a foundation of era `era` or later. */
  | { readonly why: "foundation"; readonly era: number }
  /** A machine that needs the foundation stands on it. */
  | { readonly why: "standing" }
  /** What the player tried makes a structure of an era not open yet. */
  | { readonly why: "later"; readonly era: number }
  /** A machine already made for an item can't grow into another structure. */
  | { readonly why: "set" }
  /** A structure above level 0 can't grow into another structure. */
  | { readonly why: "levelled" };

const NONE: GameEvent = { kind: "none" };

function refused(at: At | null, reason: Reason): GameEvent {
  return { kind: "refused", at, reason };
}

/** A refusal for a cost the player can't pay, or null when they can. */
function unpaid(w: World, cost: Cost, at: At | null = null): GameEvent | null {
  const short = shortOf(w, cost);
  return short ? refused(at, { why: "short", short }) : null;
}

/** What dragging `from` onto `to` would do, without doing it. */
export type DropKind = "none" | "move" | "swap" | "merge" | "feed" | "store" | "upgrade" | "target";

/**
 * What dragging whatever is on `from` onto `to` would do: an item moves,
 * merges (same items up a level, different ones by recipe) or swaps; a
 * structure (spawner, machine or container, with what it holds) moves,
 * held by the tile it was picked up at, onto owned tiles for its whole
 * footprint: free, with items on them, or exactly covering one unlocked
 * structure of its size, which swap places with it (see shoves); an item dropped on a machine that uses it and has room is fed to it,
 * and onto a container that takes it and has room is stored. A structure
 * locked in place doesn't move at all. Changes nothing, so the scene can
 * show it while the player is still dragging.
 */
export function dropKind(w: World, from: At, to: At): DropKind {
  if ((from.x === to.x && from.y === to.y) || !w.owned(from.x, from.y) || !w.owned(to.x, to.y) || w.lockedAt(from.x, from.y)) return "none";
  const s = w.structure(from.x, from.y);
  if (s) {
    const o = dropOrigin(s, from, to);
    const pair = twin(w, s, o);
    if (pair && levelOpen(w, pair)) return "merge";
    const pushed = shoves(w, s, o);
    return pushed === null || groundShort(w, s, o) >= 0 ? "none" : pushed.length > 0 ? "swap" : "move";
  }
  const a = w.itemAt(from.x, from.y);
  if (a < 0) return "none";
  if (w.free(to.x, to.y)) return "move";
  // An item that makes a new structure out of the one it is dropped on does that before anything else.
  const u = upgradeOf(w, to, a);
  if (u) return builds(w, u, to) ? "upgrade" : "none";
  const target = w.machineAt(to.x, to.y);
  if (target >= 0 && targetMerge(w, target, a)) return "target";
  if (target >= 0) return room(w, target, a) >= 0 ? "feed" : "none";
  const box = w.containerAt(to.x, to.y);
  if (box >= 0) return accepts(w, box, a) ? "store" : "none";
  const b = w.itemAt(to.x, to.y);
  if (b < 0) return "none"; // a spawner
  const result = w.cat.merge(a, b);
  // A recipe making something of an era not open yet swaps, like one making a structure.
  if (result) return w.cat.era[result.item]! <= w.era ? "merge" : "swap";
  const made = w.cat.build(a, b);
  if (made && buildOpen(w, made)) return builds(w, made, to) ? "merge" : "none";
  return "swap";
}

/** The structure kind on a tile, or null. */
function kindAt(w: World, at: At): StructureRef | null {
  const s = w.structure(at.x, at.y);
  return s ? { type: s.type, kind: s.thing.kind } : null;
}

/** What dropping an item onto the structure on `at` would make in its place now (see MadeDef), or null. Only a level 0 structure, and a machine not yet made for an item, grows into another structure, so nothing is lost by accident. */
function upgradeOf(w: World, at: At, item: number): UpgradeInfo | null {
  const on = kindAt(w, at);
  const u = on ? w.cat.upgrade(on, item) : null;
  return u && buildOpen(w, u) && !setMachine(w, at) && w.structureAt(at.x, at.y)!.level === 0 ? u : null;
}

/** Whether a machine made for one item (see MachineDef.makes) stands on `at` and is made for one already. */
function setMachine(w: World, at: At): boolean {
  const i = w.machineAt(at.x, at.y);
  return i >= 0 && w.cat.machines[w.machines[i]!.kind]!.makes !== null && w.machines[i]!.output >= 0;
}

/**
 * What an unset machine made for one item (see MachineDef.makes) would
 * make its item from if `item` were dropped on it, as the two items it
 * takes; null when it isn't such a machine, is set already, or can't make
 * that item. A level machine makes any chain item above level 0, from two
 * of the level below. A recipe machine makes an item that a recipe of an
 * era before the one open now makes, from that recipe's ingredients: a
 * recipe stays the player's own in its era.
 */
export function targetMerge(w: World, index: number, item: number): [number, number] | null {
  const m = w.machines[index]!;
  const makes = w.cat.machines[m.kind]!.makes;
  if (!makes || m.output >= 0 || w.cat.level[item]! < 0) return null;
  if (makes === "level") return w.cat.level[item]! >= 1 ? [item - 1, item - 1] : null;
  // What a machine of its own makes (bronze, the furnace's) is that machine's.
  if (w.cat.machines.some((k) => k.output === item)) return null;
  const r = w.cat.recipes.find((x) => x.out.item === item && x.era < w.era);
  return r ? [r.a, r.b] : null;
}

/** Whether two structures are equal: the same kind at the same level, machines made for the same item. Equal ones merge a level up. */
export function equalStructures(a: Structure, b: Structure): boolean {
  if (a.type !== b.type || a.thing.kind !== b.thing.kind || a.thing.level !== b.thing.level || a.thing === b.thing) return false;
  if (a.type !== "machine" || b.type !== "machine") return true;
  return a.thing.output === b.thing.output && a.thing.a === b.thing.a && a.thing.b === b.thing.b;
}

/** The structure exactly under `s` moved to top-left tile `o` that is equal to it (see equalStructures), or null. */
function twin(w: World, s: Structure, o: At): Structure | null {
  const other = w.structure(o.x, o.y);
  return other && other.x === o.x && other.y === o.y && equalStructures(s, other) ? other : null;
}

/** The highest level a structure kind may reach now: one more for every era opened after its own. */
export function maxLevel(w: World, type: Structure["type"], kind: number): number {
  return Math.max(0, Math.min(LEVELS - 1, w.era - w.cat.structure({ type, kind }).era));
}

/** Whether a structure may go a level up now (see maxLevel). */
function levelOpen(w: World, s: Structure): boolean {
  return s.thing.level < maxLevel(w, s.type, s.thing.kind);
}

/**
 * The structure `s` (held by `from`) merges into its equal `into`, which
 * goes a level up on its tile. A spawner's stock adds up (to what it
 * holds), an energy store's energy too, a container's contents if they are
 * alike (or one is empty) and fit; what else `s` held comes out beside
 * `into`. It stays locked if it was.
 */
function levelUp(w: World, from: At, s: Structure, into: Structure): GameEvent {
  const keep = into.thing;
  const held: number[] = [];
  if (s.type === "spawner" && into.type === "spawner") {
    (keep as Spawner).stock = Math.min(w.maxStock[keep.kind]!, s.thing.stock + into.thing.stock);
    (keep as Spawner).given ||= s.thing.given;
  } else if (s.type === "machine" && into.type === "machine") {
    held.push(...heldBy(w, s.index));
    (keep as Machine).energy += s.thing.energy;
  } else if (s.type === "container" && s.thing.count > 0) {
    const c = keep as Container;
    if (c.count === 0 || c.item === s.thing.item) {
      c.item = s.thing.item;
      c.count += s.thing.count;
    } else for (let n = 0; n < s.thing.count; n++) held.push(s.thing.item);
  }
  w.removeStructure(s);
  keep.level++;
  if (into.type === "container") {
    const c = keep as Container;
    const cap = w.capacity(w.containers.indexOf(c));
    for (; c.count > cap; c.count--) held.push(c.item);
  }
  const at = { x: into.x, y: into.y };
  const out = spill(w, at, into.size, held);
  const index = into.type === "spawner" ? w.spawners.indexOf(keep as Spawner) : into.type === "machine" ? w.machines.indexOf(keep as Machine) : w.containers.indexOf(keep as Container);
  return { kind: "leveled", from, to: at, type: into.type, index, level: keep.level, spilled: out.spilled, lost: out.lost };
}

/**
 * What taking a structure apart gives back, the last merge that made it
 * undone: above level 0, two of it a level down; a machine made for an
 * item, the unset machine and that item; one grown out of another, that
 * one and the item dropped on it; one made of two items, those items.
 * Null for one not made by merging (bought, or given: see Spawner.given), which is sold.
 */
export type Parts =
  | { readonly kind: "level" }
  | { readonly kind: "target"; readonly item: number }
  | { readonly kind: "upgrade"; readonly on: StructureRef; readonly item: number }
  | { readonly kind: "build"; readonly a: number; readonly b: number };

export function partsOf(w: World, s: Structure): Parts | null {
  const parts = lastMerge(w, s);
  // A given spawner never turns into the items it is made of (see Spawner.given): it comes off for nothing.
  return parts?.kind === "build" && s.type === "spawner" && s.thing.given ? null : parts;
}

function lastMerge(w: World, s: Structure): Parts | null {
  if (s.thing.level > 0) return { kind: "level" };
  if (s.type === "machine" && w.cat.machines[s.thing.kind]!.makes && s.thing.output >= 0) return { kind: "target", item: s.thing.output };
  const ref = { type: s.type, kind: s.thing.kind };
  const same = (r: StructureRef) => r.type === ref.type && r.kind === ref.kind;
  const u = w.cat.upgrades.find((x) => same(x.out));
  if (u) return { kind: "upgrade", on: u.on, item: u.item };
  const b = w.cat.builds.find((x) => same(x.out));
  return b ? { kind: "build", a: b.a, b: b.b } : null;
}

/**
 * The player takes the structure on `at` apart (see Parts): the first part
 * stays on its tile, the second lands beside it (see outlet), and what it
 * held comes out, but for what the part on its tile keeps: a spawner
 * level-down keeps half the stock and its copy the rest, an energy store
 * half its energy, a container what it still holds. Refused when locked,
 * or with no room beside it for the second part.
 */
export function takeApart(w: World, at: At): GameEvent {
  const s = w.structure(at.x, at.y);
  if (!s) return NONE;
  const parts = partsOf(w, s);
  if (!parts) return NONE;
  if (s.thing.locked) return refused(at, { why: "locked" });
  const origin = { x: s.x, y: s.y };
  const beside = outlet(w, origin, s.size);
  if (!beside) return refused(at, { why: "full" });
  const key = s.key;
  const items: { item: number; to: At }[] = [];
  const held: number[] = [];
  let copy: At | null = null;
  if (parts.kind === "level") {
    s.thing.level--;
    if (s.type === "spawner") {
      const half = Math.floor(s.thing.stock / 2);
      s.thing.stock -= half;
      const twin = w.spawners[w.addSpawner(s.thing.kind, beside.x, beside.y, half, 0)]!;
      twin.level = s.thing.level;
      twin.given = s.thing.given;
    } else if (s.type === "machine") {
      const m = s.thing;
      held.push(...heldBy(w, s.index));
      // Emptied: what it held comes out.
      m.buffer = m.buffer.map(() => 0);
      m.progress = -1;
      m.extra = false;
      m.load = -1;
      m.dist = 0;
      const i = w.addMachine(m.kind, beside.x, beside.y);
      const twin = w.machines[i]!;
      twin.level = m.level;
      if (m.a >= 0) w.setMerge(i, m.a, m.b);
      twin.energy = Math.floor(m.energy / 2);
      m.energy -= twin.energy;
      twin.dir = m.dir;
    } else {
      const c = s.thing;
      w.addContainer(c.kind, beside.x, beside.y);
      w.containers[w.containers.length - 1]!.level = c.level;
      const cap = w.capacity(s.index);
      for (; c.count > cap; c.count--) held.push(c.item);
      if (c.count === 0) c.item = -1;
    }
    copy = beside;
  } else {
    // What it held comes out; the part on its tile starts empty.
    if (s.type === "machine") held.push(...heldBy(w, s.index));
    else if (s.type === "container") for (let n = 0; n < s.thing.count; n++) held.push(s.thing.item);
    const stock = s.type === "spawner" ? s.thing.stock : 0;
    const given = s.type === "spawner" && s.thing.given;
    if (parts.kind === "target") {
      w.setMerge(s.index, -1, -1);
      w.setItem(beside.x, beside.y, parts.item);
      items.push({ item: parts.item, to: beside });
    } else {
      w.removeStructure(s);
      if (parts.kind === "upgrade") {
        const { type, kind } = parts.on;
        if (type === "spawner") w.spawners[w.addSpawner(kind, origin.x, origin.y, Math.min(stock, w.maxStock[kind]!), 0)]!.given = given;
        else if (type === "machine") w.addMachine(kind, origin.x, origin.y);
        else w.addContainer(kind, origin.x, origin.y);
        w.setItem(beside.x, beside.y, parts.item);
        items.push({ item: parts.item, to: beside });
      } else {
        w.setItem(origin.x, origin.y, parts.a);
        w.setItem(beside.x, beside.y, parts.b);
        items.push({ item: parts.a, to: origin }, { item: parts.b, to: beside });
      }
    }
  }
  const out = spill(w, origin, s.size, held);
  return { kind: "parted", at: origin, key, items, copy, spilled: out.spilled, lost: out.lost };
}

/** Whether a structure made by merging may be made now: its era has opened, or it is the goal of the era open now. */
export function buildOpen(w: World, b: BuildInfo | UpgradeInfo): boolean {
  if (b.era <= w.era) return true;
  const g = w.cat.goalBuild[w.era];
  return !!g && g.type === b.out.type && g.kind === b.out.kind;
}

/** Whether a structure made by merging may stand on the tile it is merged on: a machine needs its foundation there. */
function builds(w: World, b: BuildInfo | UpgradeInfo, at: At): boolean {
  return b.out.type !== "machine" || grounded(w, b.out.kind, at.x, at.y);
}

/** The open structure that the item on `from` would make with what is on `to` but can't for want of a foundation on `to`, or null. */
function itemBuild(w: World, from: At, to: At): BuildInfo | UpgradeInfo | null {
  const a = w.itemAt(from.x, from.y);
  if (a < 0) return null;
  const b = w.itemAt(to.x, to.y);
  const made = b >= 0 ? w.cat.build(a, b) : upgradeOf(w, to, a);
  return made && buildOpen(w, made) && !builds(w, made, to) ? made : null;
}

/** What the item on `from` dropped onto the structure on `to` would make, when it can't (its era isn't open, or the machine there is made for an item already) and the drop does nothing else; or null. */
function laterUpgrade(w: World, from: At, to: At): UpgradeInfo | null {
  const a = w.itemAt(from.x, from.y);
  const on = a >= 0 ? kindAt(w, to) : null;
  const u = on ? w.cat.upgrade(on, a) : null;
  return u && (!buildOpen(w, u) || setMachine(w, to) || w.structureAt(to.x, to.y)!.level > 0) ? u : null;
}

/**
 * Two items merge into a structure on `to` (see MadeDef), which comes
 * new: a spawner full, a machine or container empty. Making the goal of
 * the era open now opens the next one.
 */
function assemble(w: World, from: At, to: At, b: BuildInfo): GameEvent {
  w.setItem(from.x, from.y, -1);
  w.setItem(to.x, to.y, -1);
  const { type, kind } = b.out;
  const index = type === "spawner" ? w.addSpawner(kind, to.x, to.y, w.maxStock[kind]!, 0) : type === "machine" ? w.addMachine(kind, to.x, to.y) : w.addContainer(kind, to.x, to.y);
  return made(w, from, to, b.out, index, NO_SPILLS, 0);
}

const NO_SPILLS: readonly { readonly item: number; readonly to: At }[] = [];

/** A structure was made on `to`: it is remembered, and making the goal of the era open now opens the next one. */
function made(w: World, from: At, to: At, ref: StructureRef, index: number, spilled: readonly { readonly item: number; readonly to: At }[], lost: number): GameEvent {
  const key = structureKey(w.cat, ref);
  const found = !w.built.has(key);
  w.built.add(key);
  let newEra = false;
  let spawners: At[] = [];
  const goal = w.cat.goalBuild[w.era];
  if (goal && goal.type === ref.type && goal.kind === ref.kind && w.era < w.cat.eras.length - 1) {
    w.era++;
    newEra = true;
    // The structure stands on its tile: the next era's first spawner, if any, goes beside it.
    spawners = openEra(w, nearestFree(w, to), false);
  }
  return { kind: "assembled", from, to, type: ref.type, index, key, found, newEra, spawners, spilled, lost };
}

/** The items a machine holds: its inputs, a run in progress's inputs (its energy stays spent), a finished run's output, a cart's or belt's load. */
function heldBy(w: World, index: number): number[] {
  const m = w.machines[index]!;
  const held: number[] = [];
  m.inputs.forEach((id, i) => {
    for (let n = 0; n < m.buffer[i]!; n++) held.push(id);
  });
  const k = w.cat.machines[m.kind]!;
  if (k.cart === 0 && !k.belt && m.output >= 0) {
    if (m.progress >= w.work(m)) held.push(...(m.extra ? [m.output, m.output] : [m.output]));
    else if (m.progress >= 0) m.inputs.forEach((id, i) => {
      for (let n = 0; n < m.counts[i]!; n++) held.push(id);
    });
  }
  if (m.load >= 0) held.push(m.load);
  return held;
}

/** Puts items out around a structure's footprint, as everything that comes out lands (see outlet); returns where each went and how many found no room. */
function spill(w: World, corner: At, size: number, items: readonly number[]): { spilled: { item: number; to: At }[]; lost: number } {
  const spilled: { item: number; to: At }[] = [];
  for (const item of items) {
    const t = outlet(w, corner, size);
    if (!t) break;
    w.setItem(t.x, t.y, item);
    spilled.push({ item, to: t });
  }
  return { spilled, lost: items.length - spilled.length };
}

/**
 * The item on `from` is dropped onto the structure on `to` and makes a new
 * one in its place (see upgradeOf). The new one comes like one made by
 * merging, but keeps what it can of the old: a spawner's stock is full
 * anyway, an energy store's energy carries over to a new one, a
 * container's contents to a new container (up to what it holds), and it
 * stays locked if it was. Everything else it held comes out.
 */
function upgrade(w: World, from: At, to: At, u: UpgradeInfo): GameEvent {
  const s = w.structure(to.x, to.y)!;
  const at = { x: s.x, y: s.y };
  w.setItem(from.x, from.y, -1);
  const held: number[] = [];
  let energy = 0;
  let box: { item: number; count: number } | null = null;
  if (s.type === "machine") {
    held.push(...heldBy(w, s.index));
    energy = s.thing.energy;
  } else if (s.type === "container" && s.thing.item >= 0) box = { item: s.thing.item, count: s.thing.count };
  const locked = s.thing.locked;
  w.removeStructure(s);
  const { type, kind } = u.out;
  let index: number;
  if (type === "spawner") {
    index = w.addSpawner(kind, at.x, at.y, w.maxStock[kind]!, 0);
    w.spawners[index]!.locked = locked;
    w.spawners[index]!.given = s.type === "spawner" && s.thing.given;
  } else if (type === "machine") {
    index = w.addMachine(kind, at.x, at.y);
    const m = w.machines[index]!;
    if (w.cat.machines[kind]!.store > 0) m.energy = energy;
    m.locked = locked;
  } else {
    index = w.addContainer(kind, at.x, at.y);
    const c = w.containers[index]!;
    c.locked = locked;
    if (box) {
      const keep = Math.min(box.count, w.capacity(index));
      c.item = box.item;
      c.count = keep;
      for (let n = keep; n < box.count; n++) held.push(box.item);
    }
  }
  if (box && type !== "container") for (let n = 0; n < box.count; n++) held.push(box.item);
  const out = spill(w, at, 1, held);
  return made(w, from, at, u.out, index, out.spilled, out.lost);
}

/**
 * Per item id: 1 for each item the player knows `item` merges with: itself
 * (below the top level), the other half of every recipe with it that
 * they have made or bought a hint for, and of every structure merge they
 * have made. Recipes still unknown stay hidden.
 */
export function knownPartners(w: World, item: number): Uint8Array {
  const out = new Uint8Array(w.cat.key.length);
  if (w.cat.merge(item, item)) out[item] = 1;
  for (const r of w.cat.recipes) {
    if ((r.a !== item && r.b !== item) || (!w.recipes.has(r.key) && !w.hints.has(r.key))) continue;
    out[r.a === item ? r.b : r.a] = 1;
  }
  // The other half of every structure merge the player has made, while it may be made.
  for (const b of w.cat.builds) {
    if ((b.a !== item && b.b !== item) || !w.built.has(structureKey(w.cat, b.out)) || !buildOpen(w, b)) continue;
    out[b.a === item ? b.b : b.a] = 1;
  }
  return out;
}

/** Every structure `item` could be dropped onto now (see dropKind): those it makes a new structure of, machines with room for it, and containers that would store it. Belts take anything, so they aren't listed. */
export function takers(w: World, item: number): Structure[] {
  const out: Structure[] = [];
  w.spawners.forEach((s) => {
    if (upgradeOf(w, s, item)) out.push(w.structure(s.x, s.y)!);
  });
  w.machines.forEach((m, i) => {
    if (upgradeOf(w, m, item) || targetMerge(w, i, item)) return void out.push(w.structure(m.x, m.y)!);
    if (!w.cat.machines[m.kind]!.belt && room(w, i, item) >= 0) out.push(w.structure(m.x, m.y)!);
  });
  w.containers.forEach((c, i) => {
    if (upgradeOf(w, c, item) || accepts(w, i, item)) out.push(w.structure(c.x, c.y)!);
  });
  return out;
}

/** Where a structure's top-left tile goes when the tile it is held by, `from`, is dropped on `to`. */
export function dropOrigin(s: Structure, from: At, to: At): At {
  return { x: s.x + to.x - from.x, y: s.y + to.y - from.y };
}

/** An item pushed aside from `from` to `to`. */
export interface Shove {
  readonly from: At;
  readonly to: At;
}

/**
 * What a structure moving to a new footprint (top-left `o`) pushes aside,
 * one for one as items swap. Another structure only when it is unlocked,
 * of the same size and lies exactly under the new footprint: the two trade
 * places (its shove goes from `o` to the mover's top-left). Else the items
 * there, each the way back the structure came, through it, to the first
 * tile it no longer covers: for one tile a plain swap, for a bigger one
 * every item gets one of the tiles it leaves. Null when the footprint
 * can't take it: land not owned, a structure locked, of another size or
 * partly covered, or more than one.
 */
export function shoves(w: World, s: Structure, o: At): Shove[] | null {
  const other = w.structure(o.x, o.y);
  if (other && other.thing !== s.thing) {
    const clean = other.size === s.size && other.x === o.x && other.y === o.y && !other.thing.locked;
    return clean ? [{ from: o, to: { x: s.x, y: s.y } }] : null;
  }
  const dx = o.x - s.x;
  const dy = o.y - s.y;
  const covers = (x: number, y: number) => x >= o.x && x < o.x + s.size && y >= o.y && y < o.y + s.size;
  const out: Shove[] = [];
  for (let y = o.y; y < o.y + s.size; y++) {
    for (let x = o.x; x < o.x + s.size; x++) {
      if (!w.owned(x, y)) return null;
      if (w.free(x, y)) continue;
      if (w.itemAt(x, y) < 0) {
        if (w.structureAt(x, y) === s.thing) continue;
        return null;
      }
      let tx = x - dx;
      let ty = y - dy;
      while (covers(tx, ty)) {
        tx -= dx;
        ty -= dy;
      }
      out.push({ from: { x, y }, to: { x: tx, y: ty } });
    }
  }
  return out;
}

/** The input slot of a machine that takes an item and has room for it, or -1. */
function room(w: World, index: number, item: number): number {
  const m = w.machines[index]!;
  // A belt takes anything while it carries nothing.
  if (w.cat.machines[m.kind]!.belt) return m.load < 0 ? 0 : -1;
  // An energy store takes any fuel while it isn't full.
  if (w.cat.machines[m.kind]!.store > 0) return w.cat.fuel[item]! > 0 && m.energy < w.storeCap(m) ? 0 : -1;
  const slot = m.inputs.indexOf(item);
  return slot >= 0 && m.buffer[slot]! < m.counts[slot]! * m.runs ? slot : -1;
}

/** Puts an item into a machine's input slot from room(); an energy store turns fuel into energy. */
function put(w: World, index: number, slot: number, item: number): void {
  const m = w.machines[index]!;
  const kind = w.cat.machines[m.kind]!;
  if (kind.belt) {
    m.load = item;
    m.progress = 0;
  } else if (kind.store > 0) m.energy += w.fuelEnergy(item, m);
  else m.buffer[slot]!++;
}

/** Whether a machine reaches for inputs: it has room for some, or it is an energy store that isn't full. */
function wantsInput(w: World, index: number): boolean {
  const m = w.machines[index]!;
  if (w.cat.machines[m.kind]!.store > 0) return m.energy < w.storeCap(m);
  return m.output >= 0 && m.inputs.some((_, i) => m.buffer[i]! < m.counts[i]! * m.runs);
}

/** How many times as fast a spawner refills beside an energy store that boosts it (see StoreDef.boost). */
export const BOOST = 2;

/**
 * The first energy store straight next to a spawner that boosts it and has
 * the energy for its next item, or -1. A spawner that drops fuel is never
 * boosted: a camp eating from it would otherwise run on its own boost.
 */
export function boostStore(w: World, s: Spawner): number {
  if (w.cat.spawners[s.kind]!.items.some((i) => w.cat.fuel[i]! > 0)) return -1;
  for (let i = 0; i < 4; i++) {
    const c = w.machineAt(s.x + CART_DX[i]!, s.y + CART_DY[i]!);
    if (c < 0) continue;
    const k = w.cat.machines[w.machines[c]!.kind]!;
    if (k.boost > 0 && w.machines[c]!.energy >= k.boost) return c;
  }
  return -1;
}

/** The first energy store straight next to a machine holding at least `energy`, or -1. */
function energyStore(w: World, index: number, energy: number): number {
  const m = w.machines[index]!;
  const size = w.cat.machines[m.kind]!.size;
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(m, size, i);
    const c = w.machineAt(t.x, t.y);
    if (c >= 0 && w.cat.machines[w.machines[c]!.kind]!.store > 0 && w.machines[c]!.energy >= energy) return c;
  }
  return -1;
}

/** Whether a container has room for an item: it is empty, or holds that item and isn't full. */
export function accepts(w: World, index: number, item: number): boolean {
  const c = w.containers[index]!;
  return c.count === 0 || (c.item === item && c.count < w.capacity(index));
}

/** Puts an item into a container that accepts it. */
function store(w: World, index: number, item: number): void {
  const c = w.containers[index]!;
  c.item = item;
  c.count++;
}

/** Takes one item out of a non-empty container; it frees up when empty. */
function unstore(w: World, index: number): number {
  const c = w.containers[index]!;
  const item = c.item;
  if (--c.count === 0) c.item = -1;
  return item;
}

/** The player drags whatever is on `from` onto `to` (see dropKind). */
export function drag(w: World, from: At, to: At): GameEvent {
  const kind = dropKind(w, from, to);
  if (kind === "none") {
    // A machine that would be made or fit but for its foundation says so, and a structure of a later era.
    const would = from.x === to.x && from.y === to.y ? null : itemBuild(w, from, to);
    if (would) return refused(to, { why: "foundation", era: w.cat.machines[would.out.kind]!.ground });
    const later = from.x === to.x && from.y === to.y ? null : laterUpgrade(w, from, to);
    if (later) return refused(to, w.structureAt(to.x, to.y)!.level > 0 ? { why: "levelled" } : setMachine(w, to) ? { why: "set" } : { why: "later", era: later.era });
    const s = from.x === to.x && from.y === to.y ? null : w.structure(from.x, from.y);
    if (!s || s.thing.locked || !w.owned(to.x, to.y)) return NONE;
    const o = dropOrigin(s, from, to);
    const era = shoves(w, s, o) ? groundShort(w, s, o) : -1;
    return era >= 0 ? refused(to, { why: "foundation", era }) : NONE;
  }
  const s = w.structure(from.x, from.y);
  if (s) {
    const o = dropOrigin(s, from, to);
    const pair = twin(w, s, o);
    if (kind === "merge") return levelUp(w, from, s, pair!);
    const pushed = shoves(w, s, o)!;
    const other = w.structure(o.x, o.y);
    if (other && other.thing !== s.thing) {
      w.swapStructures(s, other);
      // Two equal structures whose next level isn't open yet swap, saying so.
      return { kind: "swap", from, to, items: pushed, ...(pair ? { later: w.cat.structure({ type: s.type, kind: s.thing.kind }).era + s.thing.level + 1 } : {}) };
    }
    const items = pushed.map((p) => w.itemAt(p.from.x, p.from.y));
    for (const p of pushed) w.setItem(p.from.x, p.from.y, -1);
    w.moveStructure(s, o.x, o.y);
    pushed.forEach((p, i) => w.setItem(p.to.x, p.to.y, items[i]!));
    return kind === "swap" ? { kind: "swap", from, to, items: pushed } : { kind: "move", from, to };
  }
  const a = w.itemAt(from.x, from.y);
  if (kind === "upgrade") return upgrade(w, from, to, upgradeOf(w, to, a)!);
  if (kind === "target") {
    const machine = w.machineAt(to.x, to.y);
    const [x, y] = targetMerge(w, machine, a)!;
    w.setMerge(machine, x, y);
    w.setItem(from.x, from.y, -1);
    return { kind: "targeted", from, to, machine, item: a };
  }
  if (kind === "feed") {
    const target = w.machineAt(to.x, to.y);
    put(w, target, room(w, target, a), a);
    w.setItem(from.x, from.y, -1);
    return { kind: "fed", from, to, item: a, machine: target };
  }
  if (kind === "store") {
    const target = w.containerAt(to.x, to.y);
    store(w, target, a);
    w.setItem(from.x, from.y, -1);
    return { kind: "stored", from, to, item: a, container: target };
  }
  if (kind === "move") {
    w.setItem(from.x, from.y, -1);
    w.setItem(to.x, to.y, a);
    return { kind: "move", from, to };
  }
  const b = w.itemAt(to.x, to.y);
  if (kind === "swap") {
    w.setItem(from.x, from.y, b);
    w.setItem(to.x, to.y, a);
    const made = w.cat.merge(a, b)?.item ?? -1;
    const later = made >= 0 ? w.cat.era[made]! : w.cat.build(a, b)?.era;
    return { kind: "swap", from, to, items: [{ from: to, to: from }], ...(later !== undefined ? { later } : {}) };
  }
  const result = w.cat.merge(a, b);
  if (!result) return assemble(w, from, to, w.cat.build(a, b)!);
  w.setItem(from.x, from.y, -1);
  // A merge that isn't a level up (two different items, or two top items making something) is a recipe, recorded for the journal.
  const recipe = !(a === b && result.item === a + 1 && w.cat.level[a]! >= 0);
  let found = false;
  if (recipe) {
    const rk = recipeKey(w.cat.key[a]!, w.cat.key[b]!);
    if (!w.recipes.has(rk)) {
      w.recipes.add(rk);
      found = true;
    }
  }
  const newItem = w.discover(result.item);
  if (newItem) found = true;
  w.setItem(to.x, to.y, result.item);
  let newEra = false;
  let spawners: At[] = [];
  if (result.item === w.cat.goal[w.era] && w.era < w.cat.eras.length - 1) {
    w.era++;
    newEra = true;
    spawners = openEra(w, to);
  }
  return { kind: "merge", from, to, item: result.item, recipe, newEra, found, newItem, spawners };
}

/**
 * A new era opens where its goal was made: the goal item may turn into
 * the era's first spawner (on its tile, or beside it when `onTile` is false
 * and `at` is a free tile), and the era's start spawners land on the
 * nearest free tiles (one that finds no room within reach is left out).
 */
function openEra(w: World, at: At | null, onTile = true): At[] {
  const placed: At[] = [];
  const add = (kind: number, t: At) => {
    w.spawners[w.addSpawner(kind, t.x, t.y, w.maxStock[kind]!, 0)]!.given = true;
    placed.push(t);
  };
  if (!at) return placed;
  const hearth = w.cat.fromGoal[w.era]!;
  if (hearth >= 0) {
    if (onTile) w.setItem(at.x, at.y, -1);
    add(hearth, at);
  }
  for (const kind of w.cat.starts[w.era]!) {
    const t = nearestFree(w, at);
    if (t) add(kind, t);
  }
  return placed;
}

/** Whether a tap on a tile does something of its own: a spawner drops an item, a container gives one back. */
export function tappable(w: World, at: At): boolean {
  return w.spawnerAt(at.x, at.y) >= 0 || w.containerAt(at.x, at.y) >= 0;
}

/** The player taps a spawner or container: one item from its stock comes out (see outlet). */
export function tap(w: World, at: At): GameEvent {
  const box = w.containerAt(at.x, at.y);
  if (box >= 0) {
    const c = w.containers[box]!;
    if (c.count <= 0) return refused(at, { why: "empty", refills: false });
    const to = outlet(w, c, w.cat.containers[c.kind]!.size);
    if (!to) return refused(at, { why: "full" });
    const item = unstore(w, box);
    w.setItem(to.x, to.y, item);
    return { kind: "taken", from: at, to, item, container: box };
  }
  const index = w.spawnerAt(at.x, at.y);
  if (index < 0) return NONE;
  const s = w.spawners[index]!;
  if (s.stock <= 0) return refused(at, { why: "empty", refills: true });
  const to = outlet(w, at, 1);
  if (!to) return refused(at, { why: "full" });
  const item = takeFromSpawner(w, index);
  const found = w.discover(item);
  w.setItem(to.x, to.y, item);
  return { kind: "spawn", from: at, to, item, found };
}

/**
 * Takes one item out of a spawner's stock (which must not be empty),
 * picked by weight. With research it may come out a level higher
 * (upgrade perk), or leave the stock as it was (free perk).
 */
function takeFromSpawner(w: World, index: number, usable?: (item: number) => boolean): number {
  const s = w.spawners[index]!;
  const kind = w.cat.spawners[s.kind]!;
  // At the drops' odds; with `usable`, among those it allows only (a machine takes only what it can use).
  const odds = kind.cumulative.map((c, i) => (!usable || usable(kind.items[i]!) ? c - (i > 0 ? kind.cumulative[i - 1]! : 0) : 0));
  let r = random(w.random) * odds.reduce((a, b) => a + b, 0);
  let pick = kind.items.length - 1;
  for (let i = 0; i < odds.length; i++) {
    if (odds[i]! > 0 && r < odds[i]!) {
      pick = i;
      break;
    }
    r -= odds[i]!;
  }
  let item = kind.items[pick]!;
  // Each perk draws only once researched, so a game without research runs as before.
  // Its level may drop it a level higher; each chance draws only when there is one, so a level 0 spawner rolls as before.
  const better = betterSteps(s.level);
  if (better > 0 && w.cat.level[item]! >= 0 && w.cat.level[item]! < LEVELS - 1 && random(w.random) < LEVEL_UPGRADE * better) item++;
  if (w.bonus.upgrade > 0 && w.cat.level[item]! < LEVELS - 1 && random(w.random) < bonusChance(w.bonus.upgrade)) item++;
  if (w.bonus.free > 0 && random(w.random) < bonusChance(w.bonus.free)) return item;
  if (s.stock >= w.maxStock[s.kind]!) s.timer = 0;
  s.stock--;
  return item;
}

/** What an item sells for now: its price, raised by its era's sell perk. */
export function salePrice(w: World, item: number): number {
  const era = w.cat.era[item]!;
  const bonus = w.sellBonus[era]!;
  return bonus > 0 ? Math.round(w.cat.price[item]! * (1 + bonus)) : w.cat.price[item]!;
}

/** The player sells the item on a tile for its era's currency. */
export function sell(w: World, at: At): GameEvent {
  const item = w.itemAt(at.x, at.y);
  if (item < 0) return NONE;
  const amount = salePrice(w, item);
  w.currencies[w.cat.era[item]!]! += amount;
  w.setItem(at.x, at.y, -1);
  return { kind: "sold", at, item, amount, count: 1 };
}

/** The player sells everything in a container, each item for its era's currency. */
export function sellContainer(w: World, index: number): GameEvent {
  const c = w.containers[index];
  if (!c || c.count <= 0) return NONE;
  const item = c.item;
  const count = c.count;
  const amount = salePrice(w, item) * count;
  w.currencies[w.cat.era[item]!]! += amount;
  c.count = 0;
  c.item = -1;
  return { kind: "sold", at: { x: c.x, y: c.y }, item, amount, count };
}

/** The highest level Declutter may sell up to: below the top, so top items stay for research. */
export const DECLUTTER_MAX = LEVELS - 2;

/** What a bulk sale of loose items would do: the tiles it clears, what it pays per era index, and how many building materials it keeps. */
export interface ClearPlan {
  readonly tiles: readonly At[];
  readonly money: readonly number[];
  readonly kept: number;
}

/** Plans a sale of the loose items on the land that `pick` chooses; with `keep`, building materials (see Catalog.material) stay and are counted. */
function planClear(w: World, pick: (item: number) => boolean, keep: boolean): ClearPlan {
  const tiles: At[] = [];
  const money = w.cat.eras.map(() => 0);
  let kept = 0;
  for (let i = 0; i < w.cells.length; i++) {
    const item = w.cells[i]! - 1;
    if (item < 0 || !pick(item)) continue;
    if (keep && w.cat.material[item]) {
      kept++;
      continue;
    }
    tiles.push({ x: i % MAP, y: Math.floor(i / MAP) });
    money[w.cat.era[item]!]! += salePrice(w, item);
  }
  return { tiles, money, kept };
}

/** Declutter's plan: every loose chain item up to `level` (at most DECLUTTER_MAX; never a plan), keeping building materials if `keep`. */
export function declutterPlan(w: World, level: number, keep: boolean): ClearPlan {
  const top = Math.min(level, DECLUTTER_MAX);
  return planClear(w, (item) => w.cat.level[item]! >= 0 && w.cat.level[item]! <= top, keep);
}

/** Sells what a plan clears, as planned now. */
function clear(w: World, plan: ClearPlan): GameEvent {
  if (plan.tiles.length === 0) return NONE;
  const items = plan.tiles.map((at) => w.itemAt(at.x, at.y));
  plan.tiles.forEach((at) => w.setItem(at.x, at.y, -1));
  plan.money.forEach((m, e) => (w.currencies[e]! += m));
  return { kind: "cleared", tiles: plan.tiles, items, money: plan.money };
}

/** The player sells every loose item up to `level` in one go (Declutter), keeping building materials if `keep`. */
export function declutter(w: World, level: number, keep: boolean): GameEvent {
  return clear(w, declutterPlan(w, level, keep));
}

/** How many loose copies of an item lie on the land. */
export function looseCount(w: World, item: number): number {
  const cell = item + 1;
  let n = 0;
  for (let i = 0; i < w.cells.length; i++) if (w.cells[i] === cell) n++;
  return n;
}

/** The player sells every loose copy of an item. */
export function sellAllLike(w: World, item: number): GameEvent {
  return clear(w, planClear(w, (id) => id === item, false));
}

const NO_ITEMS: readonly ItemCost[] = [];

/**
 * What something costs, or what selling something pays: an amount of each
 * era's currency (by era index), and items. Every price in the game has
 * this one shape, so paying, checking and showing a price work the same
 * for machines, containers, upgrades, land and hints.
 */
export interface Cost {
  readonly money: readonly number[];
  readonly items: readonly ItemCost[];
}

/** What selling something pays (see refund). */
export type Refund = Cost;

/** A cost of `amount` in one era's currency, plus `items`. */
export function costIn(w: World, era: number, amount: number, items: readonly ItemCost[] = NO_ITEMS): Cost {
  const money = w.cat.eras.map(() => 0);
  money[era] = amount;
  return { money, items };
}

/** The first thing a cost needs that the player lacks: an item, else an era's currency (by index); null when they can pay it all. */
export function shortOf(w: World, cost: Cost): { readonly item: ItemCost } | { readonly era: number } | null {
  const item = missingItem(w, cost.items);
  if (item) return { item };
  const era = cost.money.findIndex((m, e) => w.currencies[e]! < m);
  return era >= 0 ? { era } : null;
}

/** Whether the player can pay a cost. */
export function canPay(w: World, cost: Cost): boolean {
  return shortOf(w, cost) === null;
}

/** Pays a cost the player can pay (check with canPay first): the currencies, then the items (see payItems). */
function pay(w: World, cost: Cost): void {
  cost.money.forEach((m, e) => (w.currencies[e]! -= m));
  payItems(w, cost.items);
}

/** Share of what a spawner, machine or container cost that selling it pays back. */
export const SELL_BACK = 0.5;

/**
 * What selling the thing on a tile would pay, or null when there is nothing
 * there to sell. An item pays its price. A spawner, machine or container pays
 * back SELL_BACK of its cost, rounded down: what building it again would
 * cost (currency and items, upgrades included; a spawner's plan counted at
 * what it sells for), so selling and buying back never gains anything.
 * Whatever it holds sells at full price. A start spawner pays nothing: it
 * goes back on the map for free. The last machine of a kind built from a
 * plan gives back its plan instead of a price.
 */
export function refund(w: World, at: At): Refund | null {
  const cat = w.cat;
  const item = w.itemAt(at.x, at.y);
  const money = cat.eras.map(() => 0);
  if (item >= 0) {
    money[cat.era[item]!] = salePrice(w, item);
    return { money, items: NO_ITEMS };
  }
  // The structure's cost, paid back in part; what it holds, in full.
  const cost = cat.eras.map(() => 0);
  const back = new Map<number, number>();
  let plan = -1;
  const costItems = (list: readonly ItemCost[]) => {
    for (const c of list) back.set(c.item, (back.get(c.item) ?? 0) + c.count);
  };
  const held = (id: number, count: number) => {
    if (id >= 0 && count > 0) money[cat.era[id]!]! += salePrice(w, id) * count;
  };
  const s = w.structure(at.x, at.y);
  if (!s) return null;
  if (s.type === "spawner") {
    const k = cat.spawners[s.thing.kind]!;
    if (!k.start) {
      cost[k.era]! += spawnerPriceAfter(w, s.thing.kind, spawnersOf(w, s.thing.kind) - 1);
      cost[cat.era[k.plan]!]! += salePrice(w, k.plan);
    }
  } else if (s.type === "machine") {
    const m = s.thing;
    const k = cat.machines[m.kind]!;
    const others = machinesOf(w, m.kind) - 1;
    cost[k.era]! += machinePriceAfter(w, m.kind, others);
    if (others > 0) costItems(k.items);
    else if (k.plan >= 0) plan = k.plan;
    m.inputs.forEach((id, i) => held(id, m.buffer[i]!));
    // A finished run waiting for room.
    if (m.output >= 0 && m.progress >= w.work(m)) held(m.output, m.extra ? 2 : 1);
    held(m.load, 1);
  } else {
    const c = s.thing;
    const k = cat.containers[c.kind]!;
    const others = containersOf(w, c.kind) - 1;
    cost[k.era]! += containerPriceAfter(w, c.kind, others);
    if (others > 0) costItems(k.items);
    for (let l = 0; l < c.level; l++) {
      cost[k.era]! += k.upgradePrice * 2 ** l;
      costItems(k.upgradeItems[l] ?? NO_ITEMS);
    }
    held(c.item, c.count);
  }
  cost.forEach((c, e) => (money[e]! += Math.floor(c * SELL_BACK)));
  // The last machine of a kind with a plan gives the plan back whole, so it can be built again.
  const items: ItemCost[] = plan >= 0 ? [{ item: plan, count: 1 }] : [];
  for (const [id, count] of back) {
    const n = Math.floor(count * SELL_BACK);
    if (n > 0) items.push({ item: id, count: n });
  }
  return { money, items };
}

/**
 * The player sells whatever is on a tile (see refund). A structure leaves
 * the map; items it gives back land as everything that comes out does (see
 * outlet), the tiles it covered first; any that find no room at all are
 * lost. One locked in place isn't sold. A start spawner keeps its stock
 * and refill timer for when it is put back.
 */
export function sellAt(w: World, at: At): GameEvent {
  if (w.itemAt(at.x, at.y) >= 0) return sell(w, at);
  const s = w.structure(at.x, at.y);
  if (!s) return NONE;
  if (s.thing.locked) return refused(at, { why: "locked" });
  const r = refund(w, at)!;
  if (s.type === "spawner" && w.cat.spawners[s.thing.kind]!.start) w.parked.set(s.thing.kind, { stock: s.thing.stock, timer: s.thing.timer });
  const origin = { x: s.x, y: s.y };
  const { key, size } = s;
  w.removeStructure(s);
  r.money.forEach((m, e) => (w.currencies[e]! += m));
  const placed: At[] = [];
  for (const c of r.items) {
    for (let n = 0; n < c.count; n++) {
      const to = outlet(w, origin, size, true);
      if (!to) break;
      w.setItem(to.x, to.y, c.item);
      placed.push(to);
    }
  }
  return { kind: "dismantled", at: origin, key, size, money: r.money, items: placed };
}

/**
 * The player locks the structure on a tile in place, or unlocks it: a
 * locked one can't be moved or sold, but still works, takes items and
 * gives them out as before.
 */
export function setLocked(w: World, at: At, locked: boolean): GameEvent {
  const s = w.structureAt(at.x, at.y);
  if (!s || s.locked === locked) return NONE;
  s.locked = locked;
  return { kind: "locked", at, locked };
}

/** How many of an item the player has: lying on their land and in containers. */
export function itemsHeld(w: World, item: number): number {
  let n = 0;
  for (const c of w.containers) if (c.item === item) n += c.count;
  const cell = item + 1;
  for (let i = 0; i < w.cells.length; i++) if (w.cells[i] === cell) n++;
  return n;
}

/** The first item of a cost the player hasn't enough of, or null when they have it all. */
export function missingItem(w: World, cost: readonly ItemCost[]): ItemCost | null {
  for (const c of cost) if (itemsHeld(w, c.item) < c.count) return c;
  return null;
}

/** Takes the items of a cost the player has (check with missingItem first): out of containers first, then off the land in reading order. */
function payItems(w: World, cost: readonly ItemCost[]): void {
  for (const c of cost) {
    let left = c.count;
    for (let i = 0; i < w.containers.length && left > 0; i++) {
      const box = w.containers[i]!;
      if (box.item !== c.item) continue;
      const take = Math.min(left, box.count);
      left -= take;
      box.count -= take;
      if (box.count === 0) box.item = -1;
    }
    const cell = c.item + 1;
    for (let i = 0; i < w.cells.length && left > 0; i++) {
      if (w.cells[i] !== cell) continue;
      w.cells[i] = 0;
      left--;
    }
  }
}

/** Items the next machine of a kind costs: none for the first of its kind. */
export function machineItems(w: World, kind: number): readonly ItemCost[] {
  const k = w.cat.machines[kind]!;
  if (w.machines.some((m) => m.kind === kind)) return k.items;
  // The first of a kind with a plan costs the plan.
  return k.plan >= 0 ? [{ item: k.plan, count: 1 }] : NO_ITEMS;
}

/** Items the next container of a kind costs: none for the first of its kind. */
export function containerItems(w: World, kind: number): readonly ItemCost[] {
  return w.containers.some((c) => c.kind === kind) ? w.cat.containers[kind]!.items : NO_ITEMS;
}

/** Items a container's next upgrade costs. */
export function upgradeItems(w: World, index: number): readonly ItemCost[] {
  const c = w.containers[index]!;
  return w.cat.containers[c.kind]!.upgradeItems[c.level] ?? NO_ITEMS;
}

/** Whether the player may buy a container kind yet: its era has been reached. */
export function containerUnlocked(w: World, kind: number): boolean {
  return w.cat.containers[kind]!.era <= w.era;
}

/** Price of the next container of a kind, in its era's currency; grows like a machine's. */
export function containerPrice(w: World, kind: number): number {
  return containerPriceAfter(w, kind, containersOf(w, kind));
}

function containersOf(w: World, kind: number): number {
  let n = 0;
  for (const c of w.containers) if (c.kind === kind) n++;
  return n;
}

/** Price of a container of a kind with `built` of them already on the map. */
function containerPriceAfter(w: World, kind: number, built: number): number {
  return Math.round(w.cat.containers[kind]!.price * MACHINE_PRICE_GROWTH ** built);
}

/** What the next container of a kind costs: its price in its era's currency, and items (none for the first). */
export function containerCost(w: World, kind: number): Cost {
  return costIn(w, w.cat.containers[kind]!.era, containerPrice(w, kind), containerItems(w, kind));
}

export function canPlaceContainer(w: World, kind: number, at: At): boolean {
  return containerUnlocked(w, kind) && w.fits(at.x, at.y, w.cat.containers[kind]!.size);
}

/** The player buys a container and places it on a free tile. */
export function buildContainer(w: World, kind: number, at: At): GameEvent {
  if (w.cat.containers[kind]!.made || !canPlaceContainer(w, kind, at)) return NONE;
  const cost = containerCost(w, kind);
  const no = unpaid(w, cost, at);
  if (no) return no;
  pay(w, cost);
  const container = w.addContainer(kind, at.x, at.y);
  return { kind: "placed", at, container, cost: cost.money[w.cat.containers[kind]!.era]! };
}

/** Price of a container's next upgrade, or 0 when it has them all. */
export function upgradePrice(w: World, index: number): number {
  const c = w.containers[index]!;
  const k = w.cat.containers[c.kind]!;
  return c.level >= k.upgrades ? 0 : k.upgradePrice * 2 ** c.level;
}

/** What a container's next upgrade costs, or null when it has them all. */
export function upgradeCost(w: World, index: number): Cost | null {
  const price = upgradePrice(w, index);
  return price > 0 ? costIn(w, w.cat.containers[w.containers[index]!.kind]!.era, price, upgradeItems(w, index)) : null;
}

/** The player upgrades a container: it holds twice as much. */
export function upgradeContainer(w: World, index: number): GameEvent {
  const c = w.containers[index];
  const cost = c ? upgradeCost(w, index) : null;
  if (!c || !cost) return NONE;
  const no = unpaid(w, cost, { x: c.x, y: c.y });
  if (no) return no;
  pay(w, cost);
  c.level++;
  return { kind: "upgraded", container: index, cost: cost.money[w.cat.containers[c.kind]!.era]! };
}

/** Price of a ring's first plot, in base values of its era (see EraDef.baseValue). [proposal] */
export const PLOT_BASE = 6;
/** Growth of a plot's price with each plot of its ring already owned. [proposal] */
export const PLOT_GROWTH = 1.07;

/**
 * The era whose currency a plot is bought with: its ring's (ring k opens
 * with era k − 1, see plotRing); -1 for the start land.
 */
export function plotEra(px: number, py: number): number {
  return plotRing(px, py) - 1;
}

/**
 * Price of a plot in its ring's era's currency: each ring starts at
 * PLOT_BASE of that era's base value and grows with each plot of it owned,
 * so later rings are dear in their own currency, and land skipped in an
 * earlier era stays at that era's prices.
 */
export function plotPrice(w: World, px: number, py: number): number {
  const ring = plotRing(px, py);
  const era = w.cat.eras[ring - 1]!;
  return Math.round((era.baseValue * PLOT_BASE * PLOT_GROWTH ** w.ownedInRing(ring)) / (1 + w.bonus.land));
}

/** Whether a plot's ring is open: its era has been reached. */
export function plotOpen(w: World, px: number, py: number): boolean {
  const era = plotEra(px, py);
  return era >= 0 && era <= w.era;
}

/** Whether a plot can be bought: on the map, not owned, its ring open, next to owned land. */
export function canBuyPlot(w: World, px: number, py: number): boolean {
  if (px < 0 || py < 0 || px >= PLOTS || py >= PLOTS || w.plots[py * PLOTS + px] || !plotOpen(w, px, py)) return false;
  return plotNextToLand(w, px, py);
}

/** Whether a plot touches owned land along a side. */
export function plotNextToLand(w: World, px: number, py: number): boolean {
  const near = (x: number, y: number) => x >= 0 && y >= 0 && x < PLOTS && y < PLOTS && w.plots[y * PLOTS + x] === 1;
  return near(px - 1, py) || near(px + 1, py) || near(px, py - 1) || near(px, py + 1);
}

/** What a plot costs: its price in its ring's era's currency, no items. */
export function plotCost(w: World, px: number, py: number): Cost {
  return costIn(w, plotEra(px, py), plotPrice(w, px, py));
}

export function buyPlot(w: World, px: number, py: number): GameEvent {
  if (!canBuyPlot(w, px, py)) return NONE;
  const cost = plotCost(w, px, py);
  const no = unpaid(w, cost);
  if (no) return no;
  pay(w, cost);
  w.plots[py * PLOTS + px] = 1;
  const era = plotEra(px, py);
  return { kind: "plot", px, py, era, cost: cost.money[era]! };
}

/**
 * The foundation the player lays now: the newest era reached that brings
 * one, or -1 before any. Laying it over an older one replaces that.
 */
export function foundationEra(w: World): number {
  for (let e = w.era; e >= 0; e--) if (w.cat.foundation[e]! >= 0) return e;
  return -1;
}

/** What one tile of an era's foundation costs: one of its item, no money. */
export function foundationCost(w: World, era: number): Cost {
  return costIn(w, era, 0, [{ item: w.cat.foundation[era]!, count: 1 }]);
}

/** Whether a machine of a kind could stand with its top-left tile at (x, y): every tile has its foundation or a later one. */
export function grounded(w: World, kind: number, x: number, y: number): boolean {
  const k = w.cat.machines[kind]!;
  if (k.ground < 0) return true;
  for (let dy = 0; dy < k.size; dy++) for (let dx = 0; dx < k.size; dx++) if (w.groundAt(x + dx, y + dy) < k.ground) return false;
  return true;
}

/**
 * The foundation a structure moving to top-left `o` lacks there, as the
 * era it needs, or -1 when it has what it needs: a machine needs its
 * foundation under its new footprint, and one it trades places with (see
 * shoves) needs it where the mover was.
 */
function groundShort(w: World, s: Structure, o: At): number {
  if (s.type === "machine" && !grounded(w, s.thing.kind, o.x, o.y)) return w.cat.machines[s.thing.kind]!.ground;
  const other = w.structure(o.x, o.y);
  if (other && other.thing !== s.thing && other.type === "machine" && !grounded(w, other.thing.kind, s.x, s.y)) return w.cat.machines[other.thing.kind]!.ground;
  return -1;
}

/** The item taking an era's foundation off a tile gives back: its item one level down, half its worth. */
export function foundationBack(w: World, era: number): number {
  return w.cat.foundation[era]! - 1;
}

/** Puts what a foundation taken off `at` gives back on the tile itself if it is free, else beside it (see outlet); null when there is no room. */
function giveBack(w: World, at: At, item: number): At | null {
  const to = w.free(at.x, at.y) ? at : outlet(w, at, 1);
  if (to) w.setItem(to.x, to.y, item);
  return to;
}

/**
 * The player lays the current foundation (see foundationEra) on a tile of
 * their land, whatever lies or stands on it, paying its item. An older
 * foundation there is replaced and gives back what taking it off would.
 */
export function layFoundation(w: World, at: At): GameEvent {
  const era = foundationEra(w);
  const old = w.groundAt(at.x, at.y);
  if (era < 0 || !w.owned(at.x, at.y) || old >= era) return NONE;
  const cost = foundationCost(w, era);
  const no = unpaid(w, cost, at);
  if (no) return no;
  pay(w, cost);
  w.ground[at.y * MAP + at.x] = era + 1;
  const item = old >= 0 ? foundationBack(w, old) : -1;
  const to = item >= 0 ? giveBack(w, at, item) : null;
  return { kind: "ground", at, era, item: to ? item : -1, to };
}

/**
 * The player takes the foundation off a tile: it gives back its item one
 * level down (see foundationBack), on the tile or beside it, lost when
 * there is no room. Not from under a machine that needs it.
 */
export function removeFoundation(w: World, at: At): GameEvent {
  const old = w.groundAt(at.x, at.y);
  if (old < 0) return NONE;
  const m = w.machineAt(at.x, at.y);
  if (m >= 0 && w.cat.machines[w.machines[m]!.kind]!.ground >= 0) return refused(at, { why: "standing" });
  w.ground[at.y * MAP + at.x] = 0;
  const item = foundationBack(w, old);
  const to = giveBack(w, at, item);
  return { kind: "ground", at, era: -1, item: to ? item : -1, to };
}

/** What a hint costs per level of its two ingredients, in its era's currency. [proposal] */
export const HINT_PER_LEVEL = 2;

/**
 * Price of the next hint for an era's recipes, in that era's currency:
 * HINT_PER_LEVEL for each level of its two ingredients, so deep recipes cost
 * more, but only in step with their depth. Not what the ingredients sell for:
 * sale prices triple per level, which made hints for plans that need a top
 * item cost several times the spawner they lead to. At least 1, as two
 * level-0 ingredients add up to nothing. It doesn't grow with hints bought.
 * 0 if there is no hint to buy.
 */
export function hintPrice(w: World, era: number): number {
  const r = nextHint(w, era);
  if (!r) return 0;
  const levels = w.cat.level[r.a]! + w.cat.level[r.b]!;
  return Math.max(1, Math.round((HINT_PER_LEVEL * levels) / (1 + w.bonus.hints)));
}

/**
 * Whether the player can get an item from what they have: an owned spawner
 * drops its chain at that level or below, or they have made an item of its
 * chain at that level or below (merging climbs from there). Hints bought
 * don't count; the item has to have been made.
 */
export function itemReachable(w: World, item: number): boolean {
  const cat = w.cat;
  const first = item - cat.level[item]!;
  for (let id = first; id <= item; id++) if (w.discovered[id] === 1) return true;
  for (const s of w.spawners) for (const id of cat.spawners[s.kind]!.items) if (id >= first && id <= item) return true;
  return false;
}

/** The recipe a hint for this era would reveal: the first in content order not made or hinted yet whose ingredients are both reachable; null if none. */
export function nextHint(w: World, era: number): RecipeInfo | null {
  if (era > w.era) return null;
  for (const r of w.cat.recipes) {
    if (r.era !== era || w.recipes.has(r.key) || w.hints.has(r.key)) continue;
    if (itemReachable(w, r.a) && itemReachable(w, r.b)) return r;
  }
  return null;
}

/** What the next hint for an era costs, or null when there is none to buy. */
export function hintCost(w: World, era: number): Cost | null {
  return nextHint(w, era) ? costIn(w, era, hintPrice(w, era)) : null;
}

/** Buys a hint for an era: reveals the two ingredients of nextHint() in the journal. */
export function buyHint(w: World, era: number): GameEvent {
  const r = nextHint(w, era);
  const cost = hintCost(w, era);
  if (!r || !cost) return NONE;
  const no = unpaid(w, cost);
  if (no) return no;
  pay(w, cost);
  w.hints.add(r.key);
  return { kind: "hint", recipe: r.key, era, cost: cost.money[era]! };
}

/** Whether an item can be researched with: a chain's top item, whose chain has a perk. */
export function researchable(w: World, item: number): boolean {
  return item >= 0 && w.cat.level[item] === LEVELS - 1 && w.cat.chains[w.cat.chain[item]!]!.perk !== null;
}

/** The player researches with the top item on a tile instead of selling it: it is used up and its chain's perk grows a step. */
export function research(w: World, at: At): GameEvent {
  const item = w.itemAt(at.x, at.y);
  if (!researchable(w, item)) return NONE;
  const chain = w.cat.chain[item]!;
  w.setItem(at.x, at.y, -1);
  w.researchChain(chain);
  return { kind: "researched", at, item, chain, count: w.research[chain]! };
}

/** Growth of a machine's price with each one of its kind already built. [proposal] */
export const MACHINE_PRICE_GROWTH = 1.5;

/** Whether the player may buy a machine yet: the item it waits for has been made. */
export function machineUnlocked(w: World, kind: number): boolean {
  const k = w.cat.machines[kind]!;
  return k.era <= w.era && (k.unlock < 0 || w.discovered[k.unlock] === 1);
}

/** Price of the next machine of a kind, in its era's currency. */
export function machinePrice(w: World, kind: number): number {
  return machinePriceAfter(w, kind, machinesOf(w, kind));
}

function machinesOf(w: World, kind: number): number {
  let n = 0;
  for (const m of w.machines) if (m.kind === kind) n++;
  return n;
}

/** Price of a machine of a kind with `built` of them already on the map; belts all cost the same. */
function machinePriceAfter(w: World, kind: number, built: number): number {
  const k = w.cat.machines[kind]!;
  if (k.plan >= 0 && built === 0) return 0; // its plan pays for it
  return Math.round((k.price * (k.belt ? 1 : MACHINE_PRICE_GROWTH ** built)) / (1 + w.bonus.build));
}

/** Whether a machine could be placed with its top-left tile at `at`. */
export function canBuild(w: World, kind: number, at: At): boolean {
  return machineUnlocked(w, kind) && w.fits(at.x, at.y, w.cat.machines[kind]!.size) && grounded(w, kind, at.x, at.y);
}

/** What the next machine of a kind costs: its price in its era's currency, and items (none for the first). */
export function machineCost(w: World, kind: number): Cost {
  return costIn(w, w.cat.machines[kind]!.era, machinePrice(w, kind), machineItems(w, kind));
}

/** The player buys a machine and places it with its top-left tile at `at`. */
export function build(w: World, kind: number, at: At): GameEvent {
  if (w.cat.machines[kind]!.made || !canBuild(w, kind, at)) return NONE;
  const cost = machineCost(w, kind);
  const no = unpaid(w, cost, at);
  if (no) return no;
  pay(w, cost);
  const machine = w.addMachine(kind, at.x, at.y);
  return { kind: "built", at, machine, cost: cost.money[w.cat.machines[kind]!.era]! };
}

/**
 * What a merge a + b would make on a workbench once the frontier allows
 * it, or -1: the player has made that merge by hand (a recipe they made,
 * or two of an item they have) and it makes an item (not a spawner) below
 * the top level.
 */
function benchOutput(w: World, a: number, b: number): number {
  const out = w.cat.merge(a, b);
  if (!out || w.cat.level[out.item]! < 0 || w.cat.level[out.item]! >= LEVELS - 1) return -1;
  const made = a === b ? w.discovered[out.item] === 1 : w.recipes.has(recipeKey(w.cat.key[a]!, w.cat.key[b]!));
  return made ? out.item : -1;
}

/**
 * Whether a workbench may be set to merge a and b: the player has made
 * that merge by hand, it makes an item, and the frontier rule holds: the
 * level above its result has been made too.
 */
export function canMergeOnBench(w: World, a: number, b: number): boolean {
  const out = benchOutput(w, a, b);
  return out >= 0 && w.discovered[out + 1] === 1;
}

/** Every merge made by hand that a workbench may make or will once the level above its result is made, as [a, b] item pairs, in a fixed order. */
function handMerges(w: World): [number, number][] {
  const out: [number, number][] = [];
  for (let id = 0; id < w.cat.key.length; id++) if (benchOutput(w, id, id) >= 0) out.push([id, id]);
  for (const r of w.cat.recipes) if (benchOutput(w, r.a, r.b) >= 0) out.push([r.a, r.b]);
  return out;
}

/** Every merge a workbench may be set to now, as [a, b] item pairs. */
export function benchMerges(w: World): [number, number][] {
  return handMerges(w).filter(([a, b]) => canMergeOnBench(w, a, b));
}

/** Every merge made by hand that waits only for the frontier: the level above its result hasn't been made yet. */
export function benchLocked(w: World): [number, number][] {
  return handMerges(w).filter(([a, b]) => !canMergeOnBench(w, a, b));
}

/**
 * The player sets a workbench to a merge (or unsets it with -1). What it
 * holds comes out: its inputs, those a run in progress took (its energy
 * stays spent), and a finished run's output. Each lands as everything
 * that comes out does (see outlet); those that find no room at all are
 * thrown away. Choosing the merge it is already set to changes nothing.
 */
export function setBench(w: World, index: number, a: number, b: number): GameEvent {
  const m = w.machines[index];
  if (!m || !w.cat.machines[m.kind]!.workbench) return NONE;
  if (a >= 0 && !canMergeOnBench(w, a, b)) return NONE;
  const keep = a < 0 ? m.a < 0 : (m.a === a && m.b === b) || (m.a === b && m.b === a);
  if (keep) return { kind: "bench", machine: index, output: m.output, items: NO_IDS, to: NO_TILES, lost: 0 };
  const held = heldBy(w, index);
  w.setMerge(index, a, b);
  const out = spill(w, m, w.cat.machines[m.kind]!.size, held);
  const items = out.spilled.map((p) => p.item);
  const to = out.spilled.map((p) => p.to);
  return { kind: "bench", machine: index, output: m.output, items, to, lost: out.lost };
}

const NO_IDS: readonly number[] = [];
const NO_TILES: readonly At[] = [];

/** What a machine is doing: unset (a workbench, or an energy store), waiting for inputs, noEnergy (inputs there, no energy store touching it with enough), working, or done with no free tile for its output. */
export type MachineStatus = "unset" | "waiting" | "noEnergy" | "working" | "blocked";

export function machineStatus(w: World, index: number): MachineStatus {
  const m = w.machines[index]!;
  if (w.cat.machines[m.kind]!.cart > 0) return cartStatus(w, index);
  if (w.cat.machines[m.kind]!.belt) return m.load < 0 ? "waiting" : m.progress < w.work(m) ? "working" : "blocked";
  if (m.output < 0) return "unset";
  if (m.progress < 0) return hasInputs(m) && w.cat.machines[m.kind]!.energy > 0 ? "noEnergy" : "waiting";
  return m.progress >= w.work(m) ? "blocked" : "working";
}

/**
 * Whether a machine or cart that uses energy has none to start its next run
 * or trip: it isn't under way, and no energy store touching it holds enough.
 * Unlike machineStatus's noEnergy, it doesn't wait for the inputs to be
 * there; a workbench not set yet needs nothing.
 */
export function starved(w: World, index: number): boolean {
  const m = w.machines[index]!;
  const kind = w.cat.machines[m.kind]!;
  if (kind.energy === 0 || m.progress >= 0 || (kind.cart === 0 && m.output < 0)) return false;
  return energyStore(w, index, kind.energy) < 0;
}

/** Whether a machine holds every input for a run (a producer always does). */
function hasInputs(m: Machine): boolean {
  for (let i = 0; i < m.inputs.length; i++) if (m.buffer[i]! < m.counts[i]!) return false;
  return true;
}

const NO_EVENTS: readonly GameEvent[] = [];

/** A machine reaches for one item next to it every this many ticks. */
export const PULL_TICKS = 5;

/**
 * Advances the world by one tick: spawners refill, machines take inputs
 * from next to them and work. Returns what machines took and made, for
 * the scene to show.
 */
export function step(w: World): readonly GameEvent[] {
  w.tick++;
  for (const s of w.spawners) {
    if (s.stock >= w.maxStock[s.kind]!) continue;
    const store = boostStore(w, s);
    s.timer += store >= 0 ? BOOST : 1;
    if (s.timer >= w.refill(s)) {
      s.timer = 0;
      s.stock++;
      if (store >= 0) w.machines[store]!.energy -= w.cat.machines[w.machines[store]!.kind]!.boost;
    }
  }
  let events: GameEvent[] | null = null;
  for (let i = 0; i < w.machines.length; i++) {
    if (w.cat.machines[w.machines[i]!.kind]!.cart > 0) {
      const e = drive(w, i);
      if (e) (events ??= []).push(e);
      continue;
    }
    if (w.cat.machines[w.machines[i]!.kind]!.belt) {
      const e = convey(w, i);
      if (e) (events ??= []).push(e);
      continue;
    }
    // Machines take turns reaching, so their pulls spread over the ticks.
    const p = (w.tick + i) % PULL_TICKS === 0 ? pull(w, i) : null;
    if (p) (events ??= []).push(p);
    const e = work(w, i);
    if (e) (events ??= []).push(e);
  }
  return events ?? NO_EVENTS;
}

/**
 * How many ticks until step() may do more than count: refill timers,
 * runs in progress and the tick itself. 1 means the very next step;
 * Infinity, that nothing happens until the player acts. The steps before
 * that one change nothing else, so skip() may jump over them.
 */
export function quietTicks(w: World): number {
  let next = Infinity;
  for (const s of w.spawners) {
    if (s.stock < w.maxStock[s.kind]!) next = Math.min(next, Math.max(1, Math.ceil((w.refill(s) - s.timer) / (boostStore(w, s) >= 0 ? BOOST : 1))));
  }
  for (let i = 0; i < w.machines.length && next > 1; i++) {
    const m = w.machines[i]!;
    if (w.cat.machines[m.kind]!.cart > 0) {
      next = Math.min(next, cartQuiet(w, i));
      continue;
    }
    if (w.cat.machines[m.kind]!.belt) {
      next = Math.min(next, beltQuiet(w, i));
      continue;
    }
    // Machine i reaches on the steps where (tick + i) is a multiple of PULL_TICKS.
    if (pullSource(w, i)) next = Math.min(next, PULL_TICKS - ((w.tick + i) % PULL_TICKS));
    if (m.output < 0) continue;
    const kind = w.cat.machines[m.kind]!;
    const ticks = w.work(m);
    if (m.progress < 0) {
      if (hasInputs(m) && (kind.energy <= 0 || energyStore(w, i, kind.energy) >= 0)) next = 1;
    } else if (m.progress < ticks) next = Math.min(next, ticks - m.progress);
    else if (outputTarget(w, i, kind.size)) next = 1;
  }
  return next;
}

/**
 * Runs `n` steps that quietTicks() says only count, all at once: the same
 * world as calling step() n times. `n` must be below quietTicks(w).
 */
export function skip(w: World, n: number): void {
  w.tick += n;
  for (const s of w.spawners) if (s.stock < w.maxStock[s.kind]!) s.timer += n * (boostStore(w, s) >= 0 ? BOOST : 1);
  for (const m of w.machines) {
    // A goal machine waiting with runs in a row counts the wait (see work).
    const k = w.cat.machines[m.kind]!;
    if (k.goalRuns > 0 && m.progress < 0 && m.streak > 0 && (m.idle += n) > k.goalWait) m.streak = m.idle = 0;
    if (w.cat.machines[m.kind]!.cart > 0) {
      // On the way there or back; never while waiting at the end with its load (see cartQuiet).
      if (m.progress >= 0 && !(m.load >= 0 && m.progress === m.dist * w.work(m))) m.progress += n;
    } else if (w.cat.machines[m.kind]!.belt) {
      if (m.load >= 0 && m.progress < w.work(m)) m.progress += n;
    } else if (m.output >= 0 && m.progress >= 0 && m.progress < w.work(m)) m.progress += n;
  }
}

/**
 * One tick of one machine: start a run when every input is there (a
 * producer always can), count it down, and when done put the output away
 * (see outputTarget). With nowhere to put it, it waits, done, and tries
 * again next tick (back-pressure).
 */
function work(w: World, index: number): GameEvent | null {
  const m = w.machines[index]!;
  if (m.output < 0) return null; // a workbench not set yet
  const kind = w.cat.machines[m.kind]!;
  if (m.progress < 0) {
    // A goal machine waiting too long between runs starts its count over.
    if (kind.goalRuns > 0 && m.streak > 0 && ++m.idle > kind.goalWait) m.streak = m.idle = 0;
    if (!hasInputs(m)) return null;
    // A run takes its energy from an energy store touching the machine.
    if (kind.energy > 0) {
      const source = energyStore(w, index, kind.energy);
      if (source < 0) return null;
      w.machines[source]!.energy -= kind.energy;
    }
    for (let i = 0; i < m.inputs.length; i++) m.buffer[i]! -= m.counts[i]!;
    m.progress = 0;
  }
  const ticks = w.work(m);
  if (m.progress < ticks) m.progress++;
  if (m.progress < ticks) return null;
  if (kind.goalRuns > 0 && m.streak < kind.goalRuns) {
    // A goal machine's run counts towards its row; the last one makes the goal.
    m.streak++;
    m.idle = 0;
    if (m.streak < kind.goalRuns) {
      m.progress = -1;
      return { kind: "ran", machine: index, streak: m.streak };
    }
  }
  const out = outputTarget(w, index, kind.size);
  if (!out) return null;
  if (kind.goalRuns > 0) m.streak = 0;
  // Its level, or the double perk: now and then a run makes a second item.
  const better = betterSteps(m.level);
  if (m.extra) m.extra = false;
  else if (better > 0 && random(w.random) < LEVEL_DOUBLE * better) m.extra = true;
  else if (w.bonus.double > 0 && random(w.random) < bonusChance(w.bonus.double)) m.extra = true;
  m.progress = m.extra ? ticks : -1;
  const found = w.discover(m.output);
  if (out.into >= 0) put(w, out.into, room(w, out.into, m.output), m.output);
  else if (out.container >= 0) {
    store(w, out.container, m.output);
    m.last = out.slot;
  } else w.setItem(out.at.x, out.at.y, m.output);
  // A goal machine's goal opens the next era, as merging a goal does.
  let spawners: At[] | undefined;
  if (m.output === w.cat.goal[w.era] && w.era < w.cat.eras.length - 1) {
    w.era++;
    // Put away into a machine or container, the goal leaves its tile free: the next era's first spawner goes beside.
    const onTile = out.into < 0 && out.container < 0;
    spawners = openEra(w, onTile ? out.at : (nearestFree(w, out.at) ?? null), onTile);
  }
  return { kind: "made", from: { x: m.x, y: m.y }, to: out.at, item: m.output, machine: index, into: out.into, container: out.container, found, ...(spawners ? { newEra: true, spawners } : {}) };
}

/** A cart's step along each heading (see Machine.dir): down, right, left, up, the order of edgeTile's sides. */
export const CART_DX: readonly number[] = [0, 1, -1, 0];
export const CART_DY: readonly number[] = [1, 0, 0, -1];
/** The heading after a quarter turn clockwise on screen: down → left → up → right → down. */
const TURN: readonly number[] = [2, 0, 3, 1];

/** The tile `n` steps ahead of a cart (negative: behind it). */
export function cartTile(m: Machine, n: number): At {
  return { x: m.x + CART_DX[m.dir]! * n, y: m.y + CART_DY[m.dir]! * n };
}

/**
 * Where a cart works: the container straight behind it it takes from (-1
 * if none), and how many tiles ahead the first structure in its way is
 * (0 if none within its range; items lying in its way don't stop it).
 */
export function cartRoute(w: World, index: number): { readonly box: number; readonly dist: number } {
  const m = w.machines[index]!;
  const back = cartTile(m, -1);
  const box = w.containerAt(back.x, back.y);
  const range = w.cat.machines[m.kind]!.cart;
  for (let n = 1; n <= range; n++) {
    const t = cartTile(m, n);
    if (!w.owned(t.x, t.y)) break;
    if (w.cell(t.x, t.y) < 0) return { box, dist: n };
  }
  return { box, dist: 0 };
}

/** Whether the structure on a tile takes an item from a cart: a machine with room for it, an energy store it fuels, a container with room. */
function cartTakes(w: World, at: At, item: number): boolean {
  const m = w.machineAt(at.x, at.y);
  if (m >= 0) return w.cat.machines[w.machines[m]!.kind]!.cart === 0 && room(w, m, item) >= 0;
  const box = w.containerAt(at.x, at.y);
  return box >= 0 && accepts(w, box, item);
}

/** What a cart home now would set off with: its load, or the next item of the container behind it; -1 if nothing, or nothing the end of its way takes. */
function cartCargo(w: World, index: number): { readonly item: number; readonly box: number; readonly dist: number } | null {
  const m = w.machines[index]!;
  const r = cartRoute(w, index);
  if (r.dist === 0) return null;
  const item = m.load >= 0 ? m.load : r.box >= 0 && w.containers[r.box]!.count > 0 ? w.containers[r.box]!.item : -1;
  if (item < 0 || !cartTakes(w, cartTile(m, r.dist), item)) return null;
  return { item, box: m.load >= 0 ? -1 : r.box, dist: r.dist };
}

/**
 * One tick of a cart. Home, on its turn (like a machine's pull), it sets
 * off when the end of its way takes what it would bring and an energy
 * store touching it has a trip's energy: it loads one item from the
 * container behind it. It takes its work time per tile there; at the end
 * it hands its load over, or waits until it can, and drives back. If what
 * was at the end is gone, it drives back with its load and sets off with
 * it again once it can.
 */
function drive(w: World, index: number): GameEvent | null {
  const m = w.machines[index]!;
  const kind = w.cat.machines[m.kind]!;
  if (m.progress < 0) {
    if ((w.tick + index) % PULL_TICKS !== 0) return null;
    const go = cartCargo(w, index);
    if (!go) return null;
    if (kind.energy > 0) {
      const source = energyStore(w, index, kind.energy);
      if (source < 0) return null;
      w.machines[source]!.energy -= kind.energy;
    }
    m.dist = go.dist;
    m.progress = 0;
    if (go.box < 0) return null;
    m.load = unstore(w, go.box);
    return { kind: "pulled", from: cartTile(m, -1), to: { x: m.x, y: m.y }, item: m.load, machine: index, found: false };
  }
  const there = m.dist * w.work(m);
  if (!(m.load >= 0 && m.progress === there)) {
    if (++m.progress >= 2 * there) {
      m.progress = -1;
      m.dist = 0;
    }
    if (m.load < 0 || m.progress !== there) return null;
  }
  // At the end of its way with its load.
  const end = cartTile(m, m.dist);
  if (!cartTakes(w, end, m.load)) {
    if (w.cell(end.x, end.y) >= 0) m.progress++; // gone: back home with it
    return null; // else wait for room
  }
  {
    const item = m.load;
    m.load = -1;
    const into = w.machineAt(end.x, end.y);
    const box = into >= 0 ? -1 : w.containerAt(end.x, end.y);
    if (into >= 0) put(w, into, room(w, into, item), item);
    else store(w, box, item);
    return { kind: "made", from: cartTile(m, m.dist - 1), to: end, item, machine: index, into, container: box, found: false };
  }
}

/** Ticks until a cart's step may do more than count (see quietTicks). */
function cartQuiet(w: World, index: number): number {
  const m = w.machines[index]!;
  const kind = w.cat.machines[m.kind]!;
  if (m.progress < 0) {
    if (!cartCargo(w, index) || (kind.energy > 0 && energyStore(w, index, kind.energy) < 0)) return Infinity;
    return PULL_TICKS - ((w.tick + index) % PULL_TICKS);
  }
  const there = m.dist * w.work(m);
  if (m.load >= 0 && m.progress < there) return there - m.progress;
  if (m.load >= 0 && m.progress === there) {
    const end = cartTile(m, m.dist);
    return cartTakes(w, end, m.load) || w.cell(end.x, end.y) >= 0 ? 1 : Infinity;
  }
  // The last tick back home ends the trip.
  return Math.max(1, 2 * there - m.progress);
}

/** What a cart is doing: waiting (nothing to bring, or nowhere to), noEnergy, working (on its way), or blocked (waiting at the end to hand over its load). */
function cartStatus(w: World, index: number): MachineStatus {
  const m = w.machines[index]!;
  if (m.progress >= 0) return m.load >= 0 && m.progress === m.dist * w.work(m) ? "blocked" : "working";
  const energy = w.cat.machines[m.kind]!.energy;
  return cartCargo(w, index) && energy > 0 && energyStore(w, index, energy) < 0 ? "noEnergy" : "waiting";
}

/** The player turns a cart (only while it is home) or a belt (any time, with what it carries) a quarter turn clockwise. */
export function turnCart(w: World, at: At): GameEvent {
  const index = w.machineAt(at.x, at.y);
  if (index < 0) return NONE;
  const kind = w.cat.machines[w.machines[index]!.kind]!;
  if (kind.cart === 0 && !kind.belt) return NONE;
  const m = w.machines[index]!;
  if (kind.cart > 0 && m.progress >= 0) return refused(at, { why: "busy" });
  m.dir = TURN[m.dir]!;
  return { kind: "turned", at: { x: m.x, y: m.y }, dir: m.dir };
}

/** Whether the tile behind a belt lies in the footprint at `corner`, `size` tiles square: the belt points away from it. */
function beltBehindIn(belt: Machine, corner: At, size: number): boolean {
  const b = cartTile(belt, -1);
  return b.x >= corner.x && b.x < corner.x + size && b.y >= corner.y && b.y < corner.y + size;
}

/** What a belt carrying nothing takes from the tile behind it: an item lying there, else a container's item, else a spawner's drop; null if nothing. */
function beltSource(w: World, index: number): { readonly from: "item" | "container" | "spawner"; readonly at: At; readonly index: number } | null {
  const m = w.machines[index]!;
  if (m.load >= 0) return null;
  const t = cartTile(m, -1);
  if (!w.inMap(t.x, t.y)) return null;
  if (w.itemAt(t.x, t.y) >= 0) return { from: "item", at: t, index: -1 };
  const box = w.containerAt(t.x, t.y);
  if (box >= 0) return w.containers[box]!.count > 0 ? { from: "container", at: t, index: box } : null;
  const s = w.spawnerAt(t.x, t.y);
  return s >= 0 && w.spawners[s]!.stock > 0 ? { from: "spawner", at: t, index: s } : null;
}

/**
 * Where a belt hands its item over, on the tile ahead: into a belt (not
 * one facing straight back), a machine that takes it or an energy store
 * it fuels (into ≥ 0), a container with room (container ≥ 0), or onto the
 * tile if it is free; null while none of those can take it. Carts and
 * spawners ahead take nothing.
 */
function beltTarget(w: World, index: number, item: number): { readonly at: At; readonly into: number; readonly container: number } | null {
  const m = w.machines[index]!;
  const t = cartTile(m, 1);
  const next = w.machineAt(t.x, t.y);
  if (next >= 0) {
    const n = w.machines[next]!;
    const k = w.cat.machines[n.kind]!;
    if (k.cart > 0 || room(w, next, item) < 0) return null;
    if (k.belt && n.x + CART_DX[n.dir]! === m.x && n.y + CART_DY[n.dir]! === m.y) return null;
    return { at: t, into: next, container: -1 };
  }
  const box = w.containerAt(t.x, t.y);
  if (box >= 0) return accepts(w, box, item) ? { at: t, into: -1, container: box } : null;
  return w.free(t.x, t.y) ? { at: t, into: -1, container: -1 } : null;
}

/**
 * One tick of a belt. Carrying nothing, on its turn (like a machine's
 * pull), it takes what is behind it (see beltSource); a machine, cart or
 * belt may also put an item on it (see room). It carries the item over
 * its tile in its work time, then hands it over ahead (see beltTarget), or
 * waits until it can.
 */
function convey(w: World, index: number): GameEvent | null {
  const m = w.machines[index]!;
  const here = { x: m.x, y: m.y };
  if (m.load < 0) {
    if ((w.tick + index) % PULL_TICKS !== 0) return null;
    const src = beltSource(w, index);
    if (!src) return null;
    let item: number;
    let found = false;
    if (src.from === "item") {
      item = w.itemAt(src.at.x, src.at.y);
      w.setItem(src.at.x, src.at.y, -1);
    } else if (src.from === "container") item = unstore(w, src.index);
    else {
      item = takeFromSpawner(w, src.index);
      found = w.discover(item);
    }
    put(w, index, 0, item);
    return found ? { kind: "pulled", from: src.at, to: here, item, machine: index, found } : { kind: "conveyed", from: src.at, to: here, item, belt: index };
  }
  const ticks = w.work(m);
  if (m.progress < ticks && ++m.progress < ticks) return null;
  const out = beltTarget(w, index, m.load);
  if (!out) return null;
  const item = m.load;
  m.load = -1;
  m.progress = -1;
  if (out.into >= 0) {
    put(w, out.into, room(w, out.into, item), item);
    if (w.cat.machines[w.machines[out.into]!.kind]!.belt) return { kind: "conveyed", from: here, to: out.at, item, belt: out.into };
  } else if (out.container >= 0) store(w, out.container, item);
  else w.setItem(out.at.x, out.at.y, item);
  return { kind: "made", from: here, to: out.at, item, machine: index, into: out.into, container: out.container, found: false };
}

/** Ticks until a belt's step may do more than count (see quietTicks). */
function beltQuiet(w: World, index: number): number {
  const m = w.machines[index]!;
  if (m.load < 0) return beltSource(w, index) ? PULL_TICKS - ((w.tick + index) % PULL_TICKS) : Infinity;
  const ticks = w.work(m);
  if (m.progress < ticks) return ticks - m.progress;
  return beltTarget(w, index, m.load) ? 1 : Infinity;
}

/** The footprint of the structure (machine, spawner or container) covering `at`: its top-left tile and size, or null for items and free tiles. */
export function footprint(w: World, at: At): { readonly corner: At; readonly size: number } | null {
  const s = w.structure(at.x, at.y);
  return s ? { corner: { x: s.x, y: s.y }, size: s.size } : null;
}

/**
 * The tiles a structure with this footprint works with: those straight next
 * to it, never diagonal. Machines and energy stores take, hand over and power
 * only there, and only from there can a machine reach a spawner or container.
 */
export function edgeTiles(corner: At, size: number): At[] {
  const out: At[] = [];
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(corner, size, i);
    if (t.x >= 0 && t.y >= 0 && t.x < MAP && t.y < MAP) out.push(t);
  }
  return out;
}

/** The tiles the structure on `at` works with (see edgeTiles); empty for items and free tiles. */
export function reach(w: World, at: At): At[] {
  const f = footprint(w, at);
  if (!f) return [];
  const index0 = w.machineAt(at.x, at.y);
  // A belt works only the tiles behind and ahead of it.
  if (index0 >= 0 && w.cat.machines[w.machines[index0]!.kind]!.belt) {
    const m = w.machines[index0]!;
    return [cartTile(m, -1), cartTile(m, 1)].filter((t) => w.inMap(t.x, t.y));
  }
  const tiles = edgeTiles(f.corner, f.size);
  // A cart also works the tiles ahead of it, up to the end of its way (or its range).
  const index = w.machineAt(at.x, at.y);
  if (index >= 0 && w.cat.machines[w.machines[index]!.kind]!.cart > 0) {
    const m = w.machines[index]!;
    const r = cartRoute(w, index);
    const last = r.dist || w.cat.machines[m.kind]!.cart;
    for (let n = 2; n <= last; n++) {
      const t = cartTile(m, n);
      if (w.inMap(t.x, t.y)) tiles.push(t);
    }
  }
  return tiles;
}

/**
 * Tile i (0 to 4 × size − 1) straight next to a machine's footprint, never
 * diagonal: the row below first (in front of it), then the right and left
 * sides, then the row above.
 */
function edgeTile(m: At, size: number, i: number): At {
  const k = i % size;
  switch ((i / size) | 0) {
    case 0:
      return { x: m.x + k, y: m.y + size };
    case 1:
      return { x: m.x + size, y: m.y + k };
    case 2:
      return { x: m.x - 1, y: m.y + k };
    default:
      return { x: m.x + k, y: m.y - 1 };
  }
}

/**
 * Where a machine's output goes, straight next to its footprint (see
 * edgeTile): straight into a machine there that uses it and has room, so
 * machines placed side by side work as a chain. Else into a container
 * there that holds its output or is empty: the one it last put into while
 * that has room, else the first with room (the row below first). Such a
 * container claims the output: when all of them are full the machine
 * waits rather than drop it on the ground. With no such container, onto
 * the first free tile. `slot` is the edge tile used (see Machine.last).
 */
function outputTarget(w: World, index: number, size: number): { at: At; into: number; container: number; slot: number } | null {
  const m = w.machines[index]!;
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(m, size, i);
    const next = w.machineAt(t.x, t.y);
    if (next < 0 || next === index || room(w, next, m.output) < 0) continue;
    // A belt takes it only when it points away from the machine.
    if (w.cat.machines[w.machines[next]!.kind]!.belt && !beltBehindIn(w.machines[next]!, m, size)) continue;
    return { at: t, into: next, container: -1, slot: i };
  }
  if (m.last >= 0) {
    const t = edgeTile(m, size, m.last);
    const box = w.containerAt(t.x, t.y);
    if (box >= 0 && accepts(w, box, m.output)) return { at: t, into: -1, container: box, slot: m.last };
  }
  let claimed = false;
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(m, size, i);
    const box = w.containerAt(t.x, t.y);
    if (box < 0) continue;
    const c = w.containers[box]!;
    if (c.count > 0 && c.item !== m.output) continue;
    claimed = true;
    if (accepts(w, box, m.output)) return { at: t, into: -1, container: box, slot: i };
  }
  if (claimed) return null;
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(m, size, i);
    if (w.free(t.x, t.y)) return { at: t, into: -1, container: -1, slot: i };
  }
  return null;
}

/**
 * A machine with room for an input reaches for one, straight next to its
 * footprint (see edgeTile): an item lying there first, then a container
 * there holding one, else a spawner there that can drop one. Taking from
 * a spawner uses its stock like a tap, but the machine gets only drops it
 * can use, at their odds among those. One a perk raised past what it uses
 * spills as everything that comes out does (see outlet), and with no room
 * at all it is thrown away, so the machine keeps working. So a machine
 * beside a spawner, or beside another machine's output, runs with no help
 * from the player.
 */
function pull(w: World, index: number): GameEvent | null {
  const src = pullSource(w, index);
  if (!src) return null;
  const m = w.machines[index]!;
  const into = { x: m.x, y: m.y };
  const t = src.at;
  if (src.from === "item") {
    const item = w.itemAt(t.x, t.y);
    put(w, index, room(w, index, item), item);
    w.setItem(t.x, t.y, -1);
    return { kind: "pulled", from: t, to: into, item, machine: index, found: false };
  }
  if (src.from === "container") {
    const item = unstore(w, src.index);
    put(w, index, room(w, index, item), item);
    return { kind: "pulled", from: t, to: into, item, machine: index, found: false };
  }
  const item = takeFromSpawner(w, src.index, (d) => room(w, index, d) >= 0);
  const slot = room(w, index, item);
  if (slot >= 0) {
    put(w, index, slot, item);
    return { kind: "pulled", from: t, to: into, item, machine: index, found: w.discover(item) };
  }
  const spill = outlet(w, t, 1);
  if (!spill) return { kind: "pulled", from: t, to: t, item, machine: -1, found: false };
  w.setItem(spill.x, spill.y, item);
  return { kind: "pulled", from: t, to: spill, item, machine: -1, found: w.discover(item) };
}

/** Where pull() would reach now, changing nothing: an item lying next to the machine, a container, or a spawner (with its index), or null. */
function pullSource(w: World, index: number): { readonly from: "item" | "container" | "spawner"; readonly at: At; readonly index: number } | null {
  if (!wantsInput(w, index)) return null;
  const m = w.machines[index]!;
  const size = w.cat.machines[m.kind]!.size;
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(m, size, i);
    const item = w.itemAt(t.x, t.y);
    if (item >= 0 && room(w, index, item) >= 0) return { from: "item", at: t, index: -1 };
  }
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(m, size, i);
    const box = w.containerAt(t.x, t.y);
    if (box >= 0 && w.containers[box]!.count > 0 && room(w, index, w.containers[box]!.item) >= 0) return { from: "container", at: t, index: box };
  }
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(m, size, i);
    const s = w.spawnerAt(t.x, t.y);
    if (s < 0 || w.spawners[s]!.stock <= 0) continue;
    if (w.cat.spawners[w.spawners[s]!.kind]!.items.some((d) => room(w, index, d) >= 0)) return { from: "spawner", at: t, index: s };
  }
  return null;
}

/**
 * Where the next thing coming out of a structure (top-left `corner`,
 * `size` tiles square) lands, the same for everything that comes out: an
 * item tapped from a spawner or container, a spawner's drop a machine
 * can't use, what a workbench held when it is set anew, and what a sold
 * structure gives back. Only the tiles touching it: first those of its
 * own footprint if it has just left them (`own`), then the free tiles
 * straight next to it (see edgeTile: the row below, in front of it,
 * first), then its four corners (below first). Null when all are taken.
 * (A machine's finished output has its own rule: see outputTarget.)
 */
export function outlet(w: World, corner: At, size: number, own = false): At | null {
  if (own) {
    for (let i = 0; i < size * size; i++) {
      const x = corner.x + (i % size);
      const y = corner.y + Math.floor(i / size);
      if (w.free(x, y)) return { x, y };
    }
  }
  for (let i = 0; i < 4 * size; i++) {
    const t = edgeTile(corner, size, i);
    if (w.free(t.x, t.y)) return t;
  }
  for (const [dx, dy] of [[-1, size], [size, size], [-1, -1], [size, -1]] as const) {
    const x = corner.x + dx;
    const y = corner.y + dy;
    if (w.free(x, y)) return { x, y };
  }
  return null;
}

/** Offsets around a tile, nearest first; ties in reading order. */
let offsets: Int16Array | null = null;

function ring(): Int16Array {
  if (offsets) return offsets;
  const r = 24;
  const list: [number, number, number][] = [];
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (dx || dy) list.push([dx * dx + dy * dy, dy, dx]);
  list.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  offsets = new Int16Array(list.length * 2);
  list.forEach(([, dy, dx], i) => {
    offsets![i * 2] = dx;
    offsets![i * 2 + 1] = dy;
  });
  return offsets;
}

/** The nearest free owned tile to `at` (within 24 tiles), or null. */
export function nearestFree(w: World, at: At): At | null {
  const o = ring();
  for (let i = 0; i < o.length; i += 2) {
    const x = at.x + o[i]!;
    const y = at.y + o[i + 1]!;
    if (x >= 0 && y >= 0 && x < MAP && y < MAP && w.free(x, y)) return { x, y };
  }
  return null;
}

/** A structure the player can buy: a spawner, machine or container kind. */
export interface Buyable {
  readonly type: "spawner" | "machine" | "container";
  readonly kind: number;
}

/** What the next one of a buyable structure costs. */
export function buyableCost(w: World, b: Buyable): Cost {
  return b.type === "spawner" ? spawnerCost(w, b.kind) : b.type === "machine" ? machineCost(w, b.kind) : containerCost(w, b.kind);
}

/**
 * Whether the player may get a spawner kind from the build drawer: a start
 * spawner once its era has opened, any other once its plan has been made.
 */
export function spawnerUnlocked(w: World, kind: number): boolean {
  const k = w.cat.spawners[kind]!;
  return k.era <= w.era && (k.start || w.discovered[k.plan] === 1);
}

function spawnersOf(w: World, kind: number): number {
  let n = 0;
  for (const s of w.spawners) if (s.kind === kind) n++;
  return n;
}

/** Whether a start spawner of a kind is on the map already (only one may be). */
export function spawnerPlaced(w: World, kind: number): boolean {
  return w.cat.spawners[kind]!.start && spawnersOf(w, kind) > 0;
}

/** Price of a spawner of a kind with `owned` of them on the map; grows like a machine's. Nothing for a start spawner. */
function spawnerPriceAfter(w: World, kind: number, owned: number): number {
  const k = w.cat.spawners[kind]!;
  return k.start ? 0 : Math.round(k.price * MACHINE_PRICE_GROWTH ** owned);
}

/** Price of the next spawner of a kind, in its era's currency. */
export function spawnerPrice(w: World, kind: number): number {
  return spawnerPriceAfter(w, kind, spawnersOf(w, kind));
}

/** What the next spawner of a kind costs: its price and one plan; a start spawner is free. */
export function spawnerCost(w: World, kind: number): Cost {
  const k = w.cat.spawners[kind]!;
  return costIn(w, k.era, spawnerPrice(w, kind), k.start ? NO_ITEMS : [{ item: k.plan, count: 1 }]);
}

/** Whether a start spawner kind is outgrown: one of every spawner kind it is outgrown by stands (see SpawnerKind.outgrownBy). */
export function outgrown(w: World, kind: number): boolean {
  const lists = w.cat.spawners[kind]!.outgrownBy;
  return lists.length > 0 && lists.every((l) => l.some((k) => spawnersOf(w, k) > 0));
}

/** A start spawner taken off the map because it was outgrown (see retireOutgrown). */
export interface Retired {
  readonly at: At;
  readonly spawner: number;
}

/**
 * Takes the start spawners that a newly bought spawner kind helps outgrow
 * off the map: those with one of every spawner kind they are outgrown by
 * standing (see SpawnerKind.outgrownBy). Like one the player removes, each
 * keeps its stock for when it is put back from the build menu; one put back
 * stays until the next spawner that outgrows it is bought.
 */
function retireOutgrown(w: World, bought: number): Retired[] {
  const retired: Retired[] = [];
  for (const sp of [...w.spawners]) {
    if (!w.cat.spawners[sp.kind]!.outgrownBy.some((l) => l.includes(bought)) || !outgrown(w, sp.kind)) continue;
    const s = w.structure(sp.x, sp.y)!;
    w.parked.set(sp.kind, { stock: sp.stock, timer: sp.timer });
    w.removeStructure(s);
    retired.push({ at: { x: s.x, y: s.y }, spawner: sp.kind });
  }
  return retired;
}

/**
 * The player buys a spawner and places it on a free tile: a new one comes
 * full; a start spawner comes back with the stock it was taken off with.
 * A bought one may make start spawners outgrown (see retireOutgrown).
 */
export function buildSpawner(w: World, kind: number, at: At): GameEvent {
  const k = w.cat.spawners[kind]!;
  if ((k.made && !k.start) || !spawnerUnlocked(w, kind) || !w.free(at.x, at.y)) return NONE;
  if (spawnerPlaced(w, kind)) return refused(at, { why: "one" });
  const cost = spawnerCost(w, kind);
  const no = unpaid(w, cost, at);
  if (no) return no;
  pay(w, cost);
  const parked = w.parked.get(kind);
  w.parked.delete(kind);
  const placed = w.addSpawner(kind, at.x, at.y, Math.min(parked?.stock ?? Infinity, w.maxStock[kind]!), parked ? Math.min(parked.timer, w.refillTicks[kind]! - 1) : 0);
  w.spawners[placed]!.given = k.start;
  const retired = w.cat.spawners[kind]!.start ? [] : retireOutgrown(w, kind);
  return { kind: "raised", at, spawner: kind, cost: cost.money[w.cat.spawners[kind]!.era]!, retired };
}

/**
 * The player buys a structure and it goes on the free land nearest `near`
 * (in tiles, fractions allowed; see freeSpot), or is refused: when it
 * can't be paid for, or no free land of its size is left.
 */
export function buyNear(w: World, b: Buyable, near: { x: number; y: number }): GameEvent {
  if (b.type === "spawner" && spawnerPlaced(w, b.kind)) return refused(null, { why: "one" });
  const no = unpaid(w, buyableCost(w, b));
  if (no) return no;
  const size = b.type === "machine" ? w.cat.machines[b.kind]!.size : b.type === "container" ? w.cat.containers[b.kind]!.size : 1;
  const ground = b.type === "machine" ? w.cat.machines[b.kind]!.ground : -1;
  const spot = freeSpot(w, size, near, ground < 0 ? undefined : (x, y) => grounded(w, b.kind, x, y));
  if (!spot) return refused(null, ground >= 0 && freeSpot(w, size, near) ? { why: "foundation", era: ground } : { why: "noRoom", size });
  if (b.type === "spawner") return buildSpawner(w, b.kind, spot);
  return b.type === "machine" ? build(w, b.kind, spot) : buildContainer(w, b.kind, spot);
}

/**
 * Top-left tile of the free owned land of `size` × `size` tiles whose
 * middle is nearest to `near` (in tiles, fractions allowed) and, given
 * `ok`, that it accepts; null when none is left. Ties go to the first in
 * reading order.
 */
export function freeSpot(w: World, size: number, near: { x: number; y: number }, ok?: (x: number, y: number) => boolean): At | null {
  let best: At | null = null;
  let bestD = Infinity;
  for (let y = 0; y + size <= MAP; y++) {
    for (let x = 0; x + size <= MAP; x++) {
      const dx = x + size / 2 - near.x;
      const dy = y + size / 2 - near.y;
      const d = dx * dx + dy * dy;
      if (d < bestD && w.fits(x, y, size) && (!ok || ok(x, y))) {
        best = { x, y };
        bestD = d;
      }
    }
  }
  return best;
}
