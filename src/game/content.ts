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
}

/** A merge of two different items (unordered). */
export interface RecipeDef {
  /** Two different items, or two of a chain's top item. */
  readonly a: string;
  readonly b: string;
  /** An item key (a blueprint's too, "plan:<id>"). */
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
 * A spawner, made by merging (see MadeDef). An era's start spawners and the
 * one its goal turns into are also given: placed on the map for free.
 */
export interface SpawnerDef {
  readonly id: string;
  readonly name: Msg;
  readonly spawns: readonly SpawnDef[];
  /** Items held when full. */
  readonly stock: number;
  /** Seconds to refill one item. */
  readonly refill: number;
  /** The merge that makes it (see MadeDef). */
  readonly made: MadeDef;
}

export interface IngredientDef {
  readonly item: string;
  readonly count: number;
}

/**
 * A machine: a producer when it has no inputs (it makes its output on its
 * own), a merger otherwise (it turns its inputs into the output). Either
 * way it drops what it makes onto a free tile next to it. A machine made
 * for one item (see makes) has neither inputs nor output of its own until
 * the player sets it by dropping an item on it. An energy store (e.g. a camp) makes nothing:
 * it turns fuel into energy for the machines touching it.
 */
export interface MachineDef {
  readonly id: string;
  readonly name: Msg;
  /** Items used per run; empty for a producer. */
  readonly inputs: readonly IngredientDef[];
  /** Item key made per run; none for a machine made for one item. */
  readonly output?: string;
  /** Seconds per run; none for an energy store. */
  readonly time?: number;
  /** Energy used per run, taken from an energy store touching it; 0 (none) by default. */
  readonly energy?: number;
  /** Makes it an energy store: it takes in fuel from next to it and holds its energy for the machines touching it. */
  readonly store?: StoreDef;
  /**
   * Makes it a belt: one tile facing one way, carrying one item at a time
   * from behind it to the tile ahead, `time` seconds per tile. It takes from
   * what is behind it (an item lying there, a container, a spawner), from a
   * machine whose output it points away from, or from a belt; it hands over
   * to what is ahead (another belt, a machine that uses the item, an energy
   * store it fuels, a container with room) or drops the item on a free
   * tile there. It needs no energy and no foundation.
   */
  readonly belt?: boolean;
  /**
   * Makes a belt a divider: it takes like a belt, from behind, and hands
   * its items ahead, to the left and to the right in turn, passing a side
   * that can't take one. It hands over only into something (a belt, a
   * machine, a store, a container), never onto the ground.
   */
  readonly split?: boolean;
  /**
   * Makes a belt a bridge: two belts cross on its tile without mixing. It
   * takes items only from belts pointing at it and hands each on the way it
   * was heading, to what is across from there, like a belt. One item at a
   * time goes left or right and one up or down, neither waiting for the other.
   */
  readonly cross?: boolean;
  /**
   * Makes a belt a sorter: set by dropping an item on it (used up), it hands
   * that item ahead and everything else to its left and right in turn,
   * never onto the ground. Until set it hands everything ahead. Dropping
   * another item on it sets it anew.
   */
  readonly sort?: boolean;
  /**
   * Makes it a pole of the power grid: it does nothing itself, but gives the
   * energy of the grid it is linked to (see StoreDef.grid) to everything up
   * to `reach` tiles around it, diagonals included.
   */
  readonly pole?: { readonly link: number; readonly reach: number };
  /**
   * Makes a belt an air tube, whose pieces pair up by themselves: one hands
   * its item to the next of its kind facing the same way up to this many
   * tiles ahead, whatever lies between, and that one hands it on like a
   * belt. One without a partner is a plain belt.
   */
  readonly tube?: number;
  /**
   * Makes it an arm: set by dropping an item on it (used up), and given a
   * tile up to this many tiles away by the player, it takes that item from
   * the ground and from containers in reach and puts it there, one a run.
   */
  readonly arm?: number;
  /** An arm that puts its item on any of the player's land, however far; moved, it keeps that tile. */
  readonly far?: boolean;
  /** For one bought (not made): its price in its era's currency, the same for every one. */
  readonly price?: number;
  /** For one bought: item the player must have made to buy it; by default the level above its output (the frontier rule). */
  readonly unlock?: string;
  /** For one bought: items it costs besides its price, from the second one of its kind on. */
  readonly items?: readonly IngredientDef[];
  /** The merge that makes it (see MadeDef); without one it is bought from the build menu. */
  readonly made?: MadeDef;
  /**
   * Makes it a machine made for one item: it comes unset, and the first
   * item of a chain dropped onto it (used up) fixes what it makes for good.
   * "level": two of the level below in, that item out. "recipe": the
   * ingredients of the recipe that makes the item in, the item out; only
   * for a recipe the player has made by hand.
   */
  readonly makes?: "level" | "recipe";
  /** For a "level" machine: levels it climbs in one run, taking 2^steps of the item that many levels below; 1 by default (a Double forge: 2). */
  readonly steps?: number;
  /** For a "recipe" machine: it takes the level 0 items its recipe's two are merged up from, and merges them itself (an Assembler). */
  readonly basic?: boolean;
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
  /**
   * How far its energy reaches: every machine and spawner up to this many
   * tiles away, diagonals included (a square around it). None: only the
   * four tiles straight next to it, like a camp.
   */
  readonly reach?: number;
  /** The fuel chains it burns; none: every fuel. An empty list burns nothing (yet). */
  readonly burns?: readonly string[];
  /**
   * Puts it on the power grid: it links by itself to every pole and grid
   * store up to this many tiles away (diagonals count as one), and all that
   * are linked share their energy. One that burns nothing (an empty
   * `burns`) is a battery: it fills from the grid's other stores once they
   * are more than half full.
   */
  readonly grid?: number;
}

/** A chain whose items are fuel (food, later e.g. coal): level 0 gives `energy`, each level up twice as much. */
export interface FuelDef {
  readonly chain: string;
  readonly energy: number;
}

/**
 * A container, made by merging (see MadeDef): holds up to `capacity` items
 * of each of up to `kinds` kinds, a kind taken by the first item of it put
 * in and freed when its last comes out. Each level doubles what it holds.
 */
export interface ContainerDef {
  readonly id: string;
  readonly name: Msg;
  /** Items of a kind held at level 0. */
  readonly capacity: number;
  /** Kinds it holds at once; 1 by default. A hopper holds several, so the machines touching it find all their inputs there. */
  readonly kinds?: number;
  /** The merge that makes it (see MadeDef). */
  readonly made: MadeDef;
}

/** A foundation (see EraDef.foundation): its name, the price of one tile in its era's currency, and the item that unlocks it once made. */
export interface FoundationDef {
  readonly name: Msg;
  readonly price: number;
  readonly unlock: string;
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
   * Making this opens the next era: an item key (merged), or a structure
   * made by merging
   * ("spawner:<id>", "machine:<id>", "container:<id>", see MadeDef).
   */
  readonly goal?: string;
  /**
   * The foundation this era brings: ground laid tile by tile on the
   * player's land, bought tile by tile once unlocked, which this era's machines and those
   * of later eras without one of their own must stand on.
   */
  readonly foundation?: FoundationDef;
  /** From this era on the player may copy a section of their land (see game/section.ts). */
  readonly copy?: boolean;
  /** Chains whose items fuel energy stores. */
  readonly fuel?: readonly FuelDef[];
  /** Blueprints this era's recipes make. */
  readonly blueprints?: readonly BlueprintDef[];
  /** Shells (or this era's currency) for one level-1 item; level-0 items sell for nothing. */
  readonly baseValue: number;
}
