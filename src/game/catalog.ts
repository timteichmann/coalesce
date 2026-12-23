// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Compiles content into a Catalog: every item gets a number, and lookups
// the rules need often (next level, recipe results, prices) become arrays
// and maps. Compiling also checks the content, so a typo in a recipe or a
// spawner fails at once with a clear message instead of in play.

import type { Msg } from "../engine/i18n.ts";
import { LEVELS, type EraDef, type Line, type MachineDef } from "./content.ts";

/** Items something costs: how many of which item. */
export interface ItemCost {
  readonly item: number;
  readonly count: number;
}

/** The three types of structure on the map. */
export type StructureType = "spawner" | "machine" | "container";

/** A structure kind: its type and its index in that type's list. */
export interface StructureRef {
  readonly type: StructureType;
  readonly kind: number;
}

/** A merge of two items that makes a structure (see MadeDef). */
export interface BuildInfo {
  /** How saves name it, as a recipe (see recipeKey): hints keep it. */
  readonly key: string;
  readonly a: number;
  readonly b: number;
  readonly out: StructureRef;
  /** The structure's era: it can't be made before that era opens. */
  readonly era: number;
  /** The era whose recipes it is among (the journal lists it there, its hints reveal it): the structure's own, or for an era's goal that era. */
  readonly recipeEra: number;
}

/** An item dropped onto a structure that makes another in its place (see MadeDef). */
export interface UpgradeInfo {
  /** How saves name it, as a recipe (see recipeKey): hints keep it. */
  readonly key: string;
  readonly on: StructureRef;
  readonly item: number;
  readonly out: StructureRef;
  /** The new structure's era: it can't be made before that era opens. */
  readonly era: number;
  /** The era whose recipes it is among (see BuildInfo.recipeEra): the structure's own, or for an era's goal that era. */
  readonly recipeEra: number;
}

/** What a merge of two items gives: an item. */
export interface MergeResult {
  readonly item: number;
}

export interface SpawnerKind {
  readonly key: string;
  readonly name: Msg;
  readonly era: number;
  readonly items: readonly number[];
  /** Cumulative weights, for a weighted pick. */
  readonly cumulative: readonly number[];
  readonly stock: number;
  /** Ticks to refill one item. */
  readonly refillTicks: number;
  /** Also given: an era's start spawner, or the one its goal turns into. */
  readonly start: boolean;
}

export interface MachineKind {
  readonly key: string;
  readonly name: Msg;
  readonly era: number;
  /** Item ids used per run, with counts; empty for a producer. */
  readonly inputs: readonly number[];
  readonly counts: readonly number[];
  /** Item id made per run; -1 for a machine made for one item until set (see makes). */
  readonly output: number;
  /** A machine made for one item (see MachineDef.makes), or null. */
  readonly makes: "level" | "recipe" | null;
  /** For a "level" machine: levels climbed in one run (see MachineDef.steps); 1 otherwise. */
  readonly steps: number;
  readonly workTicks: number;
  /** For one bought: its price, the same for every one; 0 for one made by merging. */
  readonly price: number;
  /** Item id that must be discovered before it can be bought, or -1 (always for one made by merging). */
  readonly unlock: number;
  /** Energy used per run, from an energy store touching it; 0 if it needs none. */
  readonly energy: number;
  /** For an energy store: the energy it fills up to; 0 for any other machine. */
  readonly store: number;
  /** A belt (see MachineDef.belt); its workTicks are per tile. */
  readonly belt: boolean;
  /** A divider, a belt that hands its items to three sides in turn (see MachineDef.split). */
  readonly split: boolean;
  /** A bridge, a belt two others cross on (see MachineDef.cross). */
  readonly cross: boolean;
  /** A sorter, a divider that hands one item ahead and the rest to its sides (see MachineDef.sort). */
  readonly sort: boolean;
  /** Tiles it links to others of the power grid over (see StoreDef.grid, MachineDef.pole); 0 for what isn't on it. */
  readonly link: number;
  /** A pole of the power grid; `reach` then is how far it gives the grid's energy. */
  readonly pole: boolean;
  /** An energy store that fills from the grid (see StoreDef.grid). */
  readonly battery: boolean;
  /** An air tube: the most tiles to its other end (see MachineDef.tube); 0 for what isn't one. */
  readonly tube: number;
  /** An arm: how many tiles it reaches (see MachineDef.arm); 0 for what isn't one. */
  readonly arm: number;
  /** An arm that puts its item on any owned tile (see MachineDef.far). */
  readonly far: boolean;
  /** A recipe machine taking level 0 items (see MachineDef.basic). */
  readonly basic: boolean;
  /** Items it costs besides its price, from the second one of its kind on. */
  readonly items: readonly ItemCost[];
  /** For an energy store: energy a spawner touching it uses per item it refills, refilling BOOST times as fast; 0 for none. */
  readonly boost: number;
  /** For an energy store: tiles its energy reaches, diagonals included (see StoreDef.reach); 0: only the four straight neighbours. */
  readonly reach: number;
  /** For an energy store: the chains whose items it burns, or null for every fuel (see StoreDef.burns). */
  readonly burns: readonly number[] | null;
  /** Era index of the foundation it must stand on (that one or a later one), or -1 if it may stand anywhere. */
  readonly ground: number;
  /** Made by merging two items (see MadeDef), not bought. */
  readonly made: boolean;
}

export interface ContainerKind {
  readonly key: string;
  readonly name: Msg;
  readonly era: number;
  /** Items of a kind held at level 0. */
  readonly capacity: number;
  /** Kinds it holds at once (see ContainerDef.kinds). */
  readonly kinds: number;
}

export interface RecipeInfo {
  /** "a+b" with the item keys sorted: how saves name it. */
  readonly key: string;
  readonly a: number;
  readonly b: number;
  readonly out: MergeResult;
  readonly era: number;
}

export interface ChainInfo {
  readonly era: number;
  /** Its line, or null for an era-only chain. */
  readonly line: Line | null;
  /** Item id of level 0; the chain's levels follow in order. */
  readonly first: number;
}

/** How saves name the recipe of two items. */
export function recipeKey(a: string, b: string): string {
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

export interface Catalog {
  readonly eras: readonly EraDef[];
  /** Per item id: */
  readonly key: readonly string[];
  readonly name: readonly Msg[];
  readonly era: readonly number[];
  /** Level in its chain; -1 for a blueprint or a goal machine's item, which belong to no chain. */
  readonly level: readonly number[];
  readonly price: readonly number[];
  readonly spawners: readonly SpawnerKind[];
  readonly machines: readonly MachineKind[];
  readonly containers: readonly ContainerKind[];
  readonly recipes: readonly RecipeInfo[];
  readonly chains: readonly ChainInfo[];
  /** Per item id: its chain's index in `chains`, or -1 for a blueprint or a goal machine's item. */
  readonly chain: readonly number[];
  /** Per item id: energy it gives an energy store, or 0 if it isn't fuel. */
  readonly fuel: readonly number[];
  /** The farthest reach of any energy store (see MachineKind.reach); 0 when all power only their four sides. */
  readonly maxReach: number;
  /** Per item id: whether something needs it besides merging: making a structure, a machine's cost, energy, or an era goal. */
  readonly material: readonly boolean[];
  itemId(key: string): number | undefined;
  spawnerId(key: string): number | undefined;
  machineId(key: string): number | undefined;
  containerId(key: string): number | undefined;
  /** The result of merging two items, or null when they don't merge. */
  merge(a: number, b: number): MergeResult | null;
  /** Every merge of two items that makes a structure. */
  readonly builds: readonly BuildInfo[];
  /** The structure merging two items makes (whether its era is open or not), or null. */
  build(a: number, b: number): BuildInfo | null;
  /** Every item dropped onto a structure that makes another (see MadeDef). */
  readonly upgrades: readonly UpgradeInfo[];
  /** The structure dropping an item onto one of kind `on` makes (whether its era is open or not), or null. */
  upgrade(on: StructureRef, item: number): UpgradeInfo | null;
  /** Per item id: whether it is a blueprint (see BlueprintDef). */
  readonly blueprint: readonly boolean[];
  /** A structure kind's catalog entry: its key, name and era. */
  structure(ref: StructureRef): { readonly key: string; readonly name: Msg; readonly era: number };
  /** Spawner ids the game starts with. */
  readonly start: readonly number[];
  /** Per era: spawner ids placed when it opens. */
  readonly starts: readonly (readonly number[])[];
  /** Per era: the spawner the previous goal turns into when it opens, or -1. */
  readonly fromGoal: readonly number[];
  /** Per era: the item id that opens the next era, or -1 (none, or a structure: see goalBuild). */
  readonly goal: readonly number[];
  /** Per era: the structure whose making opens the next era, or null. */
  readonly goalBuild: readonly (StructureRef | null)[];
  /** Per era: its foundation's price per tile and the item that unlocks it, or null when it brings none (see EraDef.foundation). */
  readonly foundation: readonly ({ readonly price: number; readonly unlock: number } | null)[];
}

/** Simulation ticks per second (see rules.ts). */
export const TICKS_PER_SECOND = 20;

/**
 * Growth of an item's sale price per level. Above 2, so a merge is worth more
 * than the two items that went into it.
 */
export const PRICE_GROWTH = 3;

/** Sale price of a chain's item at a level: nothing at level 0, then the base value growing by PRICE_GROWTH. */
export function itemPrice(baseValue: number, value: number, level: number): number {
  return level === 0 ? 0 : Math.round(baseValue * value * PRICE_GROWTH ** (level - 1));
}

export function compile(eras: readonly EraDef[]): Catalog {
  const key: string[] = [];
  const name: Msg[] = [];
  const era: number[] = [];
  const level: number[] = [];
  const price: number[] = [];
  const ids = new Map<string, number>();
  const chainIds = new Set<string>();
  const chains: { era: number; line: Line | null; first: number }[] = [];
  const chain: number[] = [];

  eras.forEach((e, ei) => {
    for (const c of e.chains) {
      if (chainIds.has(c.id)) throw new Error(`chain "${c.id}" defined twice`);
      chainIds.add(c.id);
      chains.push({ era: ei, line: c.line ?? null, first: key.length });
      if (c.names.length !== LEVELS) throw new Error(`chain "${c.id}" has ${c.names.length} levels, expected ${LEVELS}`);
      for (let l = 0; l < LEVELS; l++) {
        const k = `${c.id}:${l}`;
        ids.set(k, key.length);
        key.push(k);
        name.push(c.names[l]!);
        era.push(ei);
        level.push(l);
        chain.push(chains.length - 1);
        price.push(itemPrice(e.baseValue, c.value ?? 1, l));
      }
    }
  });

  const item = (k: string, where: string): number => {
    const id = ids.get(k);
    if (id === undefined) throw new Error(`${where}: unknown item "${k}"`);
    return id;
  };

  const costs = (list: readonly { item: string; count: number }[] | undefined, where: string): ItemCost[] =>
    (list ?? []).map((c) => {
      if (!Number.isInteger(c.count) || c.count < 1) throw new Error(`${where}: count of "${c.item}" must be ≥ 1`);
      return { item: item(c.item, where), count: c.count };
    });

  const spawners: SpawnerKind[] = [];
  const spawnerIds = new Map<string, number>();
  eras.forEach((e, ei) => {
    for (const s of e.spawners) {
      if (spawnerIds.has(s.id)) throw new Error(`spawner "${s.id}" defined twice`);
      if (s.spawns.length === 0) throw new Error(`spawner "${s.id}" spawns nothing`);
      if (s.stock < 1 || s.refill <= 0) throw new Error(`spawner "${s.id}" needs stock ≥ 1 and refill > 0`);
      let total = 0;
      const cumulative: number[] = [];
      const items = s.spawns.map((sp) => {
        if (!(sp.weight > 0)) throw new Error(`spawner "${s.id}": weight of "${sp.item}" must be > 0`);
        total += sp.weight;
        cumulative.push(total);
        return item(sp.item, `spawner "${s.id}"`);
      });
      spawnerIds.set(s.id, spawners.length);
      spawners.push({
        key: s.id,
        name: s.name,
        era: ei,
        items,
        cumulative: cumulative.map((c) => c / total),
        stock: s.stock,
        refillTicks: Math.max(1, Math.round(s.refill * TICKS_PER_SECOND)),
        start: false,
      });
    }
  });

  // Goal machines' items, after every chain's items.
  const machineDefs = new Map<string, { def: MachineDef; era: number }>();
  eras.forEach((e, ei) => (e.machines ?? []).forEach((def) => machineDefs.set(def.id, { def, era: ei })));
  const synthetic = (k: string, n: Msg, ei: number, value: number) => {
    if (ids.has(k)) throw new Error(`item "${k}" defined twice`);
    const id = key.length;
    ids.set(k, id);
    key.push(k);
    name.push(n);
    era.push(ei);
    level.push(-1);
    chain.push(-1);
    price.push(value);
    return id;
  };
  // Blueprints, after them: each sells for what the ingredients of its first recipe sell for.
  const blueprintIds: number[] = [];
  eras.forEach((e, ei) => {
    for (const bp of e.blueprints ?? []) {
      const k = `plan:${bp.id}`;
      const r = eras.flatMap((x) => x.recipes).find((x) => x.out === k);
      if (!r) throw new Error(`blueprint "${bp.id}": no recipe makes it`);
      blueprintIds.push(synthetic(k, bp.name, ei, price[item(r.a, `recipe ${r.a} + ${r.b}`)]! + price[item(r.b, `recipe ${r.a} + ${r.b}`)]!));
    }
  });


  const fuel = key.map(() => 0);
  for (const e of eras) {
    for (const f of e.fuel ?? []) {
      const first = ids.get(`${f.chain}:0`);
      if (first === undefined) throw new Error(`era "${e.id}" fuel: unknown chain "${f.chain}"`);
      if (!(f.energy > 0)) throw new Error(`era "${e.id}" fuel "${f.chain}": energy must be > 0`);
      for (let l = 0; l < LEVELS; l++) fuel[first + l] = f.energy * 2 ** l;
    }
  }

  const material = fuel.map((f) => f > 0);
  const recipes = new Map<number, MergeResult>();
  const recipeList: RecipeInfo[] = [];
  const pair = (a: number, b: number) => (a < b ? a * 65536 + b : b * 65536 + a);
  eras.forEach((e, ei) => {
    for (const r of e.recipes) {
      const where = `recipe ${r.a} + ${r.b}`;
      const a = item(r.a, where);
      const b = item(r.b, where);
      if (a === b && level[a] !== LEVELS - 1) throw new Error(`${where}: same items merge into the next level by rule`);
      if (recipes.has(pair(a, b))) throw new Error(`${where}: defined twice`);
      const out: MergeResult = { item: item(r.out, where) };
      // Merges are held back until the era of what they make opens, so that has to be the recipe's era.
      if (era[out.item] !== ei) throw new Error(`${where}: makes something of another era`);
      recipes.set(pair(a, b), out);
      recipeList.push({ key: recipeKey(r.a, r.b), a, b, out, era: ei });
    }
  });

  const foundation = eras.map((e) => {
    if (!e.foundation) return null;
    const where = `era "${e.id}" foundation`;
    if (!Number.isInteger(e.foundation.price) || e.foundation.price < 1) throw new Error(`${where}: price must be a whole number ≥ 1`);
    return { price: e.foundation.price, unlock: item(e.foundation.unlock, where) };
  });
  // Per era: the foundation its machines stand on, the newest up to it.
  const groundOf: number[] = [];
  foundation.forEach((f, ei) => groundOf.push(f ? ei : ei > 0 ? groundOf[ei - 1]! : -1));
  const machines: MachineKind[] = [];
  const machineIds = new Map<string, number>();
  eras.forEach((e, ei) => {
    for (const m of e.machines ?? []) {
      const where = `machine "${m.id}"`;
      if (machineIds.has(m.id)) throw new Error(`${where} defined twice`);
      const store = m.store?.capacity ?? 0;
      if (m.store) {
        if (!(store > 0)) throw new Error(`${where}: an energy store needs capacity > 0`);
        if (m.output !== undefined || m.inputs.length > 0 || m.energy) throw new Error(`${where}: an energy store has no inputs, output or energy use`);
      } else if (!m.pole && !(m.time !== undefined && m.time > 0)) throw new Error(`${where} needs time > 0`);
      const belt = m.belt === true;
      if (belt && (m.store || m.output !== undefined || m.inputs.length > 0 || m.energy))
        throw new Error(`${where}: a belt has no inputs, output or energy use`);
      if (m.split && !belt) throw new Error(`${where}: only a belt can be a divider`);
      if (m.cross && (!belt || m.split)) throw new Error(`${where}: only a plain belt can be a bridge`);
      if (m.sort && (!belt || m.split || m.cross)) throw new Error(`${where}: only a plain belt can be a sorter`);
      if (m.pole && (belt || m.store || m.makes || m.output !== undefined || m.inputs.length > 0 || m.energy)) throw new Error(`${where}: a pole does nothing else`);
      if (m.basic && m.makes !== "recipe") throw new Error(`${where}: only a recipe machine takes level 0 items`);
      const tube = m.tube ?? 0;
      if (!Number.isInteger(tube) || tube < 0 || (m.tube !== undefined && (tube < 2 || !belt || m.split || m.cross || m.sort))) throw new Error(`${where}: only a plain belt can be a tube, 2 or more tiles long`);
      const arm = m.arm ?? 0;
      if (!Number.isInteger(arm) || arm < 0 || (m.arm !== undefined && (arm < 1 || belt || m.pole || m.store || m.makes || m.output !== undefined || m.inputs.length > 0))) throw new Error(`${where}: an arm reaches 1 or more tiles and makes nothing`);
      if (m.far && !arm) throw new Error(`${where}: only an arm puts things far off`);
      const link = m.pole?.link ?? m.store?.grid ?? 0;
      if (!Number.isInteger(link) || link < 0 || (m.pole && link < 1)) throw new Error(`${where}: a grid link must be a whole number ≥ 1`);
      const steps = m.steps ?? 1;
      if (!Number.isInteger(steps) || steps < 1 || steps >= LEVELS || (steps > 1 && m.makes !== "level")) throw new Error(`${where}: steps must be 1 to ${LEVELS - 1}, above 1 only for a level machine`);
      if (m.made ? m.price !== undefined || m.unlock !== undefined || m.items !== undefined : !(m.price !== undefined && m.price >= 0))
        throw new Error(m.made ? `${where}: one made by merging has no price, unlock or items` : `${where} needs price ≥ 0`);
      const energy = m.energy ?? 0;
      if (!Number.isInteger(energy) || energy < 0) throw new Error(`${where}: energy must be a whole number ≥ 0`);
      const inputs = m.inputs.map((i) => item(i.item, where));
      if (new Set(inputs).size !== inputs.length) throw new Error(`${where}: an input is listed twice`);
      const counts = m.inputs.map((i) => {
        if (!Number.isInteger(i.count) || i.count < 1) throw new Error(`${where}: count of "${i.item}" must be ≥ 1`);
        return i.count;
      });
      if (m.makes && (m.output !== undefined || m.inputs.length > 0 || m.store || belt)) throw new Error(`${where}: a machine made for one item has no inputs or output of its own`);
      if (!m.makes && !m.store && !belt && !m.pole && !arm && m.output === undefined) throw new Error(`${where} needs an output`);
      const output = m.output === undefined ? -1 : item(m.output, where);
      const boost = m.store?.boost ?? 0;
      if (!Number.isInteger(boost) || boost < 0) throw new Error(`${where}: boost must be a whole number ≥ 0`);
      const reach = m.pole?.reach ?? m.store?.reach ?? 0;
      if (!Number.isInteger(reach) || reach < 0 || reach === 1) throw new Error(`${where}: reach must be a whole number ≥ 2, or none`);
      const burns =
        m.store?.burns?.map((c) => {
          const first = ids.get(`${c}:0`);
          const at = first === undefined ? -1 : chain[first]!;
          if (at < 0) throw new Error(`${where} burns unknown chain "${c}"`);
          return at;
        }) ?? null;
      // The frontier rule: by default a machine opens once the level above its output has been made.
      // One made by merging is there whenever its items are.
      let unlock = -1;
      if (m.unlock !== undefined) unlock = item(m.unlock, where);
      else if (!m.made && output >= 0 && level[output]! >= 0 && level[output]! < LEVELS - 1) unlock = output + 1;
      machineIds.set(m.id, machines.length);
      machines.push({
        key: m.id,
        name: m.name,
        era: ei,
        inputs,
        counts,
        output,
        makes: m.makes ?? null,
        steps,
        workTicks: Math.max(1, Math.round((m.time ?? 1) * TICKS_PER_SECOND)),
        price: m.price ?? 0,
        unlock,
        energy,
        store,
        belt,
        split: m.split === true || m.sort === true,
        cross: m.cross === true,
        sort: m.sort === true,
        link,
        pole: m.pole !== undefined,
        battery: link > 0 && burns !== null && burns.length === 0,
        tube,
        arm,
        far: m.far === true,
        basic: m.basic === true,
        items: costs(m.items, where),
        boost,
        reach,
        burns,
        // Belts lie and poles stand on any of the player's land.
        ground: belt || m.pole ? -1 : groundOf[ei]!,
        made: m.made !== undefined,
      });
    }
  });

  const containers: ContainerKind[] = [];
  const containerIds = new Map<string, number>();
  eras.forEach((e, ei) => {
    for (const c of e.containers ?? []) {
      const where = `container "${c.id}"`;
      if (containerIds.has(c.id) || machineIds.has(c.id)) throw new Error(`${where} defined twice`);
      if (!Number.isInteger(c.capacity) || c.capacity < 1) throw new Error(`${where}: capacity must be ≥ 1`);
      const kinds = c.kinds ?? 1;
      if (!Number.isInteger(kinds) || kinds < 1) throw new Error(`${where}: kinds must be ≥ 1`);
      containerIds.set(c.id, containers.length);
      containers.push({
        key: c.id,
        name: c.name,
        era: ei,
        capacity: c.capacity,
        kinds,
      });
    }
  });

  const spawnerRef = (s: string, where: string) => {
    const id = spawnerIds.get(s);
    if (id === undefined) throw new Error(`${where}: unknown spawner "${s}"`);
    return id;
  };
  const starts = eras.map((e) => (e.start ?? []).map((s) => spawnerRef(s, `era "${e.id}" start`)));
  const start = starts[0] ?? [];
  const fromGoal = eras.map((e, i) => {
    if (e.fromGoal === undefined) return -1;
    if (i === 0) throw new Error(`era "${e.id}": the first era has no goal before it`);
    return spawnerRef(e.fromGoal, `era "${e.id}" fromGoal`);
  });
  for (const s of [...starts.flat(), ...fromGoal]) {
    if (s < 0) continue;
    spawners[s] = { ...spawners[s]!, start: true };
  }
  // Structures made by merging two items.
  const builds: BuildInfo[] = [];
  const buildOf = new Map<number, BuildInfo>();
  const madeDefs: { type: StructureType; kind: number; key: string; era: number; made: { a: string; b: string } | undefined }[] = [
    ...eras.flatMap((e) => e.spawners).map((d, i) => ({ type: "spawner" as const, kind: i, key: d.id, era: spawners[i]!.era, made: d.made })),
    ...eras.flatMap((e) => e.machines ?? []).map((d, i) => ({ type: "machine" as const, kind: i, key: d.id, era: machines[i]!.era, made: d.made })),
    ...eras.flatMap((e) => e.containers ?? []).map((d, i) => ({ type: "container" as const, kind: i, key: d.id, era: containers[i]!.era, made: d.made })),
  ];
  const structureRef = (ref: string, where: string): StructureRef => {
    const [type, k = ""] = ref.split(":") as [string, string?];
    const kind = type === "spawner" ? spawnerIds.get(k) : type === "machine" ? machineIds.get(k) : type === "container" ? containerIds.get(k) : undefined;
    if (kind === undefined) throw new Error(`${where}: unknown structure "${ref}"`);
    return { type: type as StructureType, kind };
  };
  const isStructure = (k: string) => /^(spawner|machine|container):/.test(k);
  /** Per structure that is an era's goal, as "type:kind": that era, whose recipes its merge is among. */
  const goalOf = new Map<string, number>();
  eras.forEach((e, ei) => {
    if (!e.goal || !isStructure(e.goal)) return;
    const ref = structureRef(e.goal, `era "${e.id}" goal`);
    goalOf.set(`${ref.type}:${ref.kind}`, ei);
  });
  const upgrades: UpgradeInfo[] = [];
  const upgradeOf = new Map<string, UpgradeInfo>();
  const upgradeKey = (on: StructureRef, it: number) => `${on.type}:${on.kind}:${it}`;
  /** Per structure, as "type:kind": the one it is made from, if any. */
  const predecessor = new Map<string, StructureRef>();
  for (const d of madeDefs) {
    if (!d.made) continue;
    const where = `${d.type} "${d.key}" made`;
    if (isStructure(d.made.a)) {
      const on = structureRef(d.made.a, where);
      const it = item(d.made.b, where);
      const onEra = (on.type === "spawner" ? spawners : on.type === "machine" ? machines : containers)[on.kind]!.era;
      if (onEra > d.era || era[it]! > d.era) throw new Error(`${where}: what it is made from belongs to a later era than the structure`);
      const goalEra = goalOf.get(`${d.type}:${d.kind}`) ?? d.era;
      if (onEra > goalEra || era[it]! > goalEra) throw new Error(`${where}: what it is made from belongs to a later era than the goal it makes`);
      if (upgradeOf.has(upgradeKey(on, it))) throw new Error(`${where}: ${d.made.a} + ${d.made.b} already makes something`);
      const info: UpgradeInfo = { key: recipeKey(d.made.a, d.made.b), on, item: it, out: { type: d.type, kind: d.kind }, era: d.era, recipeEra: Math.min(d.era, goalEra) };
      upgrades.push(info);
      upgradeOf.set(upgradeKey(on, it), info);
      predecessor.set(`${d.type}:${d.kind}`, on);
      material[it] = true;
      continue;
    }
    const a = item(d.made.a, where);
    const b = item(d.made.b, where);
    if (a === b && level[a] !== LEVELS - 1) throw new Error(`${where}: two equal items make a structure only at the top level`);
    if (recipes.has(pair(a, b)) || buildOf.has(pair(a, b))) throw new Error(`${where}: ${d.made.a} + ${d.made.b} already makes something`);
    if (era[a]! > d.era || era[b]! > d.era) throw new Error(`${where}: an ingredient belongs to a later era than the structure`);
    const recipeEra = Math.min(d.era, goalOf.get(`${d.type}:${d.kind}`) ?? d.era);
    if (era[a]! > recipeEra || era[b]! > recipeEra) throw new Error(`${where}: an ingredient belongs to a later era than the goal it makes`);
    const info: BuildInfo = { key: recipeKey(d.made.a, d.made.b), a, b, out: { type: d.type, kind: d.kind }, era: d.era, recipeEra };
    builds.push(info);
    buildOf.set(pair(a, b), info);
    material[a] = material[b] = true;
  }
  // A structure can't grow out of itself, however far back.
  for (const start of predecessor.keys()) {
    const seen = new Set([start]);
    for (let at = predecessor.get(start); at; at = predecessor.get(`${at.type}:${at.kind}`)) {
      const k = `${at.type}:${at.kind}`;
      if (seen.has(k)) throw new Error(`structure ${start}: it grows out of itself`);
      seen.add(k);
    }
  }
  for (const id of blueprintIds) if (!upgrades.some((u) => u.item === id)) throw new Error(`blueprint "${key[id]}": nothing is made with it`);
  const blueprint = key.map((_, i) => blueprintIds.includes(i));
  const goalBuild = eras.map((e) => {
    if (!e.goal || !isStructure(e.goal)) return null;
    const where = `era "${e.id}" goal`;
    const ref = structureRef(e.goal, where);
    if (![...builds, ...upgrades].some((b) => b.out.type === ref.type && b.out.kind === ref.kind)) throw new Error(`${where}: "${e.goal}" isn't made by merging`);
    return ref;
  });
  const goal = eras.map((e) => (e.goal && !isStructure(e.goal) ? item(e.goal, `era "${e.id}" goal`) : -1));

  const need = (list: readonly ItemCost[]) => list.forEach((c) => (material[c.item] = true));
  for (const m of machines) need(m.items);
  for (const g of goal) if (g >= 0) material[g] = true;

  return {
    eras,
    key,
    name,
    era,
    level,
    price,
    spawners,
    machines,
    containers,
    recipes: recipeList,
    chains,
    chain,
    fuel,
    maxReach: Math.max(0, ...machines.map((m) => (m.pole ? 0 : m.reach))),
    material,
    start,
    starts,
    fromGoal,
    goal,
    goalBuild,
    foundation,
    builds,
    build: (a, b) => buildOf.get(pair(a, b)) ?? null,
    upgrades,
    upgrade: (on, it) => upgradeOf.get(upgradeKey(on, it)) ?? null,
    blueprint,
    structure: (ref) => (ref.type === "spawner" ? spawners : ref.type === "machine" ? machines : containers)[ref.kind]!,
    itemId: (k) => ids.get(k),
    spawnerId: (k) => spawnerIds.get(k),
    machineId: (k) => machineIds.get(k),
    containerId: (k) => containerIds.get(k),
    merge(a, b) {
      if (a === b && level[a]! >= 0 && level[a]! < LEVELS - 1) return { item: a + 1 };
      return recipes.get(pair(a, b)) ?? null;
    },
  };
}
