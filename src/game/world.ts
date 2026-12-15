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
import { LEVELS, type PerkKind } from "./content.ts";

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

/** A machine holds inputs for this many runs; a workbench for one. */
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

/** A perk's bonus after n top items researched: step × (1 + 1/2 + … + 1/n), growing ever more slowly. */
export function perkBonus(step: number, n: number): number {
  let h = 0;
  for (let k = 1; k <= n; k++) h += 1 / k;
  return step * h;
}

/** A chance from a bonus: approaches 1 but never reaches it. */
export function bonusChance(bonus: number): number {
  return bonus / (1 + bonus);
}

/** How saves name a structure kind: "type:key", e.g. "spawner:scree". */
export function structureKey(cat: Catalog, ref: StructureRef): string {
  return `${ref.type}:${cat.structure(ref).key}`;
}

/** The id a save uses for a chain: its item keys without the level. */
export function chainKey(cat: Catalog, chain: number): string {
  const k = cat.key[cat.chains[chain]!.first]!;
  return k.slice(0, k.lastIndexOf(":"));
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
   * Given when an era opened (or put back from the build menu), or made in
   * part from such a one: at level 0 it comes off for nothing instead of
   * being taken apart into the items it is made of, so given spawners
   * never turn into items.
   */
  given: boolean;
  /** Locked in place by the player: it can't be moved or sold. */
  locked: boolean;
}

export interface Machine {
  kind: number;
  /** Top-left tile of its footprint. */
  x: number;
  y: number;
  /** A workbench's merge, or what a machine made for one item makes from: its two items (the same one twice for same + same), or -1 while unset. */
  a: number;
  b: number;
  /** One run: item ids used and how many of each, what it makes (-1: nothing yet), and how many runs it holds inputs for. Follows from kind and merge; not saved. */
  inputs: number[];
  counts: number[];
  output: number;
  runs: number;
  /** Items held per input, in input order. */
  buffer: number[];
  /** Ticks into the current run; -1 while waiting for inputs. A run at workTicks is done and waits for a free tile. */
  progress: number;
  /** The done run makes a second item (the double perk), to put away after the first. Not saved. */
  extra: boolean;
  /** An energy store's stored energy, given to the machines touching it; 0 for other machines. */
  energy: number;
  /** A cart's or belt's heading: 0 down, 1 right, 2 left, 3 up (see CART_DX); 0 for other machines. */
  dir: number;
  /** The item a cart or belt carries, or -1. */
  load: number;
  /** How many tiles ahead a cart's trip ends (its progress counts ticks there and back); 0 while it is home. */
  dist: number;
  /** The edge tile (see edgeTile in rules) of the container it last put its output into, or -1. */
  last: number;
  /** A goal machine's runs in a row so far, and ticks it has waited since the last (see GoalDef); 0 for other machines. */
  streak: number;
  idle: number;
  /** Its level (see LEVEL_SPEED). */
  level: number;
  /** Locked in place by the player: it can't be moved or sold. */
  locked: boolean;
}

export interface Container {
  kind: number;
  x: number;
  y: number;
  /** The item id held, or -1 while empty. */
  item: number;
  count: number;
  /** Its level (see LEVEL_SPEED), raised by merging two equal ones or by an upgrade bought; each doubles what it holds. */
  level: number;
  /** Locked in place by the player: it can't be moved or sold. */
  locked: boolean;
}

/**
 * A spawner, machine or container on the map, seen as one kind of thing:
 * which array it is in and where, the object itself, its footprint (top-left
 * tile and size) and its catalog key.
 */
export type Structure = (
  | { readonly type: "spawner"; readonly thing: Spawner }
  | { readonly type: "machine"; readonly thing: Machine }
  | { readonly type: "container"; readonly thing: Container }
) & { readonly index: number; readonly x: number; readonly y: number; readonly size: number; readonly key: string };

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
  /** Per tile: the foundation laid there, as its era index + 1, or 0 for bare ground. */
  readonly ground: Uint8Array;
  readonly cells: Int32Array;
  readonly spawners: Spawner[];
  readonly machines: Machine[];
  readonly containers: Container[];
  /** Per item id: 1 once the player has seen it. */
  readonly discovered: Uint8Array;
  /** Recipe keys ("a+b") the player has made. */
  readonly recipes: Set<string>;
  /** Recipe keys the player bought a hint for. */
  readonly hints: Set<string>;
  /** Structures the player has made by merging, as "type:key" (see structureKey). */
  readonly built: Set<string>;
  /** Per start spawner kind taken off the map: its stock and refill timer, for when it is put back. */
  readonly parked: Map<number, { stock: number; timer: number }>;
  /** Per chain: top items researched. Change through research() so the effects below follow. */
  readonly research: number[];
  /** What research makes of the content's numbers (see applyResearch). Per spawner kind: */
  readonly refillTicks: number[];
  readonly maxStock: number[];
  /** Per machine kind: */
  readonly workTicks: number[];
  /** Summed bonus of every perk of a kind that applies everywhere (not refill or speed). */
  readonly bonus: Record<PerkKind, number>;
  /** Per era: bonus to what its items sell for. */
  readonly sellBonus: number[];

  private constructor(cat: Catalog, s: GameState) {
    this.cat = cat;
    this.random = { rng: s.rng };
    this.tick = s.tick;
    this.era = Math.min(s.era, cat.eras.length - 1);
    this.currencies = cat.eras.map((e) => s.currencies[e.id] ?? 0);
    this.plots = new Uint8Array(PLOTS * PLOTS);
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
    this.hints = new Set(s.hints.filter((r) => known.has(r)));
    const buildable = new Set(cat.builds.map((b) => structureKey(cat, b.out)));
    this.built = new Set(s.built.filter((k) => buildable.has(k)));
    this.parked = new Map();
    for (const [k, p] of Object.entries(s.parked)) {
      const kind = cat.spawnerId(k);
      if (kind !== undefined && cat.spawners[kind]!.start) this.parked.set(kind, { stock: p.stock, timer: p.timer });
    }
    this.research = cat.chains.map((_, i) => s.research[chainKey(cat, i)] ?? 0);
    this.refillTicks = cat.spawners.map((k) => k.refillTicks);
    this.maxStock = cat.spawners.map((k) => k.stock);
    this.workTicks = cat.machines.map((k) => k.workTicks);
    this.bonus = { refill: 0, speed: 0, stock: 0, upgrade: 0, free: 0, sell: 0, hints: 0, land: 0, buffer: 0, build: 0, capacity: 0, double: 0, fuel: 0, store: 0 };
    this.sellBonus = cat.eras.map(() => 0);
    this.applyResearch();
  }

  /** Researches with one top item of a chain: its perk grows a step. */
  researchChain(chain: number): void {
    this.research[chain]!++;
    this.applyResearch();
  }

  /**
   * Works out what the research done so far makes of the content's
   * numbers: refill and work times shrink with speed, stock and machine
   * buffers grow. Run when research changes; the rules read the results.
   */
  private applyResearch(): void {
    const cat = this.cat;
    const refill = cat.spawners.map(() => 0);
    const speed = cat.machines.map(() => 0);
    for (const k of Object.keys(this.bonus) as PerkKind[]) this.bonus[k] = 0;
    this.sellBonus.fill(0);
    cat.chains.forEach((c, i) => {
      const p = c.perk;
      const n = this.research[i]!;
      if (!p || n === 0) return;
      const b = perkBonus(p.step, n);
      for (const s of p.spawners) refill[s]! += b;
      for (const m of p.machines) speed[m]! += b;
      if (p.kind === "sell") this.sellBonus[c.era]! += b;
      else if (p.kind !== "refill" && p.kind !== "speed") this.bonus[p.kind] += b;
    });
    cat.spawners.forEach((k, i) => {
      this.refillTicks[i] = Math.max(1, Math.round(k.refillTicks / (1 + refill[i]!)));
      this.maxStock[i] = Math.round(k.stock * (1 + this.bonus.stock));
    });
    cat.machines.forEach((k, i) => {
      this.workTicks[i] = Math.max(1, Math.round(k.workTicks / (1 + speed[i]!)));
    });
    for (const m of this.machines) m.runs = this.runsFor(m.kind);
  }

  /** How many runs of inputs a machine of a kind holds: one for a workbench. */
  private runsFor(kind: number): number {
    return this.cat.machines[kind]!.workbench ? 1 : Math.floor(BUFFER_RUNS * (1 + this.bonus.buffer));
  }

  static fromSave(cat: Catalog, s: GameState): World {
    const w = new World(cat, s);
    for (const p of s.land) if (p < w.plots.length) w.plots[p] = 1;
    if (s.land.length === 0) {
      w.startGame();
      return w;
    }
    for (const [id, tiles] of Object.entries(s.ground)) {
      const era = cat.eras.findIndex((e) => e.id === id);
      if (era < 0 || cat.foundation[era]! < 0) continue;
      for (const i of tiles) if (i < w.ground.length && w.owned(i % MAP, Math.floor(i / MAP))) w.ground[i] = era + 1;
    }
    for (const sp of s.spawners) {
      const kind = cat.spawnerId(sp.kind);
      if (kind === undefined || !w.free(sp.x, sp.y)) continue;
      const index = w.addSpawner(kind, sp.x, sp.y, Math.min(sp.stock, w.maxStock[kind]!), 0);
      const spawner = w.spawners[index]!;
      spawner.level = Math.min(sp.level ?? 0, LEVELS - 1);
      spawner.given = sp.given === true;
      spawner.timer = Math.min(sp.timer, w.refill(spawner) - 1);
      spawner.locked = sp.locked === true;
    }
    for (const m of s.machines) {
      const kind = cat.machineId(m.kind);
      if (kind === undefined) continue;
      const k = cat.machines[kind]!;
      if (!w.fits(m.x, m.y, k.size)) continue;
      const machine = w.machines[w.addMachine(kind, m.x, m.y)]!;
      machine.level = Math.min(m.level ?? 0, LEVELS - 1);
      if ((k.workbench || k.makes) && m.merge) {
        const [a, b] = m.merge.split("+").map((key) => cat.itemId(key) ?? -1) as [number, number];
        const out = a >= 0 && b >= 0 ? cat.merge(a, b) : null;
        if (out && "item" in out) w.setMerge(w.machines.length - 1, a, b);
      }
      machine.buffer = machine.inputs.map((_, i) => Math.min(m.buffer[i] ?? 0, machine.counts[i]! * machine.runs));
      machine.progress = machine.output < 0 ? -1 : Math.min(m.progress, w.work(machine));
      // An energy store may hold more than it fills up to: the last fuel taken in may overshoot.
      machine.energy = k.store > 0 ? m.energy : 0;
      if (k.cart > 0) {
        machine.dir = m.dir ?? 0;
        const load = m.load ? cat.itemId(m.load) : undefined;
        machine.load = load ?? -1;
        machine.dist = Math.min(m.dist ?? 0, k.cart);
        // A trip needs where it ends; without, the cart is home (what it carried stays loaded).
        machine.progress = machine.dist > 0 ? Math.min(m.progress, 2 * machine.dist * w.work(machine)) : -1;
        if (machine.progress < 0) machine.dist = 0;
      }
      if (k.belt) {
        machine.dir = m.dir ?? 0;
        const load = m.load ? cat.itemId(m.load) : undefined;
        machine.load = load ?? -1;
        machine.progress = machine.load >= 0 ? Math.max(0, Math.min(m.progress, w.work(machine))) : -1;
      }
      machine.last = m.last !== undefined && m.last < 4 * k.size ? m.last : -1;
      if (k.goalRuns > 0) {
        machine.streak = Math.min(m.streak ?? 0, k.goalRuns);
        machine.idle = machine.streak > 0 ? Math.min(m.idle ?? 0, k.goalWait) : 0;
      }
      machine.locked = m.locked === true;
    }
    for (const c of s.containers) {
      const kind = cat.containerId(c.kind);
      if (kind === undefined) continue;
      const k = cat.containers[kind]!;
      if (!w.fits(c.x, c.y, k.size)) continue;
      const index = w.addContainer(kind, c.x, c.y);
      const box = w.containers[index]!;
      box.level = Math.min(c.level, k.upgrades);
      box.locked = c.locked === true;
      const item = c.item ? cat.itemId(c.item) : undefined;
      if (item !== undefined && c.count > 0) {
        box.item = item;
        box.count = Math.min(c.count, w.capacity(index));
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
      ground,
      items,
      spawners: this.spawners.map((s) => ({ kind: this.cat.spawners[s.kind]!.key, x: s.x, y: s.y, stock: s.stock, timer: s.timer, ...savedLevel(s), ...(s.given ? { given: true } : {}), ...locked(s) })),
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
        ...(m.dist > 0 ? { dist: m.dist } : {}),
        ...(m.last >= 0 ? { last: m.last } : {}),
        ...(m.streak > 0 ? { streak: m.streak, idle: m.idle } : {}),
        ...locked(m),
      })),
      containers: this.containers.map((c) => ({
        kind: this.cat.containers[c.kind]!.key,
        x: c.x,
        y: c.y,
        item: c.item < 0 ? "" : this.cat.key[c.item]!,
        count: c.count,
        level: c.level,
        ...locked(c),
      })),
      discovered: this.cat.key.filter((_, i) => this.discovered[i] === 1),
      recipes: [...this.recipes].sort(),
      hints: [...this.hints].sort(),
      built: [...this.built].sort(),
      parked: Object.fromEntries([...this.parked].sort((a, b) => a[0] - b[0]).map(([k, p]) => [this.cat.spawners[k]!.key, { ...p }])),
      research: Object.fromEntries(this.research.flatMap((n, i) => (n > 0 ? [[chainKey(this.cat, i), n]] : []))),
    };
  }

  /** A new game: the START × START plots in the middle, the start spawners in a row near the centre. */
  private startGame(): void {
    for (let py = 0; py < PLOTS; py++) for (let px = 0; px < PLOTS; px++) if (plotRing(px, py) === 0) this.plots[py * PLOTS + px] = 1;
    const mid = MAP / 2;
    this.cat.start.forEach((kind, i) => {
      const x = mid - 1 + i - Math.floor((this.cat.start.length - 1) / 2);
      this.spawners[this.addSpawner(kind, x, mid - 1, this.maxStock[kind]!, 0)]!.given = true;
    });
  }

  inMap(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < MAP && y < MAP;
  }

  owned(x: number, y: number): boolean {
    return this.inMap(x, y) && this.plots[Math.floor(y / PLOT) * PLOTS + Math.floor(x / PLOT)] === 1;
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
      return { type: "spawner", thing, index: s, x: thing.x, y: thing.y, size: 1, key: cat.spawners[thing.kind]!.key };
    }
    const m = this.machineAt(x, y);
    if (m >= 0) {
      const thing = this.machines[m]!;
      const k = cat.machines[thing.kind]!;
      return { type: "machine", thing, index: m, x: thing.x, y: thing.y, size: k.size, key: k.key };
    }
    const b = this.containerAt(x, y);
    const thing = this.containers[b]!;
    const k = cat.containers[thing.kind]!;
    return { type: "container", thing, index: b, x: thing.x, y: thing.y, size: k.size, key: k.key };
  }

  /** The spawner, machine or container object covering a tile, or null for an item or empty ground. */
  structureAt(x: number, y: number): Spawner | Machine | Container | null {
    return this.structure(x, y)?.thing ?? null;
  }

  /** Moves a structure so its top-left tile is (x, y); the footprint there must fit (see fits). */
  moveStructure(s: Structure, x: number, y: number): void {
    if (s.type === "spawner") this.moveSpawner(s.index, x, y);
    else if (s.type === "machine") this.moveMachine(s.index, x, y);
    else this.moveContainer(s.index, x, y);
  }

  /** Two structures of the same size trade places. */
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

  /** How many items a container holds when full, with its upgrades and research. */
  capacity(index: number): number {
    const c = this.containers[index]!;
    return Math.round(this.cat.containers[c.kind]!.capacity * 2 ** c.level * (1 + this.bonus.capacity));
  }

  /** How much energy an energy store fills up to, with research and its level. */
  storeCap(m: { readonly kind: number; readonly level: number }): number {
    return Math.round(this.cat.machines[m.kind]!.store * (1 + this.bonus.store) * 2 ** betterSteps(m.level));
  }

  /** Energy an item gives an energy store, with research and the store's level (none: a level 0 one); 0 if it isn't fuel. */
  fuelEnergy(item: number, store: { readonly level: number } | null = null): number {
    return Math.round(this.cat.fuel[item]! * (1 + this.bonus.fuel) * LEVEL_SPEED ** speedSteps(store?.level ?? 0));
  }

  /** Ticks a spawner takes to refill one item, with research and its level. */
  refill(s: { readonly kind: number; readonly level: number }): number {
    const t = this.refillTicks[s.kind]!;
    return s.level === 0 ? t : Math.max(1, Math.round(t / LEVEL_SPEED ** speedSteps(s.level)));
  }

  /** Ticks a machine takes per run (a cart or belt per tile), with research and its level. */
  work(m: { readonly kind: number; readonly level: number }): number {
    const t = this.workTicks[m.kind]!;
    return m.level === 0 ? t : Math.max(1, Math.round(t / LEVEL_SPEED ** speedSteps(m.level)));
  }

  /** Places an empty container. */
  addContainer(kind: number, x: number, y: number): number {
    const index = this.containers.length;
    this.containers.push({ kind, x, y, item: -1, count: 0, level: 0, locked: false });
    this.coverBox(index, -CONTAINER_BASE - index - 1);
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
  }

  private coverBox(index: number, cell: Cell): void {
    const c = this.containers[index]!;
    const size = this.cat.containers[c.kind]!.size;
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) this.cells[(c.y + dy) * MAP + c.x + dx] = cell;
  }

  /**
   * Whether a size × size footprint at (x, y) lies on owned land and is
   * free, apart from tiles taken by `ignore` (a structure being moved).
   */
  fits(x: number, y: number, size: number, ignore: Structure | null = null): boolean {
    for (let dy = 0; dy < size; dy++) {
      for (let dx = 0; dx < size; dx++) {
        if (this.free(x + dx, y + dy)) continue;
        if (!ignore || !this.owned(x + dx, y + dy) || this.structureAt(x + dx, y + dy) !== ignore.thing) return false;
      }
    }
    return true;
  }

  /** Places a machine, empty and idle (a workbench unset). */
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
      runs: this.runsFor(kind),
      buffer: k.inputs.map(() => 0),
      progress: -1,
      extra: false,
      energy: 0,
      dir: 0,
      load: -1,
      dist: 0,
      last: -1,
      streak: 0,
      idle: 0,
      level: 0,
      locked: false,
    });
    this.cover(index, -MACHINE_BASE - index - 1);
    return index;
  }

  /** Sets a workbench, or a machine made for one item, to merge items a and b (or unsets it with -1), emptying it. The rules check what is allowed. */
  setMerge(index: number, a: number, b: number): void {
    const m = this.machines[index]!;
    const out = a >= 0 ? this.cat.merge(a, b) : null;
    m.a = out ? a : -1;
    m.b = out ? b : -1;
    m.inputs = !out ? [] : a === b ? [a] : [a, b];
    m.counts = !out ? [] : a === b ? [2] : [1, 1];
    m.output = out && "item" in out ? out.item : -1;
    m.buffer = m.inputs.map(() => 0);
    m.progress = -1;
    m.extra = false;
  }

  moveMachine(index: number, x: number, y: number): void {
    const m = this.machines[index]!;
    this.cover(index, 0);
    m.x = x;
    m.y = y;
    // Somewhere else, it starts afresh with the containers there.
    m.last = -1;
    this.cover(index, -MACHINE_BASE - index - 1);
  }

  /** Takes a machine off the map; the ones after it move down an index. */
  removeMachine(index: number): void {
    this.cover(index, 0);
    this.machines.splice(index, 1);
    for (let i = index; i < this.machines.length; i++) this.cover(i, -MACHINE_BASE - i - 1);
  }

  private cover(index: number, cell: Cell): void {
    const m = this.machines[index]!;
    const size = this.cat.machines[m.kind]!.size;
    for (let dy = 0; dy < size; dy++) for (let dx = 0; dx < size; dx++) this.cells[(m.y + dy) * MAP + m.x + dx] = cell;
  }

  /** Puts an item on a tile (or clears it with -1). Whatever is on the map counts as seen. */
  setItem(x: number, y: number, item: number): void {
    this.cells[y * MAP + x] = item < 0 ? 0 : item + 1;
    if (item >= 0) this.discovered[item] = 1;
  }

  addSpawner(kind: number, x: number, y: number, stock: number, timer: number): number {
    const index = this.spawners.length;
    this.spawners.push({ kind, x, y, stock, timer, level: 0, given: false, locked: false });
    this.cells[y * MAP + x] = -index - 1;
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
