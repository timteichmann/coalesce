// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The shape of game content: eras with their chains, recipes and spawners,
// written as plain data and compiled into a Catalog (catalog.ts). Items are
// named "chain:level" in content and saves, e.g. "stone:3"; the compiled
// catalog gives them numbers for speed. Names are marked with msg() so they
// can be translated when shown.

import type { Msg } from "../engine/i18n.ts";

/** Levels per chain: 0 (base) to 6, six merge steps. */
export const LEVELS = 7;

/**
 * A line: chains of different eras that follow one another, each made from
 * the one before (machine inputs, recipes, building costs, fuel), so a
 * chain stays useful after its era. See docs on lines in the design.
 */
export type Line = "building" | "wood" | "fuel" | "metal" | "textile" | "food" | "ceramics" | "parts" | "knowledge" | "water" | "transport";

export interface ChainDef {
  readonly id: string;
  /** The line it belongs to; none for an era-only chain, which may end with its era. */
  readonly line?: Line;
  /** One name per level, 0 to 6. */
  readonly names: readonly Msg[];
  /** Sale value multiplier; > 1 for chains that start from recipes. */
  readonly value?: number;
  /** What researching with the chain's top item improves. */
  readonly perk?: PerkDef;
}

/**
 * What a perk improves (see rules.ts for how each applies):
 * - refill: the listed spawners refill faster
 * - speed: the listed machines work faster
 * - stock: every spawner holds more
 * - upgrade: chance a spawner drops its item one level higher
 * - free: chance a tap on a spawner uses no stock
 * - sell: the chain's era's items sell for more
 * - hints: hints cost less
 * - land: plots cost less
 * - buffer: machines hold inputs for more runs
 * - build: machines cost less
 * - capacity: containers hold more
 * - double: chance a machine run makes two items
 * - fuel: fuel gives more energy
 * - store: energy stores hold more
 */
export type PerkKind = "refill" | "speed" | "stock" | "upgrade" | "free" | "sell" | "hints" | "land" | "buffer" | "build" | "capacity" | "double" | "fuel" | "store";

/**
 * A perk: each top item researched adds a step to its bonus, step k being
 * `step` / k, so it grows ever more slowly and never stops.
 */
export interface PerkDef {
  readonly kind: PerkKind;
  /** What the panel says it does. */
  readonly text: Msg;
  /** Spawner ids, for refill. */
  readonly spawners?: readonly string[];
  /** Machine ids, for speed. */
  readonly machines?: readonly string[];
  /** The first step; 0.1 (10 %) by default. */
  readonly step?: number;
}

/** A merge of two different items (unordered). */
export interface RecipeDef {
  /** Two different items, or two of a chain's top item. */
  readonly a: string;
  readonly b: string;
  /** An item key (a blueprint's too, "plan:<id>"), or "spawner:<id>" / "machine:<id>" for that spawner's or machine's plan (see SpawnerDef.plan, MachineDef.plan). */
  readonly out: string;
}

/**
 * What makes a structure. Either two items merged, which leave it on the
 * tile they were merged on: two of a chain's top item (`a` equal to `b`),
 * or two different items. Or an item (`b`) dropped onto a structure on the
 * map (`a`: "spawner:<id>", "machine:<id>" or "container:<id>"), which it
 * replaces: a blueprint onto a basic spawner, or an item of the new
 * structure's era onto the structure it grows out of (its predecessor).
 * Every copy is made the same way. The structure can't be made before its
 * era opens (two items then swap, as with no recipe), unless it is the
 * goal of the era open now.
 */
export interface MadeDef {
  readonly a: string;
  readonly b: string;
}

/**
 * A blueprint: an item, keyed "plan:<id>", that a recipe makes (out
 * "plan:<id>") and that is dropped onto a structure to make a better one
 * (see MadeDef).
 */
export interface BlueprintDef {
  readonly id: string;
  readonly name: Msg;
}

export interface SpawnDef {
  readonly item: string;
  readonly weight: number;
}

/**
 * A spawner. An era's start spawners and the one its goal turns into are
 * given: the player may take them off the map and put them back for free,
 * one at most. Every other spawner is bought from the build drawer with its
 * plan, an item a recipe makes (out "spawner:<id>"), and currency.
 */
export interface SpawnerDef {
  readonly id: string;
  readonly name: Msg;
  /** Name of its plan; needed when a recipe makes it. */
  readonly plan?: Msg;
  /** Currency it costs besides its plan; by default what the plan sells for. [proposal] */
  readonly price?: number;
  readonly spawns: readonly SpawnDef[];
  /** Items held when full. */
  readonly stock: number;
  /** Seconds to refill one item. */
  readonly refill: number;
  /** The merge that makes it (see MadeDef); such a spawner isn't bought. */
  readonly made?: MadeDef;
}

export interface IngredientDef {
  readonly item: string;
  readonly count: number;
}

/**
 * A machine: a producer when it has no inputs (it makes its output on its
 * own), a merger otherwise (it turns its inputs into the output). Either
 * way it drops what it makes onto a free tile next to it. A workbench has
 * neither inputs nor output of its own: the player sets it to a merge they
 * have already made by hand. An energy store (e.g. a camp) makes nothing:
 * it turns fuel into energy for the machines touching it.
 */
export interface MachineDef {
  readonly id: string;
  readonly name: Msg;
  /** Items used per run; empty for a producer. */
  readonly inputs: readonly IngredientDef[];
  /** Item key made per run; none for a workbench. */
  readonly output?: string;
  /** Settable to any merge already made by hand; holds inputs for one run only. */
  readonly workbench?: boolean;
  /** Seconds per run; none for an energy store. */
  readonly time?: number;
  /** Energy used per run, taken from an energy store touching it; 0 (none) by default. */
  readonly energy?: number;
  /** Makes it an energy store: it takes in fuel from next to it and holds its energy for the machines touching it. */
  readonly store?: StoreDef;
  /** Makes it a cart (see CartDef); its time is then seconds per tile driven, its energy per trip. */
  readonly cart?: CartDef;
  /**
   * Makes it a belt: one tile facing one way, carrying one item at a time
   * from behind it to the tile ahead, `time` seconds per tile. It takes from
   * what is behind it (an item lying there, a container, a spawner), from a
   * machine whose output it points away from, or from a belt; it hands over
   * to what is ahead (another belt, a machine that uses the item, an energy
   * store it fuels, a container with room) or drops the item on a free
   * tile there. It needs no energy and no foundation, and every one costs
   * the same.
   */
  readonly belt?: boolean;
  /** Price of the first one, in its era's currency. */
  readonly price: number;
  /** Item the player must have made to buy it; by default the level above its output (the frontier rule), none for a workbench. */
  readonly unlock?: string;
  /** Side of its square footprint in tiles; 1 by default. */
  readonly size?: number;
  /** Items it costs besides its price, from the second one of its kind on. */
  readonly items?: readonly IngredientDef[];
  /**
   * Name of its plan, an item a recipe makes (out "machine:<id>"). With a
   * plan it opens once the plan is made, and the plan pays for the first
   * one (no price); more cost their price and items as usual.
   */
  readonly plan?: Msg;
  /** Makes it an era's goal: see GoalDef. */
  readonly goal?: GoalDef;
  /** The merge that makes it (see MadeDef); such a machine isn't bought. */
  readonly made?: MadeDef;
  /**
   * Makes it a machine made for one item: it comes unset, and the first
   * item of a chain dropped onto it (used up) fixes what it makes for good.
   * "level": two of the level below in, that item out. "recipe": the
   * ingredients of the recipe that makes the item in, the item out; only
   * for a recipe of an era before the one open now.
   */
  readonly makes?: "level" | "recipe";
}

/**
 * A goal machine: its runs make nothing until `runs` of them come in a
 * row, then it makes the goal item (named `item`, key "goal:<machine id>")
 * that opens the next era. Waiting longer than `wait` seconds for its
 * inputs between runs starts the count over.
 */
export interface GoalDef {
  readonly runs: number;
  readonly wait: number;
  readonly item: Msg;
}

/** An energy store (a camp, later e.g. a boiler): fed with fuel, giving energy to the machines touching it. */
export interface StoreDef {
  /** It takes in fuel until it holds this much energy. */
  readonly capacity: number;
  /**
   * Energy a spawner touching it uses per item it refills while the store
   * has it: such a spawner refills BOOST times as fast. A spawner that
   * drops fuel is never boosted, so a camp can't feed itself from a
   * spawner it speeds up. None by default.
   */
  readonly boost?: number;
}

/**
 * A cart: it faces one way, takes one item at a time out of the container
 * straight behind it and drives it ahead to the first structure in its way,
 * up to `range` tiles off, that takes it (a machine that uses it, an energy
 * store it fuels, a container with room for it), then drives back.
 */
export interface CartDef {
  /** How far ahead it drives, in tiles. */
  readonly range: number;
}

/** A chain whose items are fuel (food, later e.g. coal): level 0 gives `energy`, each level up twice as much. */
export interface FuelDef {
  readonly chain: string;
  readonly energy: number;
}

/**
 * A container: holds up to `capacity` items of one kind, taking the kind of
 * the first item put in and freeing up when empty. Each upgrade doubles
 * what it holds.
 */
export interface ContainerDef {
  readonly id: string;
  readonly name: Msg;
  /** Price of the first one, in its era's currency. */
  readonly price: number;
  /** Items held before any upgrade. */
  readonly capacity: number;
  /** Side of its square footprint in tiles; 1 by default. */
  readonly size?: number;
  /** How many times it can be upgraded. */
  readonly upgrades: number;
  /** Price of the first upgrade; each further one costs twice the last. */
  readonly upgradePrice: number;
  /** Items it costs besides its price, from the second one on. */
  readonly items?: readonly IngredientDef[];
  /** Items each upgrade costs besides its price, one list per upgrade. */
  readonly upgradeItems?: readonly (readonly IngredientDef[])[];
  /** The merge that makes it (see MadeDef); such a container isn't bought. */
  readonly made?: MadeDef;
}

/** A foundation (see EraDef.foundation): its name and the item one tile of it costs. */
export interface FoundationDef {
  readonly name: Msg;
  readonly item: string;
}

export interface EraDef {
  readonly id: string;
  readonly name: Msg;
  readonly currency: Msg;
  readonly chains: readonly ChainDef[];
  readonly recipes: readonly RecipeDef[];
  readonly spawners: readonly SpawnerDef[];
  readonly machines?: readonly MachineDef[];
  readonly containers?: readonly ContainerDef[];
  /** Spawner ids placed when the era opens: for the first era, when the game starts; later, near where its goal was merged. */
  readonly start?: readonly string[];
  /** Spawner the previous era's goal item turns into when this era opens (it stays on its tile). */
  readonly fromGoal?: string;
  /**
   * Making this opens the next era: an item key (merged, or "goal:<machine
   * id>" from a goal machine), or a structure made by merging
   * ("spawner:<id>", "machine:<id>", "container:<id>", see MadeDef).
   */
  readonly goal?: string;
  /**
   * The foundation this era brings: ground laid tile by tile on the
   * player's land, one `item` per tile, which this era's machines and those
   * of later eras without one of their own must stand on.
   */
  readonly foundation?: FoundationDef;
  /** Chains whose items fuel energy stores. */
  readonly fuel?: readonly FuelDef[];
  /** Blueprints this era's recipes make. */
  readonly blueprints?: readonly BlueprintDef[];
  /** Shells (or this era's currency) for one level-1 item; level-0 items sell for nothing. */
  readonly baseValue: number;
}
