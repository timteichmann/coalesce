// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The live game world: the map's tiles, owned land, spawners, machines, containers, currencies
// and the random generator, in a form the rules can work on quickly. It is
// built from a saved GameState with a catalog and turned back into one for
// saving. Building drops what the content doesn't know (removed items,
// spawners) and anything on land that isn't owned or already taken, so a
// stale or damaged save still loads into a valid world.

import { STATE_VERSION, level as savedLevel, locked, type GameState } from "../core/state.ts";
import { recipeKey, type Catalog, type StructureRef } from "./catalog.ts";
import { LEVELS } from "./content.ts";

/** Side of the land a game starts with, in plots: the middle START × START. */
export const START = 4;
/** Eras planned, from the Stone Age to the singularity: each opens one more ring of plots. */
export const ERAS = 13;
/**
 * The map is MAP × MAP tiles, bought in PLOT × PLOT plots: the start land
 * and one ring per era around it, so in the last era all of it is open.
 */
export const PLOT = 2;
export const PLOTS = START + 2 * ERAS;
export const MAP = PLOTS * PLOT;

/**
 * Which ring around the start land a plot lies in: 0 for the start land,
 * 1 for the plots around it, 2 for those around that, and so on. Ring k
 * opens with era k − 1 (see rules.ts plotEra).
 */
export function plotRing(px: number, py: number): number {
  const lo = (PLOTS - START) / 2;
  const hi = lo + START - 1;
  const d = (p: number) => (p < lo ? lo - p : p > hi ? p - hi : 0);
  return Math.max(d(px), d(py));
}

/** A machine holds inputs for this many runs. */
export const BUFFER_RUNS = 2;

/**
 * Structure levels, 0 to LEVELS − 1 (see the era concept): two equal
 * structures merge into one a level up. Odd levels make it more
 * efficient (a spawner refills faster, a machine runs faster, an energy
 * store gets more energy from its fuel), even ones better (a spawner may
 * drop an item a level higher, a machine may make two items, an energy
 * store holds more, a container holds twice as much at every level).
 * [proposal: numbers]
 */
export const LEVEL_SPEED = 1.5;
/** Chance per better step that a spawner drops an item a level higher. */
export const LEVEL_UPGRADE = 0.15;
/** Chance per better step that a machine run makes a second item. */
export const LEVEL_DOUBLE = 0.1;

/** Efficiency steps of a level: one per odd level up to it. */
export function speedSteps(level: number): number {
  return Math.floor((level + 1) / 2);
}

/** Better-item steps of a level: one per even level above 0 up to it. */
export function betterSteps(level: number): number {
  return Math.floor(level / 2);
}

/** How many items a container holds, all kinds together. */
export function boxCount(c: Container): number {
  let n = 0;
  for (const h of c.held) n += h.count;
  return n;
}

/** How many of `item` a container holds. */
export function boxHas(c: Container, item: number): number {
  return c.held.find((h) => h.item === item)?.count ?? 0;
}

/** How saves name a structure kind: "type:key", e.g. "spawner:scree". */
export function structureKey(cat: Catalog, ref: StructureRef): string {
  return `${ref.type}:${cat.structure(ref).key}`;
}

export interface Spawner {
  kind: number;
  x: number;
  y: number;
  stock: number;
  /** Ticks towards the next refill. */
  timer: number;
  /** Its level (see LEVEL_SPEED). */
  level: number;
  /**
   * Given when an era opened, or made in part from such a one: at level 0
   * it isn't taken apart into the items it is made of (it can only be
   * moved), so given spawners never turn into items.
   */
  given: boolean;
  /** Locked in place by the player: it can't be moved or sold. */
  locked: boolean;
  /**
   * The first of its kind and not tapped for an item yet: it glows to show
   * the player where to start (see World.tapped). Later spawners of a kind
   * once tapped don't.
   */
  untapped: boolean;
}

/** What goes over a belt: an item (-1: none), the ticks it has gone, and its heading (see DIR_DX). */
export interface Lane {
  dir: number;
  load: number;
  progress: number;
}

/**
 * The power grid as linked now (see StoreDef.grid): groups of poles and
 * stores linked to one another, however many links apart.
 */
export interface Grid {
  /** Per machine index: its group, or -1. */
  readonly group: readonly number[];
  /** Per group: its energy stores by machine index, those that burn fuel before the batteries. */
  readonly stores: readonly (readonly number[])[];
  /** Per tile (y × MAP + x) a pole reaches: the groups giving their energy there. */
  readonly at: ReadonlyMap<number, readonly number[]>;
  /** Pairs of machine indices to draw a wire between: as few and short as keep every group linked. */
  readonly wires: readonly (readonly [number, number])[];
}

export interface Machine {
  kind: number;
  /** Its tile. */
  x: number;
  y: number;
  /** What a machine made for one item makes from: its two items (the same one twice for same + same), or -1 while unset. */
  a: number;
  b: number;
  /** One run: item ids used and how many of each, and what it makes (-1: nothing yet). Follows from kind and merge; not saved. */
  inputs: number[];
  counts: number[];
  output: number;
  /** Items held per input, in input order. */
  buffer: number[];
  /** Ticks into the current run; -1 while waiting for inputs. A run at workTicks is done and waits for a free tile. */
  progress: number;
  /** The done run makes a second item (see LEVEL_DOUBLE), to put away after the first. Not saved. */
  extra: boolean;
  /** An energy store's stored energy, given to the machines touching it; 0 for other machines. */
  energy: number;
  /** A belt's heading: 0 down, 1 right, 2 left, 3 up (see DIR_DX); 0 for other machines. */
  dir: number;
  /** The item a belt carries, or -1. */
  load: number;
  /** A bridge's way up and down, its own dir, load and progress being its way left and right (see laneOf in rules); null for other machines. */
  cross: Lane | null;
  /** The item a sorter hands ahead or an arm carries, or -1: none set (and for other machines). */
  pick: number;
  /** Where an arm puts what it carries, in tiles from its own, so it moves along; null when not set (and for other machines). */
  to: { dx: number; dy: number } | null;
  /** What it is set to came from an outline rather than an item, so unsetting it gives none back. */
  lent: boolean;
  /** The edge tile (see edgeTile in rules) of the container it last put its output into, or -1; for a divider, the side it last handed to (see beltOuts). */
  last: number;
  /** Its level (see LEVEL_SPEED). */
  level: number;
  /** Locked in place by the player: it can't be moved or sold. */
  locked: boolean;
}

/**
 * A place a copied section (see section.ts) still lacks a structure made
 * by merging: one of that kind put there takes over what the original was
 * set to. It takes no room: an item may lie on it, and another structure
 * standing there only hides it.
 */
export interface Outline {
  readonly x: number;
  readonly y: number;
  readonly ref: StructureRef;
  /** What the original was set to (see Machine.a, b, pick and to). */
  readonly a: number;
  readonly b: number;
  readonly pick: number;
  readonly to: { readonly dx: number; readonly dy: number } | null;
}

/** One kind of item in a container and how many of it. */
export interface Slot {
  item: number;
  count: number;
}

export interface Container {
  kind: number;
  x: number;
  y: number;
  /** What it holds, one slot per kind (at most its kinds, see ContainerKind), none empty; no slots while empty. */
  held: Slot[];
  /** Its level (see LEVEL_SPEED), raised by merging two equal ones; each doubles what it holds. */
  level: number;
  /** Locked in place by the player: it can't be moved or sold. */
  locked: boolean;
}

/**
 * A spawner, machine or container on the map, seen as one kind of thing:
 * which array it is in and where, the object itself, its tile and its
 * catalog key.
 */
export type Structure = (
  | { readonly type: "spawner"; readonly thing: Spawner }
  | { readonly type: "machine"; readonly thing: Machine }
  | { readonly type: "container"; readonly thing: Container }
) & { readonly index: number; readonly x: number; readonly y: number; readonly key: string };

/** Machine cells count down from here, below every spawner cell; container cells below every machine cell. */
const MACHINE_BASE = 1 << 20;
const CONTAINER_BASE = 1 << 26;

/**
 * Tile contents: 0 empty, > 0 item id + 1, −(spawner index + 1) for a
 * spawner, −(MACHINE_BASE + machine index + 1) for every tile a machine
 * covers, −(CONTAINER_BASE + container index + 1) for a container.
 */
export type Cell = number;

export class World {
  readonly cat: Catalog;
  readonly random: { rng: number };
  tick: number;
  era: number;
  /** Currency held, per era index. */
  readonly currencies: number[];
  readonly plots: Uint8Array;
  /**
   * Per tile: 1 for a tile owned on its own, outside the owned plots. An
   * era's start spawners each come on one (see rules.ts openEra). It is
   * owned land like any other, but plots are bought next to owned plots
   * only, not next to these.
   */
  readonly gifts: Uint8Array;
  /** Per tile: the foundation laid there, as its era index + 1, or 0 for bare ground. */
  readonly ground: Uint8Array;
  readonly cells: Int32Array;
  readonly spawners: Spawner[];
  readonly machines: Machine[];
  readonly containers: Container[];
  /** Where copied sections still lack a structure, at most one a tile. */
  readonly outlines: Outline[] = [];
  /** Per item id: 1 once the player has seen it. */
  readonly discovered: Uint8Array;
  /** Recipe keys ("a+b") the player has made. */
  readonly recipes: Set<string>;
  /** Recipe keys the player bought a hint for. */
  readonly hints: Set<string>;
  /** Structures the player has made by merging, as "type:key" (see structureKey). */
  readonly built: Set<string>;
  /** Guide lessons shown, by key (see guide.ts lessonKey). */
  readonly guide: Set<string>;
  /** Spawner kinds tapped at least once (see Spawner.untapped). */
  readonly tapped: Uint8Array;

  private constructor(cat: Catalog, s: GameState) {
    this.cat = cat;
    this.random = { rng: s.rng };
    this.tick = s.tick;
    this.era = Math.min(s.era, cat.eras.length - 1);
    this.currencies = cat.eras.map((e) => s.currencies[e.id] ?? 0);
    this.plots = new Uint8Array(PLOTS * PLOTS);
    this.gifts = new Uint8Array(MAP * MAP);
    this.ground = new Uint8Array(MAP * MAP);
    this.cells = new Int32Array(MAP * MAP);
    this.spawners = [];
    this.machines = [];
    this.containers = [];
    this.discovered = new Uint8Array(cat.key.length);
    for (const k of s.discovered) {
      const id = cat.itemId(k);
      if (id !== undefined) this.discovered[id] = 1;
    }
    const known = new Set(cat.recipes.map((r) => r.key));
    this.recipes = new Set(s.recipes.filter((r) => known.has(r)));
    const hintable = new Set([...known, ...cat.builds.map((b) => b.key), ...cat.upgrades.map((u) => u.key)]);
    this.hints = new Set(s.hints.filter((r) => hintable.has(r)));
    // Made by merging two items, or grown out of another structure with an item.
    const buildable = new Set([...cat.builds, ...cat.upgrades].map((b) => structureKey(cat, b.out)));
    this.built = new Set(s.built.filter((k) => buildable.has(k)));
    this.guide = new Set(s.guide ?? []);
    this.tapped = new Uint8Array(cat.spawners.length);
    for (const k of s.tapped) {
      const id = cat.spawnerId(k);
      if (id !== undefined) this.tapped[id] = 1;
    }
  }

  static fromSave(cat: Catalog, s: GameState): World {
    const w = new World(cat, s);
    for (const p of s.land) if (p < w.plots.length) w.plots[p] = 1;
    for (const i of s.gifts) if (i < w.gifts.length) w.gifts[i] = 1;
    if (s.land.length === 0) {
      w.startGame();
      return w;
    }
    for (const [id, tiles] of Object.entries(s.ground)) {
      const era = cat.eras.findIndex((e) => e.id === id);
      if (era < 0 || !cat.foundation[era]) continue;
      for (const i of tiles) if (i < w.ground.length && w.owned(i % MAP, Math.floor(i / MAP))) w.ground[i] = era + 1;
    }
    for (const sp of s.spawners) {
      const kind = cat.spawnerId(sp.kind);
      if (kind === undefined || !w.free(sp.x, sp.y)) continue;
      const index = w.addSpawner(kind, sp.x, sp.y, Math.min(sp.stock, w.cat.spawners[kind]!.stock), 0);
      const spawner = w.spawners[index]!;
      spawner.level = Math.min(sp.level ?? 0, LEVELS - 1);
      spawner.given = sp.given === true;
      spawner.timer = Math.min(sp.timer, w.refill(spawner) - 1);
      spawner.locked = sp.locked === true;
      spawner.untapped = sp.untapped === true && !w.tapped[kind];
    }
    for (const m of s.machines) {
      const kind = cat.machineId(m.kind);
      if (kind === undefined) continue;
      const k = cat.machines[kind]!;
      if (!w.fits(m.x, m.y)) continue;
      const machine = w.machines[w.addMachine(kind, m.x, m.y)]!;
      machine.level = Math.min(m.level ?? 0, LEVELS - 1);
      if (k.makes && m.merge) {
        const [a, b] = m.merge.split("+").map((key) => cat.itemId(key) ?? -1) as [number, number];
        const out = a >= 0 && b >= 0 ? cat.merge(a, b) : null;
        if (out && "item" in out) w.setMerge(w.machines.length - 1, a, b);
      }
      machine.buffer = machine.inputs.map((_, i) => Math.min(m.buffer[i] ?? 0, machine.counts[i]! * BUFFER_RUNS));
      machine.progress = machine.output < 0 ? -1 : Math.min(m.progress, w.work(machine));
      // An energy store may hold more than it fills up to: the last fuel taken in may overshoot.
      machine.energy = k.store > 0 ? m.energy : 0;
      if (k.belt) {
        machine.dir = m.dir ?? 0;
        const load = m.load ? cat.itemId(m.load) : undefined;
        machine.load = load ?? -1;
        machine.progress = machine.load >= 0 ? Math.max(0, Math.min(m.progress, w.work(machine))) : -1;
        if (machine.cross && m.cross) {
          const over = cat.itemId(m.cross.load) ?? -1;
          machine.cross = { dir: m.cross.dir, load: over, progress: over >= 0 ? Math.max(0, Math.min(m.cross.progress, w.work(machine))) : -1 };
        }
      }
      if (k.arm > 0) {
        machine.load = (m.load ? cat.itemId(m.load) : undefined) ?? -1;
        machine.progress = machine.load >= 0 ? Math.max(0, Math.min(m.progress, w.work(machine))) : -1;
      }
      if ((k.sort || k.arm > 0) && m.pick) machine.pick = cat.itemId(m.pick) ?? -1;
      if (m.to && k.arm > 0 && (k.far ? w.inMap(m.x + m.to[0], m.y + m.to[1]) : Math.max(Math.abs(m.to[0]), Math.abs(m.to[1])) <= k.arm) && (m.to[0] || m.to[1])) machine.to = { dx: m.to[0], dy: m.to[1] };
      machine.last = m.last !== undefined && m.last < 4 ? m.last : -1;
      machine.lent = m.lent === true;
      machine.locked = m.locked === true;
    }
    for (const c of s.containers) {
      const kind = cat.containerId(c.kind);
      if (kind === undefined) continue;
      if (!w.fits(c.x, c.y)) continue;
      const index = w.addContainer(kind, c.x, c.y);
      const box = w.containers[index]!;
      box.level = Math.min(c.level, LEVELS - 1);
      box.locked = c.locked === true;
      const kinds = cat.containers[kind]!.kinds;
      for (const [key, n] of [[c.item, c.count] as [string, number], ...(c.more ?? [])]) {
        const item = key ? cat.itemId(key) : undefined;
        if (item === undefined || n <= 0 || box.held.length >= kinds || box.held.some((h) => h.item === item)) continue;
        box.held.push({ item, count: Math.min(n, w.capacity(index)) });
        w.discovered[item] = 1;
      }
    }
    for (const [i, key] of s.items) {
      const id = cat.itemId(key);
      if (id === undefined || i >= w.cells.length) continue;
      if (w.free(i % MAP, Math.floor(i / MAP))) {
        w.cells[i] = id + 1;
        w.discovered[id] = 1;
      }
    }
    for (const o of s.outlines ?? []) {
      const [type, key] = o.key.split(":") as [StructureRef["type"], string];
      const kind = type === "spawner" ? cat.spawnerId(key) : type === "machine" ? cat.machineId(key) : type === "container" ? cat.containerId(key) : undefined;
      if (kind === undefined || !w.owned(o.x, o.y)) continue;
      const [a, b] = o.merge ? (o.merge.split("+").map((k) => cat.itemId(k) ?? -1) as [number, number]) : [-1, -1];
      const set = a >= 0 && b >= 0;
      w.addOutline({ x: o.x, y: o.y, ref: { type, kind }, a: set ? a : -1, b: set ? b : -1, pick: (o.pick ? cat.itemId(o.pick) : undefined) ?? -1, to: o.to ? { dx: o.to[0], dy: o.to[1] } : null });
    }
    return w;
  }

  toSave(): GameState {
    const currencies: Record<string, number> = {};
    this.cat.eras.forEach((e, i) => {
      if (this.currencies[i]! > 0) currencies[e.id] = this.currencies[i]!;
    });
    const plots: number[] = [];
    this.plots.forEach((v, i) => {
      if (v) plots.push(i);
    });
    const gifts: number[] = [];
    this.gifts.forEach((v, i) => {
      if (v && !this.plotOwned(Math.floor((i % MAP) / PLOT), Math.floor(Math.floor(i / MAP) / PLOT))) gifts.push(i);
    });
    const ground: Record<string, number[]> = {};
    this.ground.forEach((g, i) => {
      if (g > 0) (ground[this.cat.eras[g - 1]!.id] ??= []).push(i);
    });
    const items: [number, string][] = [];
    this.cells.forEach((c, i) => {
      if (c > 0) items.push([i, this.cat.key[c - 1]!]);
    });
    return {
      version: STATE_VERSION,
      rng: this.random.rng,
      tick: this.tick,
      era: this.era,
      currencies,
      land: plots,
      gifts,
      ground,
      items,
      spawners: this.spawners.map((s) => ({ kind: this.cat.spawners[s.kind]!.key, x: s.x, y: s.y, stock: s.stock, timer: s.timer, ...savedLevel(s), ...(s.given ? { given: true } : {}), ...locked(s), ...(s.untapped ? { untapped: true } : {}) })),
      machines: this.machines.map((m) => ({
        kind: this.cat.machines[m.kind]!.key,
        x: m.x,
        y: m.y,
        merge: m.a < 0 ? "" : recipeKey(this.cat.key[m.a]!, this.cat.key[m.b]!),
        buffer: [...m.buffer],
        progress: m.progress,
        energy: m.energy,
        ...savedLevel(m),
        ...(m.dir ? { dir: m.dir } : {}),
        ...(m.load >= 0 ? { load: this.cat.key[m.load]! } : {}),
        ...(m.cross && m.cross.load >= 0 ? { cross: { dir: m.cross.dir, load: this.cat.key[m.cross.load]!, progress: m.cross.progress } } : {}),
        ...(m.pick >= 0 ? { pick: this.cat.key[m.pick]! } : {}),
        ...(m.to ? { to: [m.to.dx, m.to.dy] as [number, number] } : {}),
        ...(m.last >= 0 ? { last: m.last } : {}),
        ...(m.lent ? { lent: true } : {}),
        ...locked(m),
      })),
      containers: this.containers.map((c) => ({
        kind: this.cat.containers[c.kind]!.key,
        x: c.x,
        y: c.y,
        item: c.held.length > 0 ? this.cat.key[c.held[0]!.item]! : "",
        count: c.held[0]?.count ?? 0,
        ...(c.held.length > 1 ? { more: c.held.slice(1).map((h): [string, number] => [this.cat.key[h.item]!, h.count]) } : {}),
        level: c.level,
        ...locked(c),
      })),
      discovered: this.cat.key.filter((_, i) => this.discovered[i] === 1),
      recipes: [...this.recipes].sort(),
      hints: [...this.hints].sort(),
      built: [...this.built].sort(),
      guide: [...this.guide].sort(),
      tapped: this.cat.spawners.filter((_, i) => this.tapped[i] === 1).map((k) => k.key).sort(),
      ...(this.outlines.length > 0
        ? {
            outlines: this.outlines.map((o) => ({
              x: o.x,
              y: o.y,
              key: structureKey(this.cat, o.ref),
              ...(o.a >= 0 ? { merge: recipeKey(this.cat.key[o.a]!, this.cat.key[o.b]!) } : {}),
              ...(o.pick >= 0 ? { pick: this.cat.key[o.pick]! } : {}),
              ...(o.to ? { to: [o.to.dx, o.to.dy] as [number, number] } : {}),
            })),
          }
        : {}),
    };
  }

  /** A new game: the START × START plots in the middle, the start spawners in a row near the centre. */
  private startGame(): void {
    for (let py = 0; py < PLOTS; py++) for (let px = 0; px < PLOTS; px++) if (plotRing(px, py) === 0) this.plots[py * PLOTS + px] = 1;
    const mid = MAP / 2;
    this.cat.start.forEach((kind, i) => {
      const x = mid - 1 + i - Math.floor((this.cat.start.length - 1) / 2);
      const s = this.spawners[this.addSpawner(kind, x, mid - 1, this.cat.spawners[kind]!.stock, 0)]!;
      s.given = true;
      s.untapped = !this.tapped[kind];
    });
  }

  inMap(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < MAP && y < MAP;
  }

  /** Whether a tile is the player's: in an owned plot, or owned on its own (see gifts). */
  owned(x: number, y: number): boolean {
    return this.inMap(x, y) && (this.plots[Math.floor(y / PLOT) * PLOTS + Math.floor(x / PLOT)] === 1 || this.gifts[y * MAP + x] === 1);
  }

  /** Whether the player has bought a plot (or got it with the start land); tiles owned on their own in it don't count. */
  plotOwned(px: number, py: number): boolean {
    return px >= 0 && py >= 0 && px < PLOTS && py < PLOTS && this.plots[py * PLOTS + px] === 1;
  }

  /** The era index of the foundation laid on a tile, or -1 for bare ground (or off the map). */
  groundAt(x: number, y: number): number {
    return this.inMap(x, y) ? this.ground[y * MAP + x]! - 1 : -1;
  }

  cell(x: number, y: number): Cell {
    return this.inMap(x, y) ? this.cells[y * MAP + x]! : 0;
  }

  /** Owned and empty. */
  free(x: number, y: number): boolean {
    return this.owned(x, y) && this.cells[y * MAP + x] === 0;
  }

  /** The item id on a tile, or -1. */
  itemAt(x: number, y: number): number {
    const c = this.cell(x, y);
    return c > 0 ? c - 1 : -1;
  }

  /** The spawner index on a tile, or -1. */
  spawnerAt(x: number, y: number): number {
    const c = this.cell(x, y);
    return c < 0 && c > -MACHINE_BASE ? -c - 1 : -1;
  }

  /** The machine index covering a tile, or -1. */
  machineAt(x: number, y: number): number {
    const c = this.cell(x, y);
    return c <= -MACHINE_BASE && c > -CONTAINER_BASE ? -c - 1 - MACHINE_BASE : -1;
  }

  /** The container index on a tile, or -1. */
  containerAt(x: number, y: number): number {
    const c = this.cell(x, y);
    return c <= -CONTAINER_BASE ? -c - 1 - CONTAINER_BASE : -1;
  }

  /** The spawner, machine or container covering a tile (see Structure), or null for an item or empty ground. */
  structure(x: number, y: number): Structure | null {
    const c = this.cell(x, y);
    if (c >= 0) return null;
    const cat = this.cat;
    const s = this.spawnerAt(x, y);
    if (s >= 0) {
      const thing = this.spawners[s]!;
      return { type: "spawner", thing, index: s, x: thing.x, y: thing.y, key: cat.spawners[thing.kind]!.key };
    }
    const m = this.machineAt(x, y);
    if (m >= 0) {
      const thing = this.machines[m]!;
      const k = cat.machines[thing.kind]!;
      return { type: "machine", thing, index: m, x: thing.x, y: thing.y, key: k.key };
    }
    const b = this.containerAt(x, y);
    const thing = this.containers[b]!;
    const k = cat.containers[thing.kind]!;
    return { type: "container", thing, index: b, x: thing.x, y: thing.y, key: k.key };
  }

  /** The spawner, machine or container object covering a tile, or null for an item or empty ground. */
  structureAt(x: number, y: number): Spawner | Machine | Container | null {
    return this.structure(x, y)?.thing ?? null;
  }

  /** Moves a structure to (x, y); the tile there must fit (see fits). */
  moveStructure(s: Structure, x: number, y: number): void {
    if (s.type === "spawner") this.moveSpawner(s.index, x, y);
    else if (s.type === "machine") this.moveMachine(s.index, x, y);
    else this.moveContainer(s.index, x, y);
  }

  /** Two structures trade places. */
  swapStructures(a: Structure, b: Structure): void {
    // Moving a onto b's tiles overwrites b there, and moving b then clears them; stamping a again puts it back.
    this.moveStructure(a, b.x, b.y);
    this.moveStructure(b, a.x, a.y);
    this.moveStructure(a, b.x, b.y);
  }

  /** Takes a structure off the map; the ones of its type after it move down an index. */
  removeStructure(s: Structure): void {
    if (s.type === "spawner") this.removeSpawner(s.index);
    else if (s.type === "machine") this.removeMachine(s.index);
    else this.removeContainer(s.index);
  }

  /** Whether the structure on a tile is locked in place. */
  lockedAt(x: number, y: number): boolean {
    return this.structureAt(x, y)?.locked === true;
  }

  /** How many items of a kind a container holds when full, with its level. */
  capacity(index: number): number {
    const c = this.containers[index]!;
    return Math.round(this.cat.containers[c.kind]!.capacity * 2 ** c.level);
  }

  /** How much energy an energy store fills up to and its level. */
  storeCap(m: { readonly kind: number; readonly level: number }): number {
    return Math.round(this.cat.machines[m.kind]!.store * 2 ** betterSteps(m.level));
  }

  /** Energy an item gives an energy store and the store's level (none: a level 0 one); 0 if it isn't fuel. */
  fuelEnergy(item: number, store: { readonly level: number } | null = null): number {
    return Math.round(this.cat.fuel[item]! * LEVEL_SPEED ** speedSteps(store?.level ?? 0));
  }

  /** Ticks a spawner takes to refill one item and its level. */
  refill(s: { readonly kind: number; readonly level: number }): number {
    const t = this.cat.spawners[s.kind]!.refillTicks;
    return s.level === 0 ? t : Math.max(1, Math.round(t / LEVEL_SPEED ** speedSteps(s.level)));
  }

  /** Ticks a machine takes per run (a belt per tile) and its level. */
  work(m: { readonly kind: number; readonly level: number }): number {
    const t = this.cat.machines[m.kind]!.workTicks;
    return m.level === 0 ? t : Math.max(1, Math.round(t / LEVEL_SPEED ** speedSteps(m.level)));
  }

  /** The outline on a tile (see Outline), hidden or not, or null. */
  outlineAt(x: number, y: number): Outline | null {
    return this.outlines.find((o) => o.x === x && o.y === y) ?? null;
  }

  /** Puts an outline on its tile, in place of one there. */
  addOutline(o: Outline): void {
    this.removeOutline(o.x, o.y);
    this.outlines.push(o);
  }

  removeOutline(x: number, y: number): void {
    const i = this.outlines.findIndex((o) => o.x === x && o.y === y);
    if (i >= 0) this.outlines.splice(i, 1);
  }

  /**
   * A structure came to stand on (x, y): the outline of its kind there, if
   * any, is filled, and a machine not set yet takes over what that says.
   */
  private fill(type: StructureRef["type"], kind: number, x: number, y: number): void {
    if (this.outlines.length === 0) return;
    const o = this.outlineAt(x, y);
    if (!o || o.ref.type !== type || o.ref.kind !== kind) return;
    this.removeOutline(x, y);
    if (type !== "machine") return;
    const index = this.machineAt(x, y);
    const m = this.machines[index]!;
    if (o.a >= 0 && m.a < 0) {
      this.setMerge(index, o.a, o.b);
      m.lent = true;
    }
    if (o.pick >= 0 && m.pick < 0) {
      m.pick = o.pick;
      m.lent = true;
    }
    if (o.to && !m.to) m.to = { ...o.to };
  }

  /** Places an empty container. */
  addContainer(kind: number, x: number, y: number): number {
    const index = this.containers.length;
    this.containers.push({ kind, x, y, held: [], level: 0, locked: false });
    this.coverBox(index, -CONTAINER_BASE - index - 1);
    this.fill("container", kind, x, y);
    return index;
  }

  /** Takes a container off the map; the ones after it move down an index. */
  removeContainer(index: number): void {
    this.coverBox(index, 0);
    this.containers.splice(index, 1);
    for (let i = index; i < this.containers.length; i++) this.coverBox(i, -CONTAINER_BASE - i - 1);
  }

  moveContainer(index: number, x: number, y: number): void {
    const c = this.containers[index]!;
    this.coverBox(index, 0);
    c.x = x;
    c.y = y;
    this.coverBox(index, -CONTAINER_BASE - index - 1);
    this.fill("container", c.kind, x, y);
  }

  private coverBox(index: number, cell: Cell): void {
    const c = this.containers[index]!;
    this.cells[c.y * MAP + c.x] = cell;
  }

  /** Whether (x, y) is owned land and free, or taken by `ignore` (a structure being moved). */
  fits(x: number, y: number, ignore: Structure | null = null): boolean {
    if (this.free(x, y)) return true;
    return ignore !== null && this.owned(x, y) && this.structureAt(x, y) === ignore.thing;
  }

  /** Places a machine, empty and idle (one made for one item unset). */
  addMachine(kind: number, x: number, y: number): number {
    const k = this.cat.machines[kind]!;
    const index = this.machines.length;
    this.machines.push({
      kind,
      x,
      y,
      a: -1,
      b: -1,
      inputs: [...k.inputs],
      counts: [...k.counts],
      output: k.output,
      buffer: k.inputs.map(() => 0),
      progress: -1,
      extra: false,
      energy: 0,
      dir: 0,
      load: -1,
      cross: k.cross ? { dir: 0, load: -1, progress: -1 } : null,
      pick: -1,
      to: null,
      lent: false,
      last: -1,
      level: 0,
      locked: false,
    });
    this.cover(index, -MACHINE_BASE - index - 1);
    this.fill("machine", kind, x, y);
    return index;
  }

  /** Sets a machine made for one item to merge items a and b (or unsets it with -1), emptying it. The rules check what is allowed. */
  setMerge(index: number, a: number, b: number): void {
    const m = this.machines[index]!;
    const out = a >= 0 ? this.cat.merge(a, b) : null;
    // One climbing several levels a run (a Double forge) takes 2^steps of its item, as many merges as that.
    const steps = this.cat.machines[m.kind]!.steps;
    const climb = out && "item" in out && a === b && steps > 1 && this.cat.level[a]! + steps < LEVELS;
    m.a = out ? a : -1;
    m.b = out ? b : -1;
    m.inputs = !out ? [] : a === b ? [a] : [a, b];
    m.counts = !out ? [] : a === b ? [2 ** (climb ? steps : 1)] : [1, 1];
    m.output = out && "item" in out ? (climb ? a + steps : out.item) : -1;
    if (out && this.cat.machines[m.kind]!.basic) {
      // An Assembler takes the level 0 items those two are merged up from.
      const need = new Map<number, number>();
      for (const id of [a, b]) {
        const level = Math.max(0, this.cat.level[id]!);
        need.set(id - level, (need.get(id - level) ?? 0) + 2 ** level);
      }
      m.inputs = [...need.keys()];
      m.counts = [...need.values()];
    }
    m.buffer = m.inputs.map(() => 0);
    m.progress = -1;
    m.extra = false;
  }

  moveMachine(index: number, x: number, y: number): void {
    const m = this.machines[index]!;
    this.cover(index, 0);
    if (m.to && this.cat.machines[m.kind]!.far) {
      // It keeps the tile it puts things on, unless it now stands there.
      const to = { dx: m.x + m.to.dx - x, dy: m.y + m.to.dy - y };
      m.to = to.dx || to.dy ? to : null;
    }
    m.x = x;
    m.y = y;
    // Somewhere else, it starts afresh with the containers there.
    m.last = -1;
    this.cover(index, -MACHINE_BASE - index - 1);
    this.fill("machine", m.kind, x, y);
  }

  /** Takes a machine off the map; the ones after it move down an index. */
  removeMachine(index: number): void {
    this.cover(index, 0);
    this.machines.splice(index, 1);
    for (let i = index; i < this.machines.length; i++) this.cover(i, -MACHINE_BASE - i - 1);
  }

  private linked: Grid | null = null;

  /** The power grid as linked now, worked out anew after a machine came, went or moved. */
  get grid(): Grid {
    return (this.linked ??= this.linkGrid());
  }

  private linkGrid(): Grid {
    const kinds = this.cat.machines;
    const nodes = this.machines.flatMap((m, i) => (kinds[m.kind]!.link > 0 ? [i] : []));
    const root = this.machines.map((_, i) => i);
    const find = (i: number): number => (root[i] === i ? i : (root[i] = find(root[i]!)));
    const pairs: { a: number; b: number; far: number }[] = [];
    nodes.forEach((a, n) => {
      const p = this.machines[a]!;
      for (const b of nodes.slice(n + 1)) {
        const q = this.machines[b]!;
        const dx = Math.abs(p.x - q.x);
        const dy = Math.abs(p.y - q.y);
        if (Math.max(dx, dy) <= Math.min(kinds[p.kind]!.link, kinds[q.kind]!.link)) pairs.push({ a, b, far: dx * dx + dy * dy });
      }
    });
    // Shortest first, only where the two aren't linked yet.
    pairs.sort((p, q) => p.far - q.far);
    const wires: [number, number][] = [];
    for (const { a, b } of pairs) {
      if (find(a) === find(b)) continue;
      root[find(b)] = find(a);
      wires.push([a, b]);
    }
    const ids = new Map<number, number>();
    const group = this.machines.map(() => -1);
    const stores: number[][] = [];
    const at = new Map<number, number[]>();
    for (const i of nodes) {
      const r = find(i);
      if (!ids.has(r)) {
        ids.set(r, stores.length);
        stores.push([]);
      }
      const g = (group[i] = ids.get(r)!);
      const m = this.machines[i]!;
      const k = kinds[m.kind]!;
      if (k.store > 0) stores[g]!.push(i);
      if (!k.pole) continue;
      for (let dy = -k.reach; dy <= k.reach; dy++) {
        for (let dx = -k.reach; dx <= k.reach; dx++) {
          if (!this.inMap(m.x + dx, m.y + dy)) continue;
          const tile = (m.y + dy) * MAP + m.x + dx;
          const there = at.get(tile);
          if (!there) at.set(tile, [g]);
          else if (!there.includes(g)) there.push(g);
        }
      }
    }
    for (const s of stores) s.sort((a, b) => Number(kinds[this.machines[a]!.kind]!.battery) - Number(kinds[this.machines[b]!.kind]!.battery) || a - b);
    return { group, stores, at, wires };
  }

  private cover(index: number, cell: Cell): void {
    this.linked = null;
    const m = this.machines[index]!;
    this.cells[m.y * MAP + m.x] = cell;
  }

  /** Puts an item on a tile (or clears it with -1). Whatever is on the map counts as seen. */
  setItem(x: number, y: number, item: number): void {
    this.cells[y * MAP + x] = item < 0 ? 0 : item + 1;
    if (item >= 0) this.discovered[item] = 1;
  }

  addSpawner(kind: number, x: number, y: number, stock: number, timer: number): number {
    const index = this.spawners.length;
    this.spawners.push({ kind, x, y, stock, timer, level: 0, given: false, locked: false, untapped: false });
    this.cells[y * MAP + x] = -index - 1;
    this.fill("spawner", kind, x, y);
    return index;
  }

  /** Takes a spawner off the map; the ones after it move down an index. */
  removeSpawner(index: number): void {
    const s = this.spawners[index]!;
    this.cells[s.y * MAP + s.x] = 0;
    this.spawners.splice(index, 1);
    for (let i = index; i < this.spawners.length; i++) {
      const o = this.spawners[i]!;
      this.cells[o.y * MAP + o.x] = -i - 1;
    }
  }

  moveSpawner(index: number, x: number, y: number): void {
    const s = this.spawners[index]!;
    this.cells[s.y * MAP + s.x] = 0;
    s.x = x;
    s.y = y;
    this.cells[y * MAP + x] = -index - 1;
    this.fill("spawner", s.kind, x, y);
  }

  /** Marks an item seen; returns whether it is new. */
  discover(item: number): boolean {
    if (this.discovered[item]) return false;
    this.discovered[item] = 1;
    return true;
  }

  ownedPlots(): number {
    let n = 0;
    for (const v of this.plots) n += v;
    return n;
  }

  /** Plots owned in a ring (see plotRing). */
  ownedInRing(ring: number): number {
    let n = 0;
    for (let i = 0; i < this.plots.length; i++) if (this.plots[i] && plotRing(i % PLOTS, Math.floor(i / PLOTS)) === ring) n++;
    return n;
  }
}
