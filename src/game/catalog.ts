// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Compiles content into a Catalog: every item gets a number, and lookups
// the rules need often (next level, recipe results, prices) become arrays
// and maps. Compiling also checks the content, so a typo in a recipe or a
// spawner fails at once with a clear message instead of in play.

import type { Msg } from "../engine/i18n.ts";
import { LEVELS, type EraDef, type Line, type MachineDef, type PerkKind } from "./content.ts";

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
  readonly a: number;
  readonly b: number;
  readonly out: StructureRef;
  /** The structure's era: it can't be made before that era opens. */
  readonly era: number;
}

/** An item dropped onto a structure that makes another in its place (see MadeDef). */
export interface UpgradeInfo {
  readonly on: StructureRef;
  readonly item: number;
  readonly out: StructureRef;
  /** The new structure's era: it can't be made before that era opens. */
  readonly era: number;
}

/** What a merge of two items gives: an item (for a spawner recipe, the spawner's plan). */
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
  /** Item id of its plan, or -1 for a start spawner. */
  readonly plan: number;
  /** Currency it costs besides its plan; 0 for a start spawner. */
  readonly price: number;
  /** Given, not bought: an era's start spawner, or the one its goal turns into. At most one on the map; free to put back. */
  readonly start: boolean;
  /**
   * For a start spawner: per chain it drops, the bought spawners that drop
   * that chain too. Once one of every list stands it is outgrown and leaves
   * the map (see retireOutgrown). Empty when it never is: some chain it
   * drops has no such spawner, so that drop stays rare.
   */
  readonly outgrownBy: readonly (readonly number[])[];
  /** Made by merging two items (see MadeDef), not bought; it never outgrows a start spawner. */
  readonly made: boolean;
}

export interface MachineKind {
  readonly key: string;
  readonly name: Msg;
  readonly era: number;
  /** Item ids used per run, with counts; empty for a producer. */
  readonly inputs: readonly number[];
  readonly counts: readonly number[];
  /** Item id made per run; -1 for a workbench (its merge is set per machine). */
  readonly output: number;
  readonly workbench: boolean;
  /** A machine made for one item (see MachineDef.makes), or null. */
  readonly makes: "level" | "recipe" | null;
  readonly workTicks: number;
  readonly price: number;
  /** Item id that must be discovered before it can be bought, or -1. */
  readonly unlock: number;
  readonly size: number;
  /** Energy used per run, from an energy store touching it; 0 if it needs none. */
  readonly energy: number;
  /** For an energy store: the energy it fills up to; 0 for any other machine. */
  readonly store: number;
  /** For a cart: how many tiles ahead it drives (its workTicks are per tile); 0 for any other machine. */
  readonly cart: number;
  /** A belt (see MachineDef.belt); its workTicks are per tile. */
  readonly belt: boolean;
  /** Items it costs besides its price, from the second one of its kind on. */
  readonly items: readonly ItemCost[];
  /** Item id of its plan (which opens it and pays for the first one), or -1. */
  readonly plan: number;
  /** A goal machine (see GoalDef): runs in a row it needs, and ticks it may wait between them; 0 for any other machine. */
  readonly goalRuns: number;
  readonly goalWait: number;
  /** For an energy store: energy a spawner touching it uses per item it refills, refilling BOOST times as fast; 0 for none. */
  readonly boost: number;
  /** Era index of the foundation it must stand on (that one or a later one), or -1 if it may stand anywhere. */
  readonly ground: number;
  /** Made by merging two items (see MadeDef), not bought. */
  readonly made: boolean;
}

export interface ContainerKind {
  readonly key: string;
  readonly name: Msg;
  readonly era: number;
  readonly price: number;
  readonly capacity: number;
  /** Side of its square footprint in tiles. */
  readonly size: number;
  readonly upgrades: number;
  readonly upgradePrice: number;
  /** Items it costs besides its price, from the second one on. */
  readonly items: readonly ItemCost[];
  /** Items each upgrade costs, by the level it upgrades from. */
  readonly upgradeItems: readonly (readonly ItemCost[])[];
  /** Made by merging two items (see MadeDef), not bought. */
  readonly made: boolean;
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
  /** What researching with its top item improves, or null. */
  readonly perk: PerkInfo | null;
}

export interface PerkInfo {
  readonly kind: PerkKind;
  readonly text: Msg;
  /** Spawner kinds (refill) or machine kinds (speed) it applies to. */
  readonly spawners: readonly number[];
  readonly machines: readonly number[];
  readonly step: number;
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
  /** Level in its chain; -1 for a plan or a goal machine's item, which belong to no chain. */
  readonly level: readonly number[];
  readonly price: readonly number[];
  /** Spawner kind an item is the plan of, or -1 for a chain's item. Plans come after every chain's items. */
  readonly plan: readonly number[];
  /** Machine kind an item is the plan of, or -1 (see MachineDef.plan). */
  readonly machinePlan: readonly number[];
  readonly spawners: readonly SpawnerKind[];
  readonly machines: readonly MachineKind[];
  readonly containers: readonly ContainerKind[];
  readonly recipes: readonly RecipeInfo[];
  readonly chains: readonly ChainInfo[];
  /** Per item id: its chain's index in `chains`, or -1 for a plan. */
  readonly chain: readonly number[];
  /** Per item id: energy it gives an energy store, or 0 if it isn't fuel. */
  readonly fuel: readonly number[];
  /** Per item id: whether something needs it besides merging: a building, upgrade or foundation cost (plans included), energy, or an era goal. */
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
  /** Per era: the item one tile of its foundation costs, or -1 when it brings none (see EraDef.foundation). */
  readonly foundation: readonly number[];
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
  const chains: { era: number; line: Line | null; first: number; perk: PerkInfo | null }[] = [];
  const chain: number[] = [];

  eras.forEach((e, ei) => {
    for (const c of e.chains) {
      if (chainIds.has(c.id)) throw new Error(`chain "${c.id}" defined twice`);
      chainIds.add(c.id);
      chains.push({ era: ei, line: c.line ?? null, first: key.length, perk: null });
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
        plan: -1,
        price: 0,
        start: false,
        outgrownBy: [],
        made: s.made !== undefined,
      });
    }
  });

  // Plans: one item per spawner a recipe makes, after every chain's items.
  // It sells for what the ingredients of its first recipe sell for.
  const plan = key.map(() => -1);
  const spawnerDefs = eras.flatMap((e) => e.spawners);
  eras.forEach((e) => {
    for (const r of e.recipes) {
      if (!r.out.startsWith("spawner:")) continue;
      const where = `recipe ${r.a} + ${r.b}`;
      const kind = spawnerIds.get(r.out.slice(8));
      if (kind === undefined) throw new Error(`${where}: unknown spawner "${r.out}"`);
      const sp = spawners[kind]!;
      if (sp.plan >= 0) continue;
      const def = spawnerDefs[kind]!;
      if (!def.plan) throw new Error(`spawner "${sp.key}" is made by a recipe but has no plan name`);
      const value = price[item(r.a, where)]! + price[item(r.b, where)]!;
      if (def.price !== undefined && !(def.price >= 0)) throw new Error(`spawner "${sp.key}" needs price ≥ 0`);
      const id = key.length;
      const k = `plan:${sp.key}`;
      ids.set(k, id);
      key.push(k);
      name.push(def.plan);
      era.push(sp.era);
      level.push(-1);
      chain.push(-1);
      price.push(value);
      plan.push(kind);
      spawners[kind] = { ...sp, plan: id, price: def.price ?? Math.max(1, value) };
    }
  });

  // Machine plans (as for spawners) and goal machines' items, after them.
  const machinePlanOf = key.map(() => -1);
  const machineDefs = new Map<string, { def: MachineDef; era: number }>();
  eras.forEach((e, ei) => (e.machines ?? []).forEach((def) => machineDefs.set(def.id, { def, era: ei })));
  const machinePlanIds = new Map<string, number>();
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
    plan.push(-1);
    machinePlanOf.push(-1);
    return id;
  };
  // A machine plan belongs to the era whose recipe makes it (the Furnace plan to Fire & Clay), not its machine's.
  eras.forEach((e, ei) => {
    for (const r of e.recipes) {
      if (!r.out.startsWith("machine:")) continue;
      const mid = r.out.slice(8);
      const found = machineDefs.get(mid);
      if (!found) throw new Error(`recipe ${r.a} + ${r.b}: unknown machine "${r.out}"`);
      if (machinePlanIds.has(mid)) continue;
      if (!found.def.plan) throw new Error(`machine "${mid}" is made by a recipe but has no plan name`);
      const where = `recipe ${r.a} + ${r.b}`;
      machinePlanIds.set(mid, synthetic(`plan:${mid}`, found.def.plan, ei, price[item(r.a, where)]! + price[item(r.b, where)]!));
    }
  });
  for (const [mid, { def }] of machineDefs) if (def.plan && !machinePlanIds.has(mid)) throw new Error(`machine "${mid}" has a plan name but no recipe makes it`);
  const goalItemIds = new Map<string, number>();
  for (const [mid, { def, era: ei }] of machineDefs) if (def.goal) goalItemIds.set(mid, synthetic(`goal:${mid}`, def.goal.item, ei, 0));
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
      // Merges aren't held back by era, so one made only of earlier items would work before its era opens.
      if (ei > 0 && era[a]! < ei && era[b]! < ei) throw new Error(`${where}: needs an item of its own era`);
      const out: MergeResult = {
        item: r.out.startsWith("spawner:") ? spawners[spawnerIds.get(r.out.slice(8))!]!.plan : r.out.startsWith("machine:") ? machinePlanIds.get(r.out.slice(8))! : item(r.out, where),
      };
      recipes.set(pair(a, b), out);
      recipeList.push({ key: recipeKey(r.a, r.b), a, b, out, era: ei });
    }
  });

  const foundation = eras.map((e) => {
    if (!e.foundation) return -1;
    const id = item(e.foundation.item, `era "${e.id}" foundation`);
    // Taking one off gives back the level below (half its worth), so level 0 can't be one.
    if (level[id]! < 1) throw new Error(`era "${e.id}" foundation: "${e.foundation.item}" must be level 1 or higher`);
    return id;
  });
  // Per era: the foundation its machines stand on, the newest up to it.
  const groundOf: number[] = [];
  foundation.forEach((f, ei) => groundOf.push(f >= 0 ? ei : ei > 0 ? groundOf[ei - 1]! : -1));
  const machines: MachineKind[] = [];
  const machineIds = new Map<string, number>();
  eras.forEach((e, ei) => {
    for (const m of e.machines ?? []) {
      const where = `machine "${m.id}"`;
      if (machineIds.has(m.id)) throw new Error(`${where} defined twice`);
      const store = m.store?.capacity ?? 0;
      if (m.store) {
        if (!(store > 0)) throw new Error(`${where}: an energy store needs capacity > 0`);
        if (m.workbench || m.output !== undefined || m.inputs.length > 0 || m.energy) throw new Error(`${where}: an energy store has no inputs, output or energy use`);
      } else if (!(m.time !== undefined && m.time > 0)) throw new Error(`${where} needs time > 0`);
      const cart = m.cart?.range ?? 0;
      if (m.cart) {
        if (!Number.isInteger(cart) || cart < 1) throw new Error(`${where}: a cart needs a range ≥ 1`);
        if (m.workbench || m.store || m.output !== undefined || m.inputs.length > 0 || (m.size ?? 1) !== 1) throw new Error(`${where}: a cart is 1 × 1 with no inputs or output`);
      }
      const belt = m.belt === true;
      if (belt && (m.workbench || m.store || m.cart || m.output !== undefined || m.inputs.length > 0 || (m.size ?? 1) !== 1 || m.energy))
        throw new Error(`${where}: a belt is 1 × 1 with no inputs, output or energy use`);
      if (!(m.price >= 0)) throw new Error(`${where} needs price ≥ 0`);
      const energy = m.energy ?? 0;
      if (!Number.isInteger(energy) || energy < 0) throw new Error(`${where}: energy must be a whole number ≥ 0`);
      const size = m.size ?? 1;
      if (!Number.isInteger(size) || size < 1 || size > 3) throw new Error(`${where}: size must be 1 to 3`);
      const inputs = m.inputs.map((i) => item(i.item, where));
      if (new Set(inputs).size !== inputs.length) throw new Error(`${where}: an input is listed twice`);
      const counts = m.inputs.map((i) => {
        if (!Number.isInteger(i.count) || i.count < 1) throw new Error(`${where}: count of "${i.item}" must be ≥ 1`);
        return i.count;
      });
      const workbench = m.workbench === true;
      if (workbench && (m.output !== undefined || m.inputs.length > 0)) throw new Error(`${where}: a workbench has no inputs or output of its own`);
      if (m.goal) {
        if (m.output !== undefined || m.inputs.length === 0 || workbench || m.store || m.cart || belt) throw new Error(`${where}: a goal machine has inputs and no output of its own`);
        if (!Number.isInteger(m.goal.runs) || m.goal.runs < 1 || !(m.goal.wait > 0)) throw new Error(`${where}: a goal needs runs ≥ 1 and wait > 0`);
      }
      if (m.makes && (m.output !== undefined || m.inputs.length > 0 || workbench || m.store || m.cart || belt || m.goal)) throw new Error(`${where}: a machine made for one item has no inputs or output of its own`);
      if (!workbench && !m.makes && !m.store && !m.cart && !belt && !m.goal && m.output === undefined) throw new Error(`${where} needs an output`);
      const output = m.goal ? goalItemIds.get(m.id)! : m.output === undefined ? -1 : item(m.output, where);
      const boost = m.store?.boost ?? 0;
      if (!Number.isInteger(boost) || boost < 0) throw new Error(`${where}: boost must be a whole number ≥ 0`);
      // The frontier rule: by default a machine opens once the level above its output has been made.
      let unlock = -1;
      const planItem = machinePlanIds.get(m.id) ?? -1;
      if (m.unlock !== undefined) unlock = item(m.unlock, where);
      else if (planItem >= 0) unlock = planItem; // opens with its plan
      else if (output >= 0 && level[output]! >= 0 && level[output]! < LEVELS - 1) unlock = output + 1;
      machineIds.set(m.id, machines.length);
      machines.push({
        key: m.id,
        name: m.name,
        era: ei,
        inputs,
        counts,
        output,
        workbench,
        makes: m.makes ?? null,
        workTicks: Math.max(1, Math.round((m.time ?? 1) * TICKS_PER_SECOND)),
        price: m.price,
        unlock,
        size,
        energy,
        store,
        cart,
        belt,
        items: costs(m.items, where),
        plan: planItem,
        goalRuns: m.goal?.runs ?? 0,
        goalWait: m.goal ? Math.max(1, Math.round(m.goal.wait * TICKS_PER_SECOND)) : 0,
        boost,
        // Belts lie on any of the player's land.
        ground: belt ? -1 : groundOf[ei]!,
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
      if (!Number.isInteger(c.upgrades) || c.upgrades < 0) throw new Error(`${where}: upgrades must be ≥ 0`);
      const size = c.size ?? 1;
      if (!Number.isInteger(size) || size < 1) throw new Error(`${where}: size must be ≥ 1`);
      if (!(c.price >= 0) || !(c.upgradePrice >= 0)) throw new Error(`${where}: prices must be ≥ 0`);
      containerIds.set(c.id, containers.length);
      if (c.upgradeItems && c.upgradeItems.length !== c.upgrades) throw new Error(`${where}: one upgradeItems list per upgrade`);
      containers.push({
        key: c.id,
        name: c.name,
        era: ei,
        price: c.price,
        capacity: c.capacity,
        size,
        upgrades: c.upgrades,
        upgradePrice: c.upgradePrice,
        items: costs(c.items, where),
        upgradeItems: (c.upgradeItems ?? []).map((u) => costs(u, where)),
        made: c.made !== undefined,
      });
    }
  });

  const spawnerRef = (s: string, where: string) => {
    const id = spawnerIds.get(s);
    if (id === undefined) throw new Error(`${where}: unknown spawner "${s}"`);
    return id;
  };
  let ci = 0;
  for (const e of eras) {
    for (const c of e.chains) {
      const p = c.perk;
      const info = chains[ci++]!;
      if (!p) continue;
      const where = `chain "${c.id}" perk`;
      const step = p.step ?? 0.1;
      if (!(step > 0)) throw new Error(`${where}: step must be > 0`);
      const machines = (p.machines ?? []).map((m) => {
        const id = machineIds.get(m);
        if (id === undefined) throw new Error(`${where}: unknown machine "${m}"`);
        return id;
      });
      const spawners = (p.spawners ?? []).map((s) => spawnerRef(s, where));
      if (p.kind === "refill" && (spawners.length === 0 || machines.length > 0)) throw new Error(`${where}: refill lists spawners only`);
      if (p.kind === "speed" && (machines.length === 0 || spawners.length > 0)) throw new Error(`${where}: speed lists machines only`);
      if (p.kind !== "refill" && p.kind !== "speed" && (spawners.length > 0 || machines.length > 0)) throw new Error(`${where}: ${p.kind} lists nothing`);
      info.perk = { kind: p.kind, text: p.text, spawners, machines, step };
    }
  }
  const starts = eras.map((e) => (e.start ?? []).map((s) => spawnerRef(s, `era "${e.id}" start`)));
  const start = starts[0] ?? [];
  const fromGoal = eras.map((e, i) => {
    if (e.fromGoal === undefined) return -1;
    if (i === 0) throw new Error(`era "${e.id}": the first era has no goal before it`);
    return spawnerRef(e.fromGoal, `era "${e.id}" fromGoal`);
  });
  for (const s of [...starts.flat(), ...fromGoal]) {
    if (s < 0) continue;
    const sp = spawners[s]!;
    if (sp.plan >= 0) throw new Error(`spawner "${sp.key}" is given at an era's start and can't also be made by a recipe`);
    spawners[s] = { ...sp, start: true };
  }
  for (const sp of spawners) if (!sp.start && sp.plan < 0 && !sp.made) throw new Error(`spawner "${sp.key}" is neither given nor made by a recipe`);
  // A start spawner is outgrown by the bought spawners dropping its chains.
  spawners.forEach((sp, i) => {
    if (!sp.start) return;
    const lists = [...new Set(sp.items.map((id) => chain[id]!))].map((c) =>
      spawners.flatMap((other, j) => (!other.start && !other.made && other.items.some((id) => chain[id] === c) ? [j] : [])),
    );
    if (lists.every((l) => l.length > 0)) spawners[i] = { ...sp, outgrownBy: lists };
  });
  // Structures made by merging two items.
  const builds: BuildInfo[] = [];
  const buildOf = new Map<number, BuildInfo>();
  const madeDefs: { type: StructureType; kind: number; key: string; era: number; made: { a: string; b: string } | undefined; planned: boolean }[] = [
    ...spawners.map((k, i) => ({ type: "spawner" as const, kind: i, key: k.key, era: k.era, made: spawnerDefs[i]!.made, planned: k.plan >= 0 })),
    ...eras.flatMap((e) => e.machines ?? []).map((d, i) => ({ type: "machine" as const, kind: i, key: d.id, era: machines[i]!.era, made: d.made, planned: machines[i]!.plan >= 0 })),
    ...eras.flatMap((e) => e.containers ?? []).map((d, i) => ({ type: "container" as const, kind: i, key: d.id, era: containers[i]!.era, made: d.made, planned: false })),
  ];
  const structureRef = (ref: string, where: string): StructureRef => {
    const [type, k = ""] = ref.split(":") as [string, string?];
    const kind = type === "spawner" ? spawnerIds.get(k) : type === "machine" ? machineIds.get(k) : type === "container" ? containerIds.get(k) : undefined;
    if (kind === undefined) throw new Error(`${where}: unknown structure "${ref}"`);
    return { type: type as StructureType, kind };
  };
  const isStructure = (k: string) => /^(spawner|machine|container):/.test(k);
  const upgrades: UpgradeInfo[] = [];
  const upgradeOf = new Map<string, UpgradeInfo>();
  const upgradeKey = (on: StructureRef, it: number) => `${on.type}:${on.kind}:${it}`;
  /** Per structure, as "type:kind": the one it is made from, if any. */
  const predecessor = new Map<string, StructureRef>();
  for (const d of madeDefs) {
    if (!d.made) continue;
    const where = `${d.type} "${d.key}" made`;
    if (d.planned) throw new Error(`${where}: it has a plan too; a structure is made one way`);
    if (d.type !== "spawner" && (d.type === "machine" ? machines : containers)[d.kind]!.size !== 1) throw new Error(`${where}: a structure made by merging is 1 × 1`);
    if (isStructure(d.made.a)) {
      const on = structureRef(d.made.a, where);
      const it = item(d.made.b, where);
      const onEra = (on.type === "spawner" ? spawners : on.type === "machine" ? machines : containers)[on.kind]!.era;
      if (onEra > d.era || era[it]! > d.era) throw new Error(`${where}: what it is made from belongs to a later era than the structure`);
      if (upgradeOf.has(upgradeKey(on, it))) throw new Error(`${where}: ${d.made.a} + ${d.made.b} already makes something`);
      const info: UpgradeInfo = { on, item: it, out: { type: d.type, kind: d.kind }, era: d.era };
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
    const info: BuildInfo = { a, b, out: { type: d.type, kind: d.kind }, era: d.era };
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
  for (const c of containers) {
    need(c.items);
    c.upgradeItems.forEach(need);
  }
  for (const f of foundation) if (f >= 0) material[f] = true;
  for (const g of goal) if (g >= 0) material[g] = true;
  for (const sp of spawners) if (sp.plan >= 0) material[sp.plan] = true;
  for (const m of machines) if (m.plan >= 0) material[m.plan] = true;
  machines.forEach((m, kind) => m.plan >= 0 && (machinePlanOf[m.plan] = kind));

  return {
    eras,
    key,
    name,
    era,
    level,
    price,
    plan,
    machinePlan: machinePlanOf,
    spawners,
    machines,
    containers,
    recipes: recipeList,
    chains,
    chain,
    fuel,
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
