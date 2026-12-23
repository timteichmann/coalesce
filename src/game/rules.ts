// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The game's rules as plain functions on a World: no drawing, no clocks, no
// Math.random. Each player action returns an event saying what happened,
// for the scene to animate and sound. Time advances only through step(),
// one fixed tick at a time (TICKS_PER_SECOND), so the same actions on the
// same world always give the same result.

import { random } from "../engine/rng.ts";
import { recipeKey, type BuildInfo, type Catalog, type ItemCost, type RecipeInfo, type StructureRef, type StructureType, type UpgradeInfo } from "./catalog.ts";
import { LEVELS } from "./content.ts";
import { BUFFER_RUNS, LEVEL_DOUBLE, LEVEL_UPGRADE, MAP, PLOT, PLOTS, START, betterSteps, boxHas, plotRing, structureKey, type Container, type Lane, type Machine, type Slot, type Spawner, type Structure, type World } from "./world.ts";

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
   * those that found no room. A spawner grown out of another: `stopped`
   * lists the items the old one dropped that no spawner on the map drops
   * any more (taking the new one apart brings the old one back).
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
      readonly stopped: readonly number[];
    }
  /** The player chose where the arm on `at` puts things. */
  | { readonly kind: "aimed"; readonly at: At; readonly to: At }
  /** The player put down a copied section with its top left on `at` (see section.ts): the tiles something was built or laid on. */
  | { readonly kind: "stamped"; readonly at: At; readonly tiles: readonly At[]; readonly money: readonly number[] }
  /** The player took an outline off its tile. */
  | { readonly kind: "erased"; readonly at: At }
  /** The player asked for something that can't be done now, and why (see Reason); `at` is where, if anywhere. */
  | { readonly kind: "refused"; readonly at: At | null; readonly reason: Reason }
  /** `count` items sold together (more than one from a container). */
  | { readonly kind: "sold"; readonly at: At; readonly item: number; readonly amount: number; readonly count: number }
  /** Loose items sold off the land in one go (Declutter, or every copy of one item): `money` per era index. */
  | { readonly kind: "cleared"; readonly tiles: readonly At[]; readonly items: readonly number[]; readonly money: readonly number[] }
  /** A spawner, machine or container sold off: `at` its top-left tile, `key` its catalog key, `items` where given-back items landed. */
  | { readonly kind: "dismantled"; readonly at: At; readonly key: string; readonly money: readonly number[]; readonly items: readonly At[] }
  /** The player bought a plot, paying `cost` in era `era`'s currency. */
  | { readonly kind: "plot"; readonly px: number; readonly py: number; readonly era: number; readonly cost: number }
  /** The player laid a foundation of era `era` on `at`, or took one off (`era` -1); `money` per era index is what came back (an older foundation replaced, or the one taken off). */
  | { readonly kind: "ground"; readonly at: At; readonly era: number; readonly money: readonly number[] }
  | { readonly kind: "fed"; readonly from: At; readonly to: At; readonly item: number; readonly machine: number }
  /** A machine took an item from a tile or spawner next to it (machine ≥ 0); or, rolled from a spawner but not one it takes, the item spilled onto `to` (see outlet; machine -1), or was thrown away for want of any room (machine -1, `to` equal to `from`). */
  | { readonly kind: "pulled"; readonly from: At; readonly to: At; readonly item: number; readonly machine: number; readonly found: boolean }
  /** A machine finished an item: straight into the machine covering `to` (into ≥ 0), into the container there (container ≥ 0), or onto the free tile `to`. */
  | { readonly kind: "made"; readonly from: At; readonly to: At; readonly item: number; readonly machine: number; readonly into: number; readonly container: number; readonly found: boolean; readonly newEra?: true; readonly spawners?: readonly At[] }
  /** The player put an item into a container. */
  | { readonly kind: "stored"; readonly from: At; readonly to: At; readonly item: number; readonly container: number }
  /** The player took an item out of a container onto a free tile. */
  | { readonly kind: "taken"; readonly from: At; readonly to: At; readonly item: number; readonly container: number }
  /** A belt took an item from behind it (from a tile, container or spawner), or passed it on to the belt `to`. */
  | { readonly kind: "conveyed"; readonly from: At; readonly to: At; readonly item: number; readonly belt: number }
  /** The player turned the belt on `at` to a new heading. */
  | { readonly kind: "turned"; readonly at: At; readonly dir: number }
  /** The player locked (or unlocked) the structure on `at` in place. */
  | { readonly kind: "locked"; readonly at: At; readonly locked: boolean }
  | { readonly kind: "built"; readonly at: At; readonly machine: number; readonly cost: number }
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
  | { readonly kind: "hint"; readonly recipe: string; readonly era: number; readonly cost: number };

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
  /** Nothing can come out of a structure (a tap, a take-apart): none of the player's land is around it. */
  | { readonly why: "alone" }
  | { readonly why: "short"; readonly short: NonNullable<ReturnType<typeof shortOf>> }
  /** Something stands or lies where a copied section would go, or the land there isn't the player's. */
  | { readonly why: "taken" }
  /** A structure locked in place can't be sold or (`apart`) taken apart. */
  | { readonly why: "locked"; readonly apart: boolean }
  | { readonly why: "noRoom" }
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

export const NONE: GameEvent = { kind: "none" };

export function refused(at: At | null, reason: Reason): GameEvent {
  return { kind: "refused", at, reason };
}

/** A refusal for a cost the player can't pay, or null when they can. */
export function unpaid(w: World, cost: Cost, at: At | null = null): GameEvent | null {
  const short = shortOf(w, cost);
  return short ? refused(at, { why: "short", short }) : null;
}

/** What dragging `from` onto `to` would do, without doing it. */
export type DropKind = "none" | "move" | "swap" | "merge" | "feed" | "store" | "upgrade" | "target";

/**
 * What dragging whatever is on `from` onto `to` would do: an item moves,
 * merges (same items up a level, different ones by recipe) or swaps; a
 * structure (spawner, machine or container, with what it holds) moves,
 * onto an owned tile: free, with an item on it, or with an unlocked
 * structure on it, which swap places with it (see shoves); an item dropped on a machine that uses it and has room is fed to it,
 * and onto a container that takes it and has room is stored. A structure
 * locked in place doesn't move at all. Changes nothing, so the scene can
 * show it while the player is still dragging.
 */
export function dropKind(w: World, from: At, to: At): DropKind {
  if ((from.x === to.x && from.y === to.y) || !w.owned(from.x, from.y) || !w.owned(to.x, to.y) || w.lockedAt(from.x, from.y)) return "none";
  const s = w.structure(from.x, from.y);
  if (s) {
    const o = to;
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
  if (target >= 0 && sets(w, target, a)) return "target";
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
 * of the level below. A recipe machine makes an item that a recipe the
 * player has made by hand makes, from that recipe's ingredients: the
 * first merge of a recipe is always the player's own.
 */
export function targetMerge(w: World, index: number, item: number): [number, number] | null {
  const m = w.machines[index]!;
  const makes = w.cat.machines[m.kind]!.makes;
  if (!makes || m.output >= 0 || w.cat.level[item]! < 0) return null;
  const steps = w.cat.machines[m.kind]!.steps;
  if (makes === "level") return w.cat.level[item]! >= steps ? [item - steps, item - steps] : null;
  const r = w.cat.recipes.find((x) => x.out.item === item && w.recipes.has(recipeKey(w.cat.key[x.a]!, w.cat.key[x.b]!)));
  return r ? [r.a, r.b] : null;
}

/** Whether dropping an item on a machine sets it: one made for one item that isn't yet (see targetMerge), or a sorter or arm not set to that item. */
export function sets(w: World, index: number, item: number): boolean {
  const m = w.machines[index]!;
  return picks(w, m) ? m.pick !== item : targetMerge(w, index, item) !== null;
}

/** Whether a machine works on one item it is set to (see Machine.pick): a sorter or an arm. */
function picks(w: World, m: Machine): boolean {
  const k = w.cat.machines[m.kind]!;
  return k.sort || k.arm > 0;
}

/** Whether two structures are equal: the same kind at the same level, machines made for the same item. Equal ones merge a level up. */
export function equalStructures(a: Structure, b: Structure): boolean {
  if (a.type !== b.type || a.thing.kind !== b.thing.kind || a.thing.level !== b.thing.level || a.thing === b.thing) return false;
  if (a.type !== "machine" || b.type !== "machine") return true;
  return a.thing.output === b.thing.output && a.thing.a === b.thing.a && a.thing.b === b.thing.b && a.thing.pick === b.thing.pick;
}

/** The structure exactly under `s` moved to top-left tile `o` that is equal to it (see equalStructures), or null. */
function twin(w: World, s: Structure, o: At): Structure | null {
  const other = w.structure(o.x, o.y);
  return other && other.x === o.x && other.y === o.y && equalStructures(s, other) ? other : null;
}

/** The highest level a structure kind may reach now: one more for every era opened after its own. */
export function maxLevel(w: World, type: Structure["type"], kind: number): number {
  // A level would give a pole nothing.
  if (type === "machine" && w.cat.machines[kind]!.pole) return 0;
  return Math.max(0, Math.min(LEVELS - 1, w.era - w.cat.structure({ type, kind }).era));
}

/** Every structure on your land that `s` may merge with into the next level now (see equalStructures, maxLevel). */
export function levelPartners(w: World, s: Structure): Structure[] {
  if (!levelOpen(w, s)) return [];
  const out: Structure[] = [];
  const add = (x: number, y: number) => {
    const o = w.structure(x, y);
    if (o && equalStructures(s, o)) out.push(o);
  };
  if (s.type === "spawner") for (const o of w.spawners) add(o.x, o.y);
  else if (s.type === "machine") for (const o of w.machines) add(o.x, o.y);
  else for (const o of w.containers) add(o.x, o.y);
  return out;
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
    (keep as Spawner).stock = Math.min(w.cat.spawners[keep.kind]!.stock, s.thing.stock + into.thing.stock);
    (keep as Spawner).given ||= s.thing.given;
    // It glows on only if neither was tapped yet.
    (keep as Spawner).untapped &&= s.thing.untapped;
  } else if (s.type === "machine" && into.type === "machine") {
    held.push(...heldBy(w, s.index));
    (keep as Machine).energy += s.thing.energy;
    // Taken apart again, the two would give back an item each.
    (keep as Machine).lent ||= s.thing.lent;
  } else if (s.type === "container") {
    const c = keep as Container;
    const kinds = w.cat.containers[c.kind]!.kinds;
    for (const h of s.thing.held) {
      const same = c.held.find((x) => x.item === h.item);
      if (same) same.count += h.count;
      else if (c.held.length < kinds) c.held.push({ ...h });
      else for (let n = 0; n < h.count; n++) held.push(h.item);
    }
  }
  w.removeStructure(s);
  keep.level++;
  if (into.type === "container") {
    const c = keep as Container;
    const cap = w.capacity(w.containers.indexOf(c));
    for (const h of c.held) for (; h.count > cap; h.count--) held.push(h.item);
  }
  const at = { x: into.x, y: into.y };
  const out = spill(w, at, held);
  const index = into.type === "spawner" ? w.spawners.indexOf(keep as Spawner) : into.type === "machine" ? w.machines.indexOf(keep as Machine) : w.containers.indexOf(keep as Container);
  return { kind: "leveled", from, to: at, type: into.type, index, level: keep.level, spilled: out.spilled, lost: out.lost };
}

/**
 * What taking a structure apart gives back, the last merge that made it
 * undone: above level 0, two of it a level down; a machine made for an
 * item, the unset machine and that item; one grown out of another, that
 * one and the item dropped on it; one made of two items, those items.
 * Null for one not made by merging (bought, which is sold; or given, see
 * Spawner.given, which stays).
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
  if (s.type === "machine" && w.cat.machines[s.thing.kind]!.arm > 0 && s.thing.pick >= 0) return { kind: "target", item: s.thing.pick };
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
 * held comes out, but for what a level-down shares with its copy: a
 * spawner its stock and an energy store its energy, half each, a container
 * its contents, the part on its tile full first. Refused when locked, or
 * with no room beside it for the second part.
 */
export function takeApart(w: World, at: At): GameEvent {
  const s = w.structure(at.x, at.y);
  if (!s) return NONE;
  const parts = partsOf(w, s);
  if (!parts) return NONE;
  if (s.thing.locked) return refused(at, { why: "locked", apart: true });
  const origin = { x: s.x, y: s.y };
  const beside = outlet(w, origin);
  if (!beside) return noOutlet(w, origin);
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
      twin.untapped = s.thing.untapped;
    } else if (s.type === "machine") {
      const m = s.thing;
      held.push(...heldBy(w, s.index));
      // Emptied: what it held comes out.
      m.buffer = m.buffer.map(() => 0);
      m.progress = -1;
      m.extra = false;
      m.load = -1;
      if (m.cross) m.cross.load = m.cross.progress = -1;
      const i = w.addMachine(m.kind, beside.x, beside.y);
      const twin = w.machines[i]!;
      twin.level = m.level;
      if (m.a >= 0) w.setMerge(i, m.a, m.b);
      twin.energy = Math.floor(m.energy / 2);
      m.energy -= twin.energy;
      twin.dir = m.dir;
      twin.pick = m.pick;
      twin.lent = m.lent;
      twin.to = m.to && { ...m.to };
    } else {
      // What no longer fits goes into the copy, as two equal ones' contents added up (see levelUp).
      const c = s.thing;
      const i = w.addContainer(c.kind, beside.x, beside.y);
      const twin = w.containers[i]!;
      twin.level = c.level;
      const cap = w.capacity(s.index);
      for (const h of c.held) {
        if (h.count <= cap) continue;
        twin.held.push({ item: h.item, count: h.count - cap });
        h.count = cap;
      }
    }
    copy = beside;
  } else {
    // What it held comes out; the part on its tile starts empty.
    if (s.type === "machine") held.push(...heldBy(w, s.index));
    else if (s.type === "container") held.push(...slotItems(s.thing.held));
    const stock = s.type === "spawner" ? s.thing.stock : 0;
    const given = s.type === "spawner" && s.thing.given;
    const untapped = s.type === "spawner" && s.thing.untapped;
    if (parts.kind === "target") {
      w.setMerge(s.index, -1, -1);
      const m = w.machines[s.index]!;
      m.pick = m.load = m.progress = -1;
      // Set by an outline, it never took an item.
      if (!m.lent) {
        w.setItem(beside.x, beside.y, parts.item);
        items.push({ item: parts.item, to: beside });
      }
      m.lent = false;
    } else {
      w.removeStructure(s);
      if (parts.kind === "upgrade") {
        const { type, kind } = parts.on;
        if (type === "spawner") {
          const back = w.spawners[w.addSpawner(kind, origin.x, origin.y, Math.min(stock, w.cat.spawners[kind]!.stock), 0)]!;
          back.given = given;
          back.untapped = untapped;
        }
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
  const out = spill(w, origin, held);
  return { kind: "parted", at: origin, key, items, copy, spilled: out.spilled, lost: out.lost };
}

/** Whether a structure made by merging may be made now: its era has opened, or it is the goal of the era open now. */
export function buildOpen(w: World, b: BuildInfo | UpgradeInfo): boolean {
  if (b.era <= w.era) return true;
  const g = w.cat.goalBuild[w.era];
  return !!g && g.type === b.out.type && g.kind === b.out.kind;
}

/**
 * Whether a structure made by merging may stand on the tile it is merged
 * on: a machine needs its foundation there, but the goal of the era open
 * now gets its tile laid for free (see made), as its foundation may only
 * be bought once the era it opens has.
 */
function builds(w: World, b: BuildInfo | UpgradeInfo, at: At): boolean {
  return b.out.type !== "machine" || grounded(w, b.out.kind, at.x, at.y) || b.era > w.era;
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
  const index = type === "spawner" ? w.addSpawner(kind, to.x, to.y, w.cat.spawners[kind]!.stock, 0) : type === "machine" ? w.addMachine(kind, to.x, to.y) : w.addContainer(kind, to.x, to.y);
  if (type === "spawner") w.spawners[index]!.untapped = !w.tapped[kind];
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
    // A goal machine comes with the one tile of foundation it needs, which shows the player it needs one.
    if (ref.type === "machine" && !grounded(w, ref.kind, to.x, to.y)) w.ground[to.y * MAP + to.x] = w.cat.machines[ref.kind]!.ground + 1;
    w.era++;
    newEra = true;
    // The structure stands on its tile: the next era's first spawner, if any, goes beside it.
    spawners = openEra(w, to, false);
  }
  return { kind: "assembled", from, to, type: ref.type, index, key, found, newEra, spawners, spilled, lost, stopped: NO_IDS };
}

/** The items a machine holds: its inputs, a run in progress's inputs (its energy stays spent), a finished run's output, a belt's load. */
function heldBy(w: World, index: number): number[] {
  const m = w.machines[index]!;
  const held: number[] = [];
  m.inputs.forEach((id, i) => {
    for (let n = 0; n < m.buffer[i]!; n++) held.push(id);
  });
  const k = w.cat.machines[m.kind]!;
  if (!k.belt && m.output >= 0) {
    if (m.progress >= w.work(m)) held.push(...(m.extra ? [m.output, m.output] : [m.output]));
    else if (m.progress >= 0) m.inputs.forEach((id, i) => {
      for (let n = 0; n < m.counts[i]!; n++) held.push(id);
    });
  }
  if (m.load >= 0) held.push(m.load);
  if (m.cross && m.cross.load >= 0) held.push(m.cross.load);
  return held;
}

/** Puts items out around a structure, as everything that comes out lands (see outlet); returns where each went and how many found no room. */
function spill(w: World, at: At, items: readonly number[]): { spilled: { item: number; to: At }[]; lost: number } {
  const spilled: { item: number; to: At }[] = [];
  for (const item of items) {
    const t = outlet(w, at);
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
  let box: Slot[] = [];
  if (s.type === "machine") {
    held.push(...heldBy(w, s.index));
    energy = s.thing.energy;
  } else if (s.type === "container") box = s.thing.held;
  const locked = s.thing.locked;
  w.removeStructure(s);
  const { type, kind } = u.out;
  let index: number;
  if (type === "spawner") {
    index = w.addSpawner(kind, at.x, at.y, w.cat.spawners[kind]!.stock, 0);
    w.spawners[index]!.locked = locked;
    w.spawners[index]!.given = s.type === "spawner" && s.thing.given;
    w.spawners[index]!.untapped = !w.tapped[kind];
    held.push(...slotItems(box));
  } else if (type === "machine") {
    index = w.addMachine(kind, at.x, at.y);
    const m = w.machines[index]!;
    if (w.cat.machines[kind]!.store > 0) m.energy = energy;
    m.locked = locked;
    held.push(...slotItems(box));
  } else {
    index = w.addContainer(kind, at.x, at.y);
    const c = w.containers[index]!;
    c.locked = locked;
    const cap = w.capacity(index);
    const kinds = w.cat.containers[kind]!.kinds;
    for (const h of box) {
      const keep = c.held.length < kinds ? Math.min(h.count, cap) : 0;
      if (keep > 0) c.held.push({ item: h.item, count: keep });
      for (let n = keep; n < h.count; n++) held.push(h.item);
    }
  }
  const out = spill(w, at, held);
  const e = made(w, from, at, u.out, index, out.spilled, out.lost);
  return s.type === "spawner" && e.kind === "assembled" ? { ...e, stopped: stoppedDrops(w, s.thing.kind) } : e;
}

/** The items a spawner kind drops that no spawner on the map drops now. */
export function stoppedDrops(w: World, kind: number): number[] {
  const dropped = new Set<number>();
  for (const sp of w.spawners) for (const it of w.cat.spawners[sp.kind]!.items) dropped.add(it);
  return w.cat.spawners[kind]!.items.filter((it) => !dropped.has(it));
}

/**
 * Per item id: 1 for each item the player knows `item` merges with: itself
 * (below the top level), the other half of every recipe with it that
 * they have made or bought a hint for, and of every structure merge they
 * have made or bought a hint for. Recipes still unknown stay hidden.
 */
export function knownPartners(w: World, item: number): Uint8Array {
  const out = new Uint8Array(w.cat.key.length);
  if (w.cat.merge(item, item)) out[item] = 1;
  for (const r of w.cat.recipes) {
    if ((r.a !== item && r.b !== item) || (!w.recipes.has(r.key) && !w.hints.has(r.key))) continue;
    out[r.a === item ? r.b : r.a] = 1;
  }
  // The other half of every structure merge the player has made or has a hint for, while it may be made.
  for (const b of w.cat.builds) {
    if ((b.a !== item && b.b !== item) || (!w.built.has(structureKey(w.cat, b.out)) && !w.hints.has(b.key)) || !buildOpen(w, b)) continue;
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
    if (upgradeOf(w, m, item) || sets(w, i, item)) return void out.push(w.structure(m.x, m.y)!);
    if (!w.cat.machines[m.kind]!.belt && room(w, i, item) >= 0) out.push(w.structure(m.x, m.y)!);
  });
  w.containers.forEach((c, i) => {
    if (upgradeOf(w, c, item) || accepts(w, i, item)) out.push(w.structure(c.x, c.y)!);
  });
  return out;
}

/** An item pushed aside from `from` to `to`. */
export interface Shove {
  readonly from: At;
  readonly to: At;
}

/**
 * What a structure moving to tile `o` pushes aside. Another structure there
 * when it is unlocked: the two trade places (its shove goes from `o` to the
 * mover's tile). Else an item there swaps with it. Null when the tile can't
 * take it: land not owned, or a structure locked.
 */
export function shoves(w: World, s: Structure, o: At): Shove[] | null {
  if (!w.owned(o.x, o.y)) return null;
  const other = w.structure(o.x, o.y);
  if (other && other.thing !== s.thing) return other.thing.locked ? null : [{ from: o, to: { x: s.x, y: s.y } }];
  return w.itemAt(o.x, o.y) >= 0 ? [{ from: o, to: { x: s.x, y: s.y } }] : [];
}

/** The input slot of a machine that takes an item and has room for it, or -1. */
function room(w: World, index: number, item: number): number {
  const m = w.machines[index]!;
  // A bridge takes only what a belt hands onto it (see bridgeRoom).
  if (m.cross) return -1;
  // A belt takes anything while it carries nothing.
  if (w.cat.machines[m.kind]!.belt) return m.load < 0 ? 0 : -1;
  // An energy store takes any fuel while it isn't full.
  if (w.cat.machines[m.kind]!.store > 0) return burns(w.cat, m.kind, item) && m.energy < w.storeCap(m) ? 0 : -1;
  const slot = m.inputs.indexOf(item);
  return slot >= 0 && m.buffer[slot]! < m.counts[slot]! * BUFFER_RUNS ? slot : -1;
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
  return m.output >= 0 && m.inputs.some((_, i) => m.buffer[i]! < m.counts[i]! * BUFFER_RUNS);
}

/** How many times as fast a spawner refills beside an energy store that boosts it (see StoreDef.boost). */
export const BOOST = 2;

/** Whether an energy store of kind `kind` burns an item: fuel of a chain it takes (see StoreDef.burns). */
export function burns(cat: Catalog, kind: number, item: number): boolean {
  const b = cat.machines[kind]!.burns;
  return cat.fuel[item]! > 0 && (b === null || b.includes(cat.chain[item]!));
}

/**
 * The first energy store whose energy reaches the 1 × 1 structure on `at`
 * and that `ok` accepts, or -1: those straight next to it first (the one
 * below first, see edgeTile), then those farther off whose reach covers it
 * (see StoreDef.reach), row by row from the top, then those of the grid a
 * pole brings there (see World.grid).
 */
function storeFor(w: World, at: At, ok: (c: number) => boolean): number {
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(at, i);
    const c = w.machineAt(t.x, t.y);
    if (c >= 0 && w.cat.machines[w.machines[c]!.kind]!.store > 0 && ok(c)) return c;
  }
  const far = w.cat.maxReach;
  for (let dy = -far; dy <= far; dy++) {
    for (let dx = -far; dx <= far; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= 1 || !w.inMap(at.x + dx, at.y + dy)) continue;
      const c = w.machineAt(at.x + dx, at.y + dy);
      if (c >= 0 && w.cat.machines[w.machines[c]!.kind]!.store > 0 && w.cat.machines[w.machines[c]!.kind]!.reach >= Math.max(Math.abs(dx), Math.abs(dy)) && ok(c)) return c;
    }
  }
  const grid = w.grid;
  const groups = grid.at.get(at.y * MAP + at.x);
  if (groups) for (const g of groups) for (const c of grid.stores[g]!) if (ok(c)) return c;
  return -1;
}

/**
 * The first energy store reaching a spawner (see storeFor) that boosts it
 * and has the energy for its next item, or -1. A spawner that drops fuel is
 * never boosted: a camp eating from it would otherwise run on its own boost.
 */
export function boostStore(w: World, s: Spawner): number {
  if (w.cat.spawners[s.kind]!.items.some((i) => w.cat.fuel[i]! > 0)) return -1;
  return storeFor(w, s, (c) => {
    const k = w.cat.machines[w.machines[c]!.kind]!;
    return k.boost > 0 && w.machines[c]!.energy >= k.boost;
  });
}

/** The first energy store reaching a machine (see storeFor) holding at least `energy`, or -1. */
function energyStore(w: World, index: number, energy: number): number {
  return storeFor(w, w.machines[index]!, (c) => w.machines[c]!.energy >= energy);
}

/** Energy a battery takes from the grid each time it does. */
const CHARGE = 20;

/** The store of its grid a battery takes energy from now: one burning fuel that is more than half full; -1 for none, or when the battery is full. */
function chargeFrom(w: World, index: number): number {
  const m = w.machines[index]!;
  if (!w.cat.machines[m.kind]!.battery || m.energy >= w.storeCap(m)) return -1;
  const grid = w.grid;
  for (const c of grid.stores[grid.group[index]!]!) {
    const s = w.machines[c]!;
    if (!w.cat.machines[s.kind]!.battery && s.energy > w.storeCap(s) / 2) return c;
  }
  return -1;
}

/** Moves what a battery takes at once from the store it takes it from (see chargeFrom). */
function charge(w: World, index: number): void {
  const from = chargeFrom(w, index);
  if (from < 0) return;
  const m = w.machines[index]!;
  const s = w.machines[from]!;
  const n = Math.min(CHARGE, w.storeCap(m) - m.energy, Math.ceil(s.energy - w.storeCap(s) / 2));
  s.energy -= n;
  m.energy += n;
}

/** The energy on the grid a machine is linked to, and how much its stores fill up to. */
export function gridEnergy(w: World, index: number): { readonly held: number; readonly cap: number } {
  const grid = w.grid;
  let held = 0;
  let cap = 0;
  for (const c of grid.stores[grid.group[index]!] ?? []) {
    held += w.machines[c]!.energy;
    cap += w.storeCap(w.machines[c]!);
  }
  return { held, cap };
}

/** Whether a container has room for an item: it holds that item and isn't full of it, or it has a kind free. */
export function accepts(w: World, index: number, item: number): boolean {
  const c = w.containers[index]!;
  const h = c.held.find((x) => x.item === item);
  return h ? h.count < w.capacity(index) : c.held.length < w.cat.containers[c.kind]!.kinds;
}

/** Puts an item into a container that accepts it. */
function store(w: World, index: number, item: number): void {
  const c = w.containers[index]!;
  const h = c.held.find((x) => x.item === item);
  if (h) h.count++;
  else c.held.push({ item, count: 1 });
}

/**
 * Takes one item out of a non-empty container: `item`, or else one of the
 * kind it holds first, whose slot then goes last, so taking in turn gives
 * every kind a turn. A kind's slot frees up when its last item is out.
 */
function unstore(w: World, index: number, item = -1): number {
  const c = w.containers[index]!;
  const i = item < 0 ? 0 : c.held.findIndex((x) => x.item === item);
  const h = c.held[i]!;
  c.held.splice(i, 1);
  if (--h.count > 0) c.held.push(h);
  return h.item;
}

/** Whether a container takes the output of the machines touching it: one holding a single kind does, a hopper doesn't (see outputTarget). */
function catches(w: World, index: number): boolean {
  return w.cat.containers[w.containers[index]!.kind]!.kinds === 1;
}

/** Every item in a container's slots, one entry each. */
function slotItems(held: readonly Slot[]): number[] {
  return held.flatMap((h) => Array.from({ length: h.count }, () => h.item));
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
    const o = to;
    const era = shoves(w, s, o) ? groundShort(w, s, o) : -1;
    return era >= 0 ? refused(to, { why: "foundation", era }) : NONE;
  }
  const s = w.structure(from.x, from.y);
  if (s) {
    const o = to;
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
    w.machines[machine]!.lent = false;
    if (picks(w, w.machines[machine]!)) w.machines[machine]!.pick = a;
    else w.setMerge(machine, ...targetMerge(w, machine, a)!);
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
 * A new era opens where its goal was made, on `at`: the goal item may turn
 * into the era's first spawner (on its tile, or beside it on the nearest
 * free tile when `onTile` is false, as a goal structure stays on its tile),
 * and each of the era's start spawners comes on a tile of the ring of land
 * the era opens, which the player gets for it (see giftTiles).
 */
function openEra(w: World, at: At, onTile = true): At[] {
  const placed: At[] = [];
  const add = (kind: number, t: At) => {
    const s = w.spawners[w.addSpawner(kind, t.x, t.y, w.cat.spawners[kind]!.stock, 0)]!;
    s.given = true;
    s.untapped = !w.tapped[kind];
    placed.push(t);
  };
  const hearth = w.cat.fromGoal[w.era]!;
  const beside = hearth >= 0 ? (onTile ? at : nearestFree(w, at)) : null;
  if (beside) {
    if (onTile) w.setItem(at.x, at.y, -1);
    add(hearth, beside);
  }
  const starts = w.cat.starts[w.era]!;
  giftTiles(w, at, starts.length).forEach((t, i) => {
    w.gifts[t.y * MAP + t.x] = 1;
    add(starts[i]!, t);
  });
  return placed;
}

/**
 * Up to `n` tiles for an era's start spawners, in the ring of plots the
 * era opens (era k opens ring k + 1, see plotRing): on its inner edge, so
 * the plots of the ring inside it give each room to drop its items. First
 * tiles touching owned plots, so they work at once; then those nearest
 * `near`. Tiles don't touch each other while there are others to pick.
 * None in the last ring, which no era after opens.
 */
function giftTiles(w: World, near: At, n: number): At[] {
  const ring = w.era + 1;
  if (n === 0 || ring > (PLOTS - START) / 2) return [];
  const ringOf = (x: number, y: number) => (w.inMap(x, y) ? plotRing(Math.floor(x / PLOT), Math.floor(y / PLOT)) : -1);
  const touchesPlot = (x: number, y: number) => {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (w.plotOwned(Math.floor((x + dx) / PLOT), Math.floor((y + dy) / PLOT)) && w.inMap(x + dx, y + dy)) return true;
    return false;
  };
  const list: { x: number; y: number; land: boolean; d: number }[] = [];
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      if (ringOf(x, y) !== ring || w.owned(x, y) || w.cell(x, y) !== 0) continue;
      if (ringOf(x - 1, y) !== ring - 1 && ringOf(x + 1, y) !== ring - 1 && ringOf(x, y - 1) !== ring - 1 && ringOf(x, y + 1) !== ring - 1) continue;
      list.push({ x, y, land: touchesPlot(x, y), d: (x - near.x) ** 2 + (y - near.y) ** 2 });
    }
  }
  list.sort((a, b) => Number(b.land) - Number(a.land) || a.d - b.d || a.y - b.y || a.x - b.x);
  const picked: At[] = [];
  const apart = (t: At) => picked.every((p) => Math.abs(p.x - t.x) > 1 || Math.abs(p.y - t.y) > 1);
  for (const t of list) if (picked.length < n && apart(t)) picked.push({ x: t.x, y: t.y });
  for (const t of list) if (picked.length < n && !picked.some((p) => p.x === t.x && p.y === t.y)) picked.push({ x: t.x, y: t.y });
  return picked;
}

/** Whether a tap on a tile does something of its own: a spawner drops an item, a container gives one back. */
export function tappable(w: World, at: At): boolean {
  return w.spawnerAt(at.x, at.y) >= 0 || w.containerAt(at.x, at.y) >= 0;
}

/** Why nothing can come out of a structure on `at` (see outlet): none of the land around it is the player's, or all of it is taken. */
function noOutlet(w: World, at: At): GameEvent {
  return refused(at, alone(w, at) ? { why: "alone" } : { why: "full" });
}

/** The player taps a spawner or container: one item from its stock comes out (see outlet). */
export function tap(w: World, at: At): GameEvent {
  const box = w.containerAt(at.x, at.y);
  if (box >= 0) {
    const c = w.containers[box]!;
    if (c.held.length === 0) return refused(at, { why: "empty", refills: false });
    const to = outlet(w, at);
    if (!to) return noOutlet(w, at);
    const item = unstore(w, box);
    w.setItem(to.x, to.y, item);
    return { kind: "taken", from: at, to, item, container: box };
  }
  const index = w.spawnerAt(at.x, at.y);
  if (index < 0) return NONE;
  const s = w.spawners[index]!;
  if (s.stock <= 0) return refused(at, { why: "empty", refills: true });
  const to = outlet(w, at);
  if (!to) return noOutlet(w, at);
  // The first tap of a kind stops every spawner of it glowing: the player knows it now.
  if (!w.tapped[s.kind]) {
    w.tapped[s.kind] = 1;
    for (const o of w.spawners) if (o.kind === s.kind) o.untapped = false;
  }
  const item = takeFromSpawner(w, index);
  const found = w.discover(item);
  w.setItem(to.x, to.y, item);
  return { kind: "spawn", from: at, to, item, found };
}

/**
 * Takes one item out of a spawner's stock (which must not be empty),
 * picked by weight. A spawner's level may drop it a level higher.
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
  // Its level may drop it a level higher; each chance draws only when there is one, so a level 0 spawner rolls as before.
  const better = betterSteps(s.level);
  if (better > 0 && w.cat.level[item]! >= 0 && w.cat.level[item]! < LEVELS - 1 && random(w.random) < LEVEL_UPGRADE * better) item++;
  if (s.stock >= w.cat.spawners[s.kind]!.stock) s.timer = 0;
  s.stock--;
  return item;
}

/** What an item sells for. */
export function salePrice(w: World, item: number): number {
  return w.cat.price[item]!;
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
  if (!c || c.held.length === 0) return NONE;
  // One holding several kinds is shown as its first kind; the amount is everything's.
  const item = c.held[0]!.item;
  let count = 0;
  let amount = 0;
  for (const h of c.held) {
    const paid = salePrice(w, h.item) * h.count;
    w.currencies[w.cat.era[h.item]!]! += paid;
    amount += paid;
    count += h.count;
  }
  c.held = [];
  return { kind: "sold", at: { x: c.x, y: c.y }, item, amount, count };
}

/** The highest level Declutter may sell up to: below the top, so top items stay for what two of them make. */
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
export function pay(w: World, cost: Cost): void {
  cost.money.forEach((m, e) => (w.currencies[e]! -= m));
  payItems(w, cost.items);
}

/** Share of what a bought machine cost that selling it pays back. */
export const SELL_BACK = 0.5;

/**
 * What selling the thing on a tile would pay, or null when there is nothing
 * there that sells. An item pays its price. A bought machine (see
 * MachineDef.made) pays back SELL_BACK of its cost, rounded down: what
 * buying it again would cost, so selling and buying back never gains
 * anything; what it holds sells at full price. A structure made by merging
 * isn't sold but taken apart (see takeApart).
 */
export function refund(w: World, at: At): Refund | null {
  const cat = w.cat;
  const item = w.itemAt(at.x, at.y);
  const money = cat.eras.map(() => 0);
  if (item >= 0) {
    money[cat.era[item]!] = salePrice(w, item);
    return { money, items: NO_ITEMS };
  }
  const s = w.structure(at.x, at.y);
  if (!s || s.type !== "machine") return null;
  const m = s.thing;
  const k = cat.machines[m.kind]!;
  if (k.made) return null;
  const held = (id: number, count: number) => {
    if (id >= 0 && count > 0) money[cat.era[id]!]! += salePrice(w, id) * count;
  };
  m.inputs.forEach((id, i) => held(id, m.buffer[i]!));
  // A finished run waiting for room.
  if (m.output >= 0 && m.progress >= w.work(m)) held(m.output, m.extra ? 2 : 1);
  held(m.load, 1);
  if (m.cross) held(m.cross.load, 1);
  money[k.era]! += Math.floor(k.price * SELL_BACK);
  // Its items, if it cost any: only the first of a kind is free of them.
  const items: ItemCost[] = [];
  if (machinesOf(w, m.kind) > 1) {
    for (const c of k.items) {
      const n = Math.floor(c.count * SELL_BACK);
      if (n > 0) items.push({ item: c.item, count: n });
    }
  }
  return { money, items };
}

/**
 * The player sells whatever is on a tile (see refund). A structure leaves
 * the map; items it gives back land as everything that comes out does (see
 * outlet), the tiles it covered first; any that find no room at all are
 * lost. One locked in place isn't sold.
 */
export function sellAt(w: World, at: At): GameEvent {
  if (w.itemAt(at.x, at.y) >= 0) return sell(w, at);
  const s = w.structure(at.x, at.y);
  if (!s) return NONE;
  if (s.thing.locked) return refused(at, { why: "locked", apart: false });
  const r = refund(w, at);
  if (!r) return NONE;
  const origin = { x: s.x, y: s.y };
  const { key } = s;
  w.removeStructure(s);
  r.money.forEach((m, e) => (w.currencies[e]! += m));
  const placed: At[] = [];
  for (const c of r.items) {
    for (let n = 0; n < c.count; n++) {
      const to = outlet(w, origin, true);
      if (!to) break;
      w.setItem(to.x, to.y, c.item);
      placed.push(to);
    }
  }
  return { kind: "dismantled", at: origin, key, money: r.money, items: placed };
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
  for (const c of w.containers) n += boxHas(c, item);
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
      const h = box.held.find((x) => x.item === c.item);
      if (!h) continue;
      const take = Math.min(left, h.count);
      left -= take;
      h.count -= take;
      if (h.count === 0) box.held.splice(box.held.indexOf(h), 1);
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
  return machinesOf(w, kind) > 0 ? w.cat.machines[kind]!.items : NO_ITEMS;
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
  return Math.round((era.baseValue * PLOT_BASE * PLOT_GROWTH ** w.ownedInRing(ring)));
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
 * one and is unlocked (its item made once), or -1 before any. Laying it
 * over an older one replaces that.
 */
export function foundationEra(w: World): number {
  for (let e = w.era; e >= 0; e--) {
    const f = w.cat.foundation[e];
    if (f && w.discovered[f.unlock]) return e;
  }
  return -1;
}

/** What one tile of an era's foundation costs: its price in that era's currency. */
export function foundationCost(w: World, era: number): Cost {
  return costIn(w, era, w.cat.foundation[era]!.price, []);
}

/** Whether a machine of a kind could stand on (x, y): the tile has its foundation or a later one. */
export function grounded(w: World, kind: number, x: number, y: number): boolean {
  const k = w.cat.machines[kind]!;
  return k.ground < 0 || w.groundAt(x, y) >= k.ground;
}

/**
 * The foundation a structure moving to `o` lacks there, as the era it
 * needs, or -1 when it has what it needs: a machine needs its foundation
 * under its new tile, and one it trades places with (see
 * shoves) needs it where the mover was.
 */
function groundShort(w: World, s: Structure, o: At): number {
  if (s.type === "machine" && !grounded(w, s.thing.kind, o.x, o.y)) return w.cat.machines[s.thing.kind]!.ground;
  const other = w.structure(o.x, o.y);
  if (other && other.thing !== s.thing && other.type === "machine" && !grounded(w, other.thing.kind, s.x, s.y)) return w.cat.machines[other.thing.kind]!.ground;
  return -1;
}

/** What taking an era's foundation off a tile gives back: half its price, per era index. */
export function foundationBack(w: World, era: number): number[] {
  const money = w.cat.eras.map(() => 0);
  money[era] = Math.floor(w.cat.foundation[era]!.price / 2);
  return money;
}

/**
 * The player lays the current foundation (see foundationEra) on a tile of
 * their land, whatever lies or stands on it, paying its price. An older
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
  const money = old >= 0 ? foundationBack(w, old) : w.cat.eras.map(() => 0);
  money.forEach((m, e) => (w.currencies[e]! += m));
  return { kind: "ground", at, era, money };
}

/**
 * The player takes the foundation off a tile: it gives back half its price
 * (see foundationBack). Not from under a machine that needs it.
 */
export function removeFoundation(w: World, at: At): GameEvent {
  const old = w.groundAt(at.x, at.y);
  if (old < 0) return NONE;
  const m = w.machineAt(at.x, at.y);
  if (m >= 0 && w.cat.machines[w.machines[m]!.kind]!.ground >= 0) return refused(at, { why: "standing" });
  w.ground[at.y * MAP + at.x] = 0;
  const money = foundationBack(w, old);
  money.forEach((m, e) => (w.currencies[e]! += m));
  return { kind: "ground", at, era: -1, money };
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
  // A structure an item is dropped on counts as a top item: those make structures.
  const levels = "on" in r ? LEVELS - 1 + w.cat.level[r.item]! : w.cat.level[r.a]! + w.cat.level[r.b]!;
  return Math.max(1, HINT_PER_LEVEL * levels);
}

/** A merge a hint can reveal: an item recipe, two items making a structure, or an item dropped on a structure making another. */
export type Hintable = RecipeInfo | BuildInfo | UpgradeInfo;

/** Every merge a hint can reveal, in the order hints reveal them: item recipes, then structures from two items, then structures grown from another. */
export function hintables(w: World): readonly Hintable[] {
  return [...w.cat.recipes, ...w.cat.builds, ...w.cat.upgrades];
}

/** The era whose recipes a hintable merge is among (see BuildInfo.recipeEra). */
export function hintEra(r: Hintable): number {
  return "recipeEra" in r ? r.recipeEra : r.era;
}

/** Whether the player has made a hintable merge already: the recipe's merge, or the structure. */
export function hintMade(w: World, r: Hintable): boolean {
  return "type" in r.out ? w.built.has(structureKey(w.cat, r.out)) : w.recipes.has(r.key);
}

/** Whether the player has had both ingredients of a hintable merge at least once: items on their land, a structure they made or have. */
function hintReady(w: World, r: Hintable): boolean {
  if ("on" in r) return w.discovered[r.item] === 1 && (w.built.has(structureKey(w.cat, r.on)) || hasKind(w, r.on));
  return w.discovered[r.a] === 1 && w.discovered[r.b] === 1;
}

/** Whether a structure of a kind stands on the player's land. */
function hasKind(w: World, r: StructureRef): boolean {
  const list: readonly { readonly kind: number }[] = r.type === "spawner" ? w.spawners : r.type === "machine" ? w.machines : w.containers;
  return list.some((s) => s.kind === r.kind);
}

/**
 * The merge a hint for this era would reveal: the first in content order
 * (see hintables), not made or hinted yet whose two ingredients have both
 * been made at least once (see hintReady); null if none. An item counts
 * once it has been on the player's land, tapped from a spawner too, but
 * not for a spawner that could drop it or a hint for its recipe.
 */
export function nextHint(w: World, era: number): Hintable | null {
  if (era > w.era) return null;
  for (const r of hintables(w)) {
    if (hintEra(r) !== era || w.hints.has(r.key) || hintMade(w, r)) continue;
    if (hintReady(w, r)) return r;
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

/** Whether the player may buy a machine yet: the item it waits for has been made. */
export function machineUnlocked(w: World, kind: number): boolean {
  const k = w.cat.machines[kind]!;
  return k.era <= w.era && (k.unlock < 0 || w.discovered[k.unlock] === 1);
}

/** Price of a bought machine of a kind, in its era's currency: the same for every one. */
export function machinePrice(w: World, kind: number): number {
  return w.cat.machines[kind]!.price;
}

export function machinesOf(w: World, kind: number): number {
  let n = 0;
  for (const m of w.machines) if (m.kind === kind) n++;
  return n;
}

/** Whether a machine could be placed on `at`. */
export function canBuild(w: World, kind: number, at: At): boolean {
  return machineUnlocked(w, kind) && w.fits(at.x, at.y) && grounded(w, kind, at.x, at.y);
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
 * The player lays a bridge of `kind` over the plain belt on `at`, where a
 * second belt is to cross: it takes the belt's place for a bridge's cost,
 * the belt pays back what selling it would, and what it carried goes on
 * over the bridge.
 */
export function bridgeOver(w: World, kind: number, at: At): GameEvent {
  const s = w.structure(at.x, at.y);
  if (!s || s.type !== "machine" || !w.cat.machines[kind]!.cross || !machineUnlocked(w, kind)) return NONE;
  const m = s.thing;
  const under = w.cat.machines[m.kind]!;
  if (!under.belt || under.split || under.cross || m.level > 0) return NONE;
  if (m.locked) return refused(at, { why: "locked", apart: false });
  const cost = machineCost(w, kind);
  const no = unpaid(w, cost, at);
  if (no) return no;
  pay(w, cost);
  const { load, dir, progress } = m;
  m.load = -1;
  refund(w, at)!.money.forEach((n, e) => (w.currencies[e]! += n));
  w.removeStructure(s);
  const machine = w.addMachine(kind, at.x, at.y);
  if (load >= 0) Object.assign(laneOf(w.machines[machine]!, dir), { dir, load, progress });
  return { kind: "built", at, machine, cost: cost.money[w.cat.machines[kind]!.era]! };
}

const NO_IDS: readonly number[] = [];

/** What a machine is doing: unset (a machine made for one item, or an energy store), waiting for inputs, noEnergy (inputs there, no energy store reaching it with enough), working, or done with no free tile for its output. */
export type MachineStatus = "unset" | "waiting" | "noEnergy" | "working" | "blocked";

export function machineStatus(w: World, index: number): MachineStatus {
  const m = w.machines[index]!;
  if (w.cat.machines[m.kind]!.belt) {
    const lanes = m.cross ? [m, m.cross] : [m];
    const on = lanes.filter((l) => l.load >= 0);
    return on.length === 0 ? "waiting" : on.some((l) => l.progress < w.work(m)) ? "working" : "blocked";
  }
  if (w.cat.machines[m.kind]!.arm > 0) {
    if (m.load >= 0) return m.progress >= w.work(m) ? "blocked" : "working";
    if (m.pick < 0 || !m.to) return "unset";
    if (!armSource(w, m)) return "waiting";
    return armTarget(w, m, m.pick) ? (starved(w, index) ? "noEnergy" : "waiting") : "blocked";
  }
  if (m.output < 0) return "unset";
  if (m.progress < 0) return hasInputs(m) && w.cat.machines[m.kind]!.energy > 0 ? "noEnergy" : "waiting";
  return m.progress >= w.work(m) ? "blocked" : "working";
}

/**
 * Whether a machine that uses energy has none to start its next run: it isn't under way, and no energy store reaching it holds enough.
 * Unlike machineStatus's noEnergy, it doesn't wait for the inputs to be
 * there; a machine made for one item needs nothing until set.
 */
export function starved(w: World, index: number): boolean {
  const m = w.machines[index]!;
  const kind = w.cat.machines[m.kind]!;
  if (kind.energy === 0 || m.progress >= 0 || (kind.arm > 0 ? m.pick < 0 || !m.to : m.output < 0)) return false;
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
    if (s.stock >= w.cat.spawners[s.kind]!.stock) continue;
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
    if (w.cat.machines[w.machines[i]!.kind]!.belt) {
      const m = w.machines[i]!;
      const e = convey(w, i, m);
      if (e) (events ??= []).push(e);
      const over = m.cross ? convey(w, i, m.cross) : null;
      if (over) (events ??= []).push(over);
      continue;
    }
    if (w.cat.machines[w.machines[i]!.kind]!.arm > 0) {
      const e = swing(w, i);
      if (e) (events ??= []).push(e);
      continue;
    }
    // Machines take turns reaching, so their pulls spread over the ticks.
    if ((w.tick + i) % PULL_TICKS === 0) charge(w, i);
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
 * that one change nothing else, so skip() may jump over them. `why`,
 * when given, gets what the returned tick is for (for the power log).
 */
export function quietTicks(w: World, why?: { source: string }): number {
  let next = Infinity;
  let source = "none";
  const sooner = (ticks: number, what: string) => {
    if (ticks < next) {
      next = ticks;
      source = what;
    }
  };
  for (const s of w.spawners) {
    if (s.stock < w.cat.spawners[s.kind]!.stock) sooner(Math.max(1, Math.ceil((w.refill(s) - s.timer) / (boostStore(w, s) >= 0 ? BOOST : 1))), "refill");
  }
  for (let i = 0; i < w.machines.length && next > 1; i++) {
    const m = w.machines[i]!;
    if (w.cat.machines[m.kind]!.belt) {
      sooner(beltQuiet(w, i, m), "belt");
      if (m.cross) sooner(beltQuiet(w, i, m.cross), "belt");
      continue;
    }
    if (w.cat.machines[m.kind]!.arm > 0) {
      if (m.load < 0) {
        if (armReady(w, i)) sooner(PULL_TICKS - ((w.tick + i) % PULL_TICKS), "pull");
      } else if (m.progress < w.work(m)) sooner(w.work(m) - m.progress, "run");
      else if (armTarget(w, m, m.load)) sooner(1, "output");
      continue;
    }
    // Machine i reaches on the steps where (tick + i) is a multiple of PULL_TICKS.
    if (pullSource(w, i) || chargeFrom(w, i) >= 0) sooner(PULL_TICKS - ((w.tick + i) % PULL_TICKS), "pull");
    if (m.output < 0) continue;
    const kind = w.cat.machines[m.kind]!;
    const ticks = w.work(m);
    if (m.progress < 0) {
      if (hasInputs(m) && (kind.energy <= 0 || energyStore(w, i, kind.energy) >= 0)) sooner(1, "start");
    } else if (m.progress < ticks) sooner(ticks - m.progress, "run");
    else if (outputTarget(w, i)) sooner(1, "output");
  }
  if (why) why.source = source;
  return next;
}

/**
 * Runs `n` steps that quietTicks() says only count, all at once: the same
 * world as calling step() n times. `n` must be below quietTicks(w).
 */
export function skip(w: World, n: number): void {
  w.tick += n;
  for (const s of w.spawners) if (s.stock < w.cat.spawners[s.kind]!.stock) s.timer += n * (boostStore(w, s) >= 0 ? BOOST : 1);
  for (const m of w.machines) {
    if (w.cat.machines[m.kind]!.belt) {
      if (m.load >= 0 && m.progress < w.work(m)) m.progress += n;
      if (m.cross && m.cross.load >= 0 && m.cross.progress < w.work(m)) m.cross.progress += n;
    } else if ((m.output >= 0 || m.load >= 0) && m.progress >= 0 && m.progress < w.work(m)) m.progress += n;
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
  if (m.output < 0) return null; // a machine made for one item, not set yet
  const kind = w.cat.machines[m.kind]!;
  if (m.progress < 0) {
    if (!hasInputs(m)) return null;
    // A run takes its energy from an energy store reaching the machine.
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
  const out = outputTarget(w, index);
  if (!out) return null;
  // Its level: now and then a run makes a second item.
  const better = betterSteps(m.level);
  if (m.extra) m.extra = false;
  else if (better > 0 && random(w.random) < LEVEL_DOUBLE * better) m.extra = true;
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
    spawners = openEra(w, out.at, onTile);
  }
  return { kind: "made", from: { x: m.x, y: m.y }, to: out.at, item: m.output, machine: index, into: out.into, container: out.container, found, ...(spawners ? { newEra: true, spawners } : {}) };
}

/** Where an arm would put an item now: into the machine or container on its tile (see Machine.to), or onto it when free; null while it can't. */
function armTarget(w: World, m: Machine, item: number): { readonly at: At; readonly into: number; readonly container: number } | null {
  if (!m.to) return null;
  const at = { x: m.x + m.to.dx, y: m.y + m.to.dy };
  const into = w.machineAt(at.x, at.y);
  if (into >= 0) return room(w, into, item) >= 0 ? { at, into, container: -1 } : null;
  const container = w.containerAt(at.x, at.y);
  if (container >= 0) return accepts(w, container, item) ? { at, into: -1, container } : null;
  return w.free(at.x, at.y) ? { at, into: -1, container: -1 } : null;
}

/** Where an arm takes its item from now: a container in its reach holding one, else one lying there, row by row, never from the tile it puts it on; null for none. */
function armSource(w: World, m: Machine): { readonly at: At; readonly container: number } | null {
  const far = w.cat.machines[m.kind]!.arm;
  let lying: At | null = null;
  for (let dy = -far; dy <= far; dy++) {
    for (let dx = -far; dx <= far; dx++) {
      if ((m.to && dx === m.to.dx && dy === m.to.dy) || !w.inMap(m.x + dx, m.y + dy)) continue;
      const at = { x: m.x + dx, y: m.y + dy };
      if (!lying && w.itemAt(at.x, at.y) === m.pick) lying = at;
      const container = w.containerAt(at.x, at.y);
      if (container >= 0 && boxHas(w.containers[container]!, m.pick) > 0) return { at, container };
    }
  }
  return lying && { at: lying, container: -1 };
}

/** Whether an arm carrying nothing can start: it is set, has energy, something to take and somewhere to put it. */
function armReady(w: World, index: number): boolean {
  const m = w.machines[index]!;
  if (m.pick < 0 || !armTarget(w, m, m.pick)) return false;
  const { energy } = w.cat.machines[m.kind]!;
  return (energy === 0 || energyStore(w, index, energy) >= 0) && armSource(w, m) !== null;
}

/** One tick of an arm: on its turn it takes its item (see armSource), carries it for its work time, and puts it down (see armTarget) or waits until it can. */
function swing(w: World, index: number): GameEvent | null {
  const m = w.machines[index]!;
  const here = { x: m.x, y: m.y };
  if (m.load < 0) {
    if ((w.tick + index) % PULL_TICKS !== 0 || !armReady(w, index)) return null;
    const energy = w.cat.machines[m.kind]!.energy;
    if (energy > 0) w.machines[energyStore(w, index, energy)]!.energy -= energy;
    const src = armSource(w, m)!;
    if (src.container >= 0) unstore(w, src.container, m.pick);
    else w.setItem(src.at.x, src.at.y, -1);
    m.load = m.pick;
    m.progress = 0;
    return { kind: "pulled", from: src.at, to: here, item: m.load, machine: index, found: false };
  }
  const ticks = w.work(m);
  if (m.progress < ticks && ++m.progress < ticks) return null;
  const item = m.load;
  const out = armTarget(w, m, item);
  if (!out) return null;
  m.load = -1;
  m.progress = -1;
  if (out.into >= 0) put(w, out.into, room(w, out.into, item), item);
  else if (out.container >= 0) store(w, out.container, item);
  else w.setItem(out.at.x, out.at.y, item);
  return { kind: "made", from: here, to: out.at, item, machine: index, into: out.into, container: out.container, found: false };
}

/** The player gives the arm on `at` the tile it puts things on: any of their land it reaches (see MachineDef.far) but its own. */
export function aimArm(w: World, at: At, to: At): GameEvent {
  const index = w.machineAt(at.x, at.y);
  if (index < 0 || !w.owned(to.x, to.y)) return NONE;
  const m = w.machines[index]!;
  const dx = to.x - m.x;
  const dy = to.y - m.y;
  const k = w.cat.machines[m.kind]!;
  if (k.arm === 0 || (dx === 0 && dy === 0) || (!k.far && Math.max(Math.abs(dx), Math.abs(dy)) > k.arm)) return NONE;
  m.to = { dx, dy };
  return { kind: "aimed", at, to };
}

/** A step along each heading (see Machine.dir): down, right, left, up, the order of edgeTile's sides. */
export const DIR_DX: readonly number[] = [0, 1, -1, 0];
export const DIR_DY: readonly number[] = [1, 0, 0, -1];
/** The heading after a quarter turn clockwise on screen: down → left → up → right → down. */
const TURN: readonly number[] = [2, 0, 3, 1];

/** The tile `n` steps ahead of a belt (negative: behind it). */
export function aheadTile(m: Machine, n: number): At {
  return { x: m.x + DIR_DX[m.dir]! * n, y: m.y + DIR_DY[m.dir]! * n };
}

/** The heading of the step from one tile to the one beside it. */
function headingTo(from: At, to: At): number {
  return to.y !== from.y ? (to.y > from.y ? 0 : 3) : to.x > from.x ? 1 : 2;
}

/** The player turns a belt (with what it carries) a quarter turn clockwise. */
export function turnBelt(w: World, at: At): GameEvent {
  const index = w.machineAt(at.x, at.y);
  // A bridge has no heading of its own.
  if (index < 0 || !w.cat.machines[w.machines[index]!.kind]!.belt || w.machines[index]!.cross) return NONE;
  const m = w.machines[index]!;
  m.dir = TURN[m.dir]!;
  return { kind: "turned", at: { x: m.x, y: m.y }, dir: m.dir };
}

/** Whether the tile behind a belt is `at`: the belt points away from it. */
function beltBehindIn(belt: Machine, at: At): boolean {
  const b = aheadTile(belt, -1);
  return b.x === at.x && b.y === at.y;
}

/** The way over the bridge `m` for what goes `dir`: left and right its own fields, up and down its cross. */
function laneOf(m: Machine, dir: number): Lane {
  return DIR_DX[dir] === 0 ? m.cross! : m;
}

/**
 * Whether the bridge `m` takes an item going `dir`: nothing is on that way
 * over, and no belt across from there faces straight back at it (which
 * would leave the item stuck, and the way with it).
 */
function bridgeRoom(w: World, m: Machine, dir: number): boolean {
  if (laneOf(m, dir).load >= 0) return false;
  const n = w.machineAt(m.x + DIR_DX[dir]!, m.y + DIR_DY[dir]!);
  if (n < 0 || !w.cat.machines[w.machines[n]!.kind]!.belt || w.machines[n]!.cross) return true;
  const o = w.machines[n]!;
  return o.x + DIR_DX[o.dir]! !== m.x || o.y + DIR_DY[o.dir]! !== m.y;
}

/** The nearest air tube of a tube's kind facing its way, up to its length ahead (`way` 1) or behind it (-1); or -1. */
function tubeNext(w: World, m: Machine, way: 1 | -1): number {
  const far = w.cat.machines[m.kind]!.tube;
  for (let n = 1; n <= far; n++) {
    const i = w.machineAt(m.x + DIR_DX[m.dir]! * n * way, m.y + DIR_DY[m.dir]! * n * way);
    if (i >= 0 && w.machines[i]!.kind === m.kind && w.machines[i]!.dir === m.dir) return i;
  }
  return -1;
}

/** Whether a tube is the far end of a pair: the one behind it isn't one itself, so tubes in a line pair up from its start. */
export function tubeExit(w: World, m: Machine): boolean {
  if (w.cat.machines[m.kind]!.tube === 0) return false;
  let exit = false;
  // Count back along the line: every second one is an exit.
  for (let i = tubeNext(w, m, -1); i >= 0; i = tubeNext(w, w.machines[i]!, -1)) exit = !exit;
  return exit;
}

/** The far end the tube `m` sends to, as a machine index; -1 when it has none, is one, or `m` is no tube. */
export function tubeTo(w: World, m: Machine): number {
  return w.cat.machines[m.kind]!.tube === 0 || tubeExit(w, m) ? -1 : tubeNext(w, m, 1);
}

/** Whether the tile (x, y) is right behind the far end of a tube, which takes nothing from there. */
function tubeShut(w: World, m: Machine, x: number, y: number): boolean {
  return x === m.x - DIR_DX[m.dir]! && y === m.y - DIR_DY[m.dir]! && tubeExit(w, m);
}

/** What a belt carrying nothing takes from the tile behind it: an item lying there, else a container's item, else a spawner's drop; null if nothing. */
function beltSource(w: World, index: number): { readonly from: "item" | "container" | "spawner"; readonly at: At; readonly index: number } | null {
  const m = w.machines[index]!;
  // A bridge takes nothing itself: belts hand onto it.
  if (m.load >= 0 || m.cross || tubeExit(w, m)) return null;
  const t = aheadTile(m, -1);
  if (!w.inMap(t.x, t.y)) return null;
  if (w.itemAt(t.x, t.y) >= 0) return { from: "item", at: t, index: -1 };
  const box = w.containerAt(t.x, t.y);
  if (box >= 0) return w.containers[box]!.held.length > 0 ? { from: "container", at: t, index: box } : null;
  const s = w.spawnerAt(t.x, t.y);
  return s >= 0 && w.spawners[s]!.stock > 0 ? { from: "spawner", at: t, index: s } : null;
}

/**
 * The tiles a belt hands over to: the one ahead; for a divider, then the
 * ones to its left and right.
 */
export function beltOuts(w: World, m: Machine): At[] {
  const ahead = aheadTile(m, 1);
  if (!w.cat.machines[m.kind]!.split) return [ahead];
  const dx = DIR_DX[m.dir]!;
  const dy = DIR_DY[m.dir]!;
  return [ahead, { x: m.x + dy, y: m.y - dx }, { x: m.x - dy, y: m.y + dx }];
}

/** A belt join (see beltJoins): fed from the side to its left. */
export const JOIN_LEFT = 1;
/** A belt join (see beltJoins): fed from the side to its right. */
export const JOIN_RIGHT = 2;
/** A belt join (see beltJoins): a bend, fed from its one side (JOIN_LEFT or JOIN_RIGHT) and nothing behind it. */
export const JOIN_BEND = 4;

/** Whether the belt `n` hands over onto the tile of the belt `m` (see beltOuts, beltTarget). */
function feedsBelt(w: World, n: Machine, m: Machine): boolean {
  // A belt facing straight back takes nothing from it.
  if (!m.cross && m.x + DIR_DX[m.dir]! === n.x && m.y + DIR_DY[m.dir]! === n.y) return false;
  return !tubeShut(w, m, n.x, n.y) && handsOn(w, n, m.x - n.x, m.y - n.y);
}

/** Whether the belt `n` hands over a step (ox, oy) away; a bridge does when what is across from there hands onto it. */
function handsOn(w: World, n: Machine, ox: number, oy: number): boolean {
  if (n.cross) {
    const b = w.machineAt(n.x - ox, n.y - oy);
    return b >= 0 && w.cat.machines[w.machines[b]!.kind]!.belt && handsOn(w, w.machines[b]!, ox, oy);
  }
  const dx = DIR_DX[n.dir]!;
  const dy = DIR_DY[n.dir]!;
  if (ox === dx && oy === dy) return tubeTo(w, n) < 0;
  return w.cat.machines[n.kind]!.split && ((ox === dy && oy === -dx) || (ox === -dy && oy === dx));
}

/** Whether a belt on (x, y), beside the belt `m`, hands onto it. */
function sideFeeds(w: World, m: Machine, x: number, y: number): boolean {
  const n = w.machineAt(x, y);
  return n >= 0 && w.cat.machines[w.machines[n]!.kind]!.belt && feedsBelt(w, w.machines[n]!, m);
}

/**
 * How a belt joins its neighbours, for drawing: JOIN_LEFT and JOIN_RIGHT
 * for the sides a belt (or a divider's side) hands onto it from, with
 * JOIN_BEND when that is one side only and nothing feeds it from behind
 * (a belt handing onto it, or a spawner, machine or container). 0 for a
 * divider, a bridge and a tube, which keep their own look. Allocates nothing: it runs for every
 * belt drawn.
 */
export function beltJoins(w: World, index: number): number {
  const m = w.machines[index]!;
  if (w.cat.machines[m.kind]!.split || m.cross || w.cat.machines[m.kind]!.tube > 0) return 0;
  const dx = DIR_DX[m.dir]!;
  const dy = DIR_DY[m.dir]!;
  const joins = (sideFeeds(w, m, m.x + dy, m.y - dx) ? JOIN_LEFT : 0) | (sideFeeds(w, m, m.x - dy, m.y + dx) ? JOIN_RIGHT : 0);
  if (joins !== JOIN_LEFT && joins !== JOIN_RIGHT) return joins;
  const bx = m.x - dx;
  const by = m.y - dy;
  const behind = w.machineAt(bx, by);
  if (behind >= 0 && w.cat.machines[w.machines[behind]!.kind]!.belt) return feedsBelt(w, w.machines[behind]!, m) ? joins : joins | JOIN_BEND;
  return w.cell(bx, by) < 0 ? joins : joins | JOIN_BEND;
}

/** A belt end (see beltEnds): nothing joins it behind, so it is drawn closed there. */
export const END_BACK = 1;
/** A belt end (see beltEnds): nothing joins it ahead, so it is drawn closed there. */
export const END_FRONT = 2;
/** A divider's side (see beltEnds): it hands to its left, so its arm there is drawn. */
export const ARM_LEFT = 4;
/** A divider's side (see beltEnds): it hands to its right, so its arm there is drawn. */
export const ARM_RIGHT = 8;
/** A belt runs on under a structure (see beltEnds): behind it, ahead of it, or to a divider's left or right. */
export const UNDER_BACK = 16;
export const UNDER_FRONT = 32;
export const UNDER_LEFT = 64;
export const UNDER_RIGHT = 128;
/** It is the far end of a tube (see tubeExit), whose hood faces the other way. */
export const TUBE_OUT = 256;

/** Whether the tile (x, y) holds a spawner, container or machine other than a belt. */
function standsOn(w: World, x: number, y: number): boolean {
  if (w.cell(x, y) >= 0) return false;
  const n = w.machineAt(x, y);
  return n < 0 || !w.cat.machines[w.machines[n]!.kind]!.belt;
}

/** Whether a belt on (x, y), ahead of the belt `m` or at a divider's side, takes from it: it does not face straight back at it. */
function takesFrom(w: World, m: Machine, x: number, y: number): boolean {
  const n = w.machineAt(x, y);
  if (n < 0 || !w.cat.machines[w.machines[n]!.kind]!.belt) return false;
  const o = w.machines[n]!;
  return o.cross !== null || o.x + DIR_DX[o.dir]! !== m.x || o.y + DIR_DY[o.dir]! !== m.y;
}

/**
 * How a belt's ends meet what is around it, for drawing (beside its joins,
 * see beltJoins). END_BACK where nothing feeds it from behind: no belt
 * handing onto it, nor a spawner, container or machine; END_FRONT where
 * nothing takes from it ahead: no belt (but one facing straight back), nor
 * a machine or container (a spawner takes nothing). A bend has no back
 * end. UNDER_BACK and UNDER_FRONT where that end meets a structure, so the
 * belt runs on under it. A divider also has ARM_LEFT and ARM_RIGHT for the
 * sides it hands to, with UNDER_LEFT and UNDER_RIGHT where that is a
 * machine or container. A bridge has none; a tube is closed on the side
 * of its other end. `joins` is beltJoins's, when already known.
 * Allocates nothing: it runs for every belt drawn.
 */
export function beltEnds(w: World, index: number, joins = beltJoins(w, index)): number {
  const m = w.machines[index]!;
  if (m.cross) return 0;
  const dx = DIR_DX[m.dir]!;
  const dy = DIR_DY[m.dir]!;
  let ends = 0;
  const bx = m.x - dx;
  const by = m.y - dy;
  if (tubeExit(w, m)) ends |= END_BACK | TUBE_OUT;
  else if (standsOn(w, bx, by)) ends |= UNDER_BACK;
  else if (!(joins & JOIN_BEND) && !sideFeeds(w, m, bx, by)) ends |= END_BACK;
  const ax = m.x + dx;
  const ay = m.y + dy;
  if (tubeTo(w, m) >= 0) ends |= END_FRONT;
  else if (standsOn(w, ax, ay) && w.spawnerAt(ax, ay) < 0) ends |= UNDER_FRONT;
  else if (!takesFrom(w, m, ax, ay)) ends |= END_FRONT;
  if (w.cat.machines[m.kind]!.split) ends |= armTo(w, m, m.x + dy, m.y - dx, ARM_LEFT, UNDER_LEFT) | armTo(w, m, m.x - dy, m.y + dx, ARM_RIGHT, UNDER_RIGHT);
  return ends;
}

/** A divider's arm to its side on (x, y) (see beltEnds): `arm` where it hands there, with `under` where that is a machine or container. */
function armTo(w: World, m: Machine, x: number, y: number, arm: number, under: number): number {
  if (standsOn(w, x, y)) return w.spawnerAt(x, y) < 0 ? arm | under : 0;
  return takesFrom(w, m, x, y) ? arm : 0;
}

/**
 * Where a belt hands its item over, on the tile ahead: into a belt (not
 * one facing straight back), a machine that takes it or an energy store
 * it fuels (into ≥ 0), a container with room (container ≥ 0), or onto the
 * tile if it is free; null while none of those can take it. Spawners
 * ahead take nothing. A divider tries its sides in turn (see beltOuts),
 * from the one after the side it last handed to (`side`), and never drops
 * onto the ground; a sorter only those its item goes to (see
 * MachineDef.sort). A bridge ahead takes it when that way over is free (see
 * bridgeRoom). A tube with another end hands only to that (see tubeTo).
 * `lane` is the belt's own, or the way over a bridge.
 */
function beltTarget(w: World, index: number, lane: Lane): { readonly at: At; readonly into: number; readonly container: number; readonly side: number } | null {
  const m = w.machines[index]!;
  const item = lane.load;
  const { split, sort } = w.cat.machines[m.kind]!;
  const end = tubeTo(w, m);
  if (end >= 0) return w.machines[end]!.load < 0 ? { at: { x: w.machines[end]!.x, y: w.machines[end]!.y }, into: end, container: -1, side: 0 } : null;
  const outs = split ? beltOuts(w, m) : [{ x: m.x + DIR_DX[lane.dir]!, y: m.y + DIR_DY[lane.dir]! }];
  const first = split ? (m.last + 1) % outs.length : 0;
  for (let i = 0; i < outs.length; i++) {
    const side = (first + i) % outs.length;
    const t = outs[side]!;
    // A sorter's own item goes ahead, the rest to its sides.
    if (sort && (m.pick < 0 || item === m.pick) !== (side === 0)) continue;
    if (!w.inMap(t.x, t.y)) continue;
    const next = w.machineAt(t.x, t.y);
    if (next >= 0) {
      const n = w.machines[next]!;
      const k = w.cat.machines[n.kind]!;
      if (n.cross) {
        if (bridgeRoom(w, n, headingTo(m, t))) return { at: t, into: next, container: -1, side };
        continue;
      }
      if (room(w, next, item) < 0) continue;
      if (k.belt && n.x + DIR_DX[n.dir]! === m.x && n.y + DIR_DY[n.dir]! === m.y) continue;
      if (k.belt && tubeShut(w, n, m.x, m.y)) continue;
      return { at: t, into: next, container: -1, side };
    }
    const box = w.containerAt(t.x, t.y);
    if (box >= 0) {
      if (accepts(w, box, item)) return { at: t, into: -1, container: box, side };
      continue;
    }
    if (!split && w.free(t.x, t.y)) return { at: t, into: -1, container: -1, side };
  }
  return null;
}

/**
 * One tick of a belt. Carrying nothing, on its turn (like a machine's
 * pull), it takes what is behind it (see beltSource); a machine or belt
 * may also put an item on it (see room). It carries the item over
 * its tile in its work time, then hands it over ahead (see beltTarget), or
 * waits until it can. `lane` is the belt itself, or a bridge's way up and
 * down (see Machine.cross): each goes on its own.
 */
function convey(w: World, index: number, lane: Lane): GameEvent | null {
  const m = w.machines[index]!;
  const here = { x: m.x, y: m.y };
  if (lane.load < 0) {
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
  if (lane.progress < ticks && ++lane.progress < ticks) return null;
  const out = beltTarget(w, index, lane);
  if (!out) return null;
  const item = lane.load;
  lane.load = -1;
  lane.progress = -1;
  // A divider's next item goes to the side after this one.
  if (w.cat.machines[m.kind]!.split) m.last = out.side;
  if (out.into >= 0) {
    const next = w.machines[out.into]!;
    if (next.cross) {
      const dir = headingTo(m, out.at);
      Object.assign(laneOf(next, dir), { dir, load: item, progress: 0 });
    } else put(w, out.into, room(w, out.into, item), item);
    if (w.cat.machines[w.machines[out.into]!.kind]!.belt) return { kind: "conveyed", from: here, to: out.at, item, belt: out.into };
  } else if (out.container >= 0) store(w, out.container, item);
  else w.setItem(out.at.x, out.at.y, item);
  return { kind: "made", from: here, to: out.at, item, machine: index, into: out.into, container: out.container, found: false };
}

/** Ticks until a belt's step may do more than count (see quietTicks). */
function beltQuiet(w: World, index: number, lane: Lane): number {
  const m = w.machines[index]!;
  if (lane.load < 0) return beltSource(w, index) ? PULL_TICKS - ((w.tick + index) % PULL_TICKS) : Infinity;
  const ticks = w.work(m);
  if (lane.progress < ticks) return ticks - lane.progress;
  return beltTarget(w, index, lane) ? 1 : Infinity;
}

/**
 * The tiles a structure on `at` works with: those straight next to it,
 * never diagonal. Machines and energy stores take, hand over and power
 * only there, and only from there can a machine reach a spawner or container.
 */
export function edgeTiles(at: At): At[] {
  const out: At[] = [];
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(at, i);
    if (t.x >= 0 && t.y >= 0 && t.x < MAP && t.y < MAP) out.push(t);
  }
  return out;
}

/** The tiles an energy store with a reach, or a pole, gives energy to (see storeFor), or an arm reaches: the square round `at`, where the machine on `from` stands or would stand; for any other structure those next to it (see edgeTiles). */
export function reachTiles(w: World, from: At, at: At = from): At[] {
  const index = w.machineAt(from.x, from.y);
  const k = index >= 0 ? w.cat.machines[w.machines[index]!.kind]! : null;
  const far = k ? k.reach || k.arm : 0;
  if (far === 0) return edgeTiles(at);
  const out: At[] = [];
  for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx++) if ((dx || dy) && w.inMap(at.x + dx, at.y + dy)) out.push({ x: at.x + dx, y: at.y + dy });
  return out;
}

/** The tiles the structure on `at` works with (see edgeTiles); empty for items and free tiles. */
export function reach(w: World, at: At): At[] {
  if (!w.structure(at.x, at.y)) return [];
  const index = w.machineAt(at.x, at.y);
  // A belt works only the tiles behind and ahead of it (a divider: and its sides).
  if (index >= 0 && w.cat.machines[w.machines[index]!.kind]!.belt) {
    const m = w.machines[index]!;
    if (m.cross) return edgeTiles(at);
    // A tube's end works its other end instead of the tile on that side.
    const to = tubeTo(w, m);
    if (to >= 0 || tubeExit(w, m)) {
      const other = w.machines[to >= 0 ? to : tubeNext(w, m, -1)]!;
      const open = aheadTile(m, to >= 0 ? -1 : 1);
      return [{ x: other.x, y: other.y }, open].filter((t) => w.inMap(t.x, t.y));
    }
    return [aheadTile(m, -1), ...beltOuts(w, m)].filter((t) => w.inMap(t.x, t.y));
  }
  return reachTiles(w, at);
}

/**
 * Tile i (0 to 3) straight next to a structure, never diagonal: the one
 * below first (in front of it), then right, left and above.
 */
function edgeTile(m: At, i: number): At {
  switch (i) {
    case 0:
      return { x: m.x, y: m.y + 1 };
    case 1:
      return { x: m.x + 1, y: m.y };
    case 2:
      return { x: m.x - 1, y: m.y };
    default:
      return { x: m.x, y: m.y - 1 };
  }
}

/**
 * Where a machine's output goes, straight next to it (see
 * edgeTile): straight into a machine there that uses it and has room, so
 * machines placed side by side work as a chain. Else into a container
 * there that holds its output or is empty: the one it last put into while
 * that has room, else the first with room (the row below first). Such a
 * container claims the output: when all of them are full the machine
 * waits rather than drop it on the ground. With no such container, onto
 * the first free tile. `slot` is the edge tile used (see Machine.last).
 * A container holding several kinds (a hopper) feeds the machines touching
 * it and takes nothing from them: belts and the player fill it.
 */
function outputTarget(w: World, index: number): { at: At; into: number; container: number; slot: number } | null {
  const m = w.machines[index]!;
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(m, i);
    const next = w.machineAt(t.x, t.y);
    if (next < 0 || next === index || room(w, next, m.output) < 0) continue;
    // A belt takes it only when it points away from the machine.
    if (w.cat.machines[w.machines[next]!.kind]!.belt && (!beltBehindIn(w.machines[next]!, m) || tubeExit(w, w.machines[next]!))) continue;
    return { at: t, into: next, container: -1, slot: i };
  }
  if (m.last >= 0) {
    const t = edgeTile(m, m.last);
    const box = w.containerAt(t.x, t.y);
    if (box >= 0 && catches(w, box) && accepts(w, box, m.output)) return { at: t, into: -1, container: box, slot: m.last };
  }
  let claimed = false;
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(m, i);
    const box = w.containerAt(t.x, t.y);
    if (box < 0 || !catches(w, box)) continue;
    const c = w.containers[box]!;
    // One that holds its output, or could take it as a new kind, claims it.
    if (boxHas(c, m.output) === 0 && c.held.length >= w.cat.containers[c.kind]!.kinds) continue;
    claimed = true;
    if (accepts(w, box, m.output)) return { at: t, into: -1, container: box, slot: i };
  }
  if (claimed) return null;
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(m, i);
    if (w.free(t.x, t.y)) return { at: t, into: -1, container: -1, slot: i };
  }
  return null;
}

/**
 * A machine with room for an input reaches for one, straight next to its
 * it (see edgeTile): an item lying there first, then a container
 * there holding one, else a spawner there that can drop one. Taking from
 * a spawner uses its stock like a tap, but the machine gets only drops it
 * can use, at their odds among those. One its level raised past what it uses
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
    const item = unstore(w, src.index, w.containers[src.index]!.held.find((h) => room(w, index, h.item) >= 0)!.item);
    put(w, index, room(w, index, item), item);
    return { kind: "pulled", from: t, to: into, item, machine: index, found: false };
  }
  const item = takeFromSpawner(w, src.index, (d) => room(w, index, d) >= 0);
  const slot = room(w, index, item);
  if (slot >= 0) {
    put(w, index, slot, item);
    return { kind: "pulled", from: t, to: into, item, machine: index, found: w.discover(item) };
  }
  const spill = outlet(w, t);
  if (!spill) return { kind: "pulled", from: t, to: t, item, machine: -1, found: false };
  // Found before it lands: whatever is on the land counts as seen (see World.setItem).
  const found = w.discover(item);
  w.setItem(spill.x, spill.y, item);
  return { kind: "pulled", from: t, to: spill, item, machine: -1, found };
}

/** Where pull() would reach now, changing nothing: an item lying next to the machine, a container, or a spawner (with its index), or null. */
function pullSource(w: World, index: number): { readonly from: "item" | "container" | "spawner"; readonly at: At; readonly index: number } | null {
  if (!wantsInput(w, index)) return null;
  const m = w.machines[index]!;
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(m, i);
    const item = w.itemAt(t.x, t.y);
    if (item >= 0 && room(w, index, item) >= 0) return { from: "item", at: t, index: -1 };
  }
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(m, i);
    const box = w.containerAt(t.x, t.y);
    if (box >= 0 && w.containers[box]!.held.some((h) => room(w, index, h.item) >= 0)) return { from: "container", at: t, index: box };
  }
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(m, i);
    const s = w.spawnerAt(t.x, t.y);
    if (s < 0 || w.spawners[s]!.stock <= 0) continue;
    if (w.cat.spawners[w.spawners[s]!.kind]!.items.some((d) => room(w, index, d) >= 0)) return { from: "spawner", at: t, index: s };
  }
  return null;
}

/**
 * Where the next thing coming out of a structure on `at` lands, the same for everything that comes out: an
 * item tapped from a spawner or container, a spawner's drop a machine
 * can't use, and what a sold
 * structure gives back. Only the tiles touching it: first those of its
 * own tile if it has just left it (`own`), then the free tiles
 * straight next to it (see edgeTile: the row below, in front of it,
 * first), then its four corners (below first). Null when all are taken.
 * (A machine's finished output has its own rule: see outputTarget.)
 */
export function outlet(w: World, at: At, own = false): At | null {
  if (own && w.free(at.x, at.y)) return { x: at.x, y: at.y };
  for (let i = 0; i < 4; i++) {
    const t = edgeTile(at, i);
    if (w.free(t.x, t.y)) return t;
  }
  for (const [dx, dy] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) {
    const x = at.x + dx;
    const y = at.y + dy;
    if (w.free(x, y)) return { x, y };
  }
  return null;
}

/** Whether none of the tiles a structure on `at` drops onto (see outlet) is the player's land. */
function alone(w: World, at: At): boolean {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((dx || dy) && w.owned(at.x + dx, at.y + dy)) return false;
  return true;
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

/** Whether a spawner kind's era has been reached. */
export function spawnerUnlocked(w: World, kind: number): boolean {
  return w.cat.spawners[kind]!.era <= w.era;
}

/**
 * The player buys a machine and it goes on the free land nearest `near`
 * (in tiles, fractions allowed; see freeSpot), or is refused: when it
 * can't be paid for, or no free land is left.
 */
export function buyNear(w: World, kind: number, near: { x: number; y: number }): GameEvent {
  const no = unpaid(w, machineCost(w, kind));
  if (no) return no;
  const ground = w.cat.machines[kind]!.ground;
  const spot = freeSpot(w, near, ground < 0 ? undefined : (x, y) => grounded(w, kind, x, y));
  if (!spot) return refused(null, ground >= 0 && freeSpot(w, near) ? { why: "foundation", era: ground } : { why: "noRoom" });
  return build(w, kind, spot);
}

/**
 * The free owned tile whose middle is nearest to `near` (in tiles,
 * fractions allowed) and, given `ok`, that it accepts; null when none is
 * left. Ties go to the first in reading order.
 */
export function freeSpot(w: World, near: { x: number; y: number }, ok?: (x: number, y: number) => boolean): At | null {
  let best: At | null = null;
  let bestD = Infinity;
  for (let y = 0; y < MAP; y++) {
    for (let x = 0; x < MAP; x++) {
      const dx = x + 0.5 - near.x;
      const dy = y + 0.5 - near.y;
      const d = dx * dx + dy * dy;
      if (d < bestD && w.fits(x, y) && (!ok || ok(x, y))) {
        best = { x, y };
        bestD = d;
      }
    }
  }
  return best;
}
