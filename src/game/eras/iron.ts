// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 4, Iron: the Forge, grown out of a Bronze furnace, is made for
// one item by dropping it on it and merges two of the level below into
// it, so the First Column that Bronze merged by hand comes easy. Steel
// starts by hand from rust lumps and charcoal; the Bloomery makes it from
// bog ore and charcoal, both from the Ore pit. The Smithy, the
// Wheelwright and the Mason's lodge make awls, wheel discs and stone
// chips, which Bronze merged by hand. The goal is the Bridge works, grown
// out of a Forge: it builds the First Bridge from a steady supply of
// steel, timber and cut stone, counting its runs in a row; a long wait
// for an input starts the count over. Machines stand on stone paving,
// bought tile by tile. New logistics: belts, bought tile by tile, which carry
// items and need no energy and no foundation. Every structure is 1 × 1.
// Currency: bars. Chains that start from recipes are worth half as much
// again. Numbers are proposals, to be tuned with the pacing simulator.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const IRON: EraDef = {
  id: "iron",
  name: msg("Iron Age"),
  currency: msg("bars"),
  baseValue: 1,
  chains: [
    {
      id: "timber",
      line: "wood",
      names: [msg("wood chips"), msg("split log"), msg("pine log"), msg("squared log"), msg("timber beam"), msg("beam stack"), msg("roof truss")],
      perk: { kind: "refill", spawners: ["pinewood", "pineforest"], text: msg("Pinewood and Pine forest refill faster") },
    },
    {
      id: "iron",
      line: "metal",
      names: [msg("bog ore"), msg("rust lump"), msg("roasted ore"), msg("ore cake"), msg("bloom"), msg("wrought bloom"), msg("iron hoard")],
      perk: { kind: "refill", spawners: ["orepit", "ironmine"], text: msg("Ore pit and Iron mine refill faster") },
    },
    {
      id: "cheese",
      line: "food",
      names: [msg("milk drop"), msg("milk pail"), msg("curds"), msg("soft cheese"), msg("cheese wheel"), msg("cheese stack"), msg("cheese rack")],
      perk: { kind: "stock", text: msg("Every spawner holds more") },
    },
    {
      id: "steel",
      line: "metal",
      value: 1.5,
      names: [msg("iron filings"), msg("iron rod"), msg("iron bar"), msg("steel bar"), msg("steel billet"), msg("billet stack"), msg("pattern steel")],
      perk: { kind: "speed", machines: ["bloomery", "forge"], text: msg("Bloomery and Forge work faster") },
    },
    {
      id: "ironware",
      line: "parts",
      value: 1.5,
      names: [msg("nail"), msg("chisel"), msg("knife"), msg("axe head"), msg("saw"), msg("plough"), msg("anvil")],
      perk: { kind: "speed", machines: ["bridgeworks"], text: msg("Bridge works work faster") },
    },
    {
      id: "rollers",
      line: "transport",
      value: 1.5,
      names: [msg("peg"), msg("roller"), msg("pulley"), msg("pulley block"), msg("windlass"), msg("capstan"), msg("geared hoist")],
      perk: { kind: "speed", machines: ["belt"], text: msg("Belts run faster") },
    },
  ],
  recipes: [
    // A chain without a spawner of its own starts from level 1 items by hand.
    { a: "iron:1", b: "ash:1", out: "steel:0" },
    { a: "steel:1", b: "timber:1", out: "ironware:0" },
    { a: "wheel:1", b: "timber:1", out: "rollers:0" },
    { a: "cheese:2", b: "pottery:3", out: "cheese:3" },
    // Plans: Bronze's top items and an item of this era.
    { a: "oak:6", b: "timber:3", out: "plan:pineforest" },
    { a: "arms:6", b: "iron:3", out: "plan:ironmine" },
    { a: "wheel:6", b: "cheese:3", out: "plan:herd" },
  ],
  blueprints: [
    { id: "pineforest", name: msg("Pine forest plan") },
    { id: "ironmine", name: msg("Iron mine plan") },
    { id: "herd", name: msg("Herd plan") },
  ],
  spawners: [
    { id: "pinewood", name: msg("Pinewood"), spawns: [{ item: "timber:0", weight: 1 }], stock: 8, refill: 3, made: { a: "timber:5", b: "timber:4" } },
    { id: "cattle", name: msg("Cattle farm"), spawns: [{ item: "cheese:0", weight: 1 }], stock: 8, refill: 3, made: { a: "cheese:5", b: "cheese:4" } },
    // Bog ore with charcoal from the pit's fires: the Bloomery takes both straight from it.
    {
      id: "orepit",
      name: msg("Ore pit"),
      spawns: [{ item: "iron:0", weight: 60 }, { item: "ash:0", weight: 40 }],
      stock: 8,
      refill: 3,
      made: { a: "iron:5", b: "iron:4" },
    },
    {
      id: "pineforest",
      name: msg("Pine forest"),
      spawns: [{ item: "timber:0", weight: 85 }, { item: "timber:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:pinewood", b: "plan:pineforest" },
    },
    {
      id: "ironmine",
      name: msg("Iron mine"),
      spawns: [{ item: "iron:0", weight: 85 }, { item: "iron:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:orepit", b: "plan:ironmine" },
    },
    {
      id: "herd",
      name: msg("Herd"),
      spawns: [{ item: "cheese:0", weight: 85 }, { item: "cheese:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:cattle", b: "plan:herd" },
    },
  ],
  machines: [
    // The era's new mechanic: made for one item by dropping it on it, two of the level
    // below in, that item out. A Bronze furnace with an iron bar.
    { id: "forge", name: msg("Forge"), inputs: [], makes: "level", time: 4, energy: 2, price: 0, made: { a: "machine:furnace", b: "steel:2" } },
    // Steel's machine: bog ore and charcoal make iron filings. A camp with an ore cake.
    {
      id: "bloomery",
      name: msg("Bloomery"),
      inputs: [{ item: "iron:0", count: 1 }, { item: "ash:0", count: 1 }],
      output: "steel:0",
      time: 2,
      energy: 1,
      price: 0,
      made: { a: "machine:camp", b: "iron:3" },
    },
    // Machines for Bronze's chains, which it merged by hand from level 1 items.
    // Arms: bronze drops and twigs make awls. A camp with an iron rod.
    {
      id: "smithy",
      name: msg("Smithy"),
      inputs: [{ item: "bronze:0", count: 1 }, { item: "wood:0", count: 1 }],
      output: "arms:0",
      time: 2,
      energy: 1,
      price: 0,
      made: { a: "machine:camp", b: "steel:1" },
    },
    // Wheels: acorns and awls make wheel discs. A camp with a timber beam.
    {
      id: "wheelwright",
      name: msg("Wheelwright"),
      inputs: [{ item: "oak:0", count: 1 }, { item: "arms:0", count: 1 }],
      output: "wheel:0",
      time: 2,
      energy: 1,
      price: 0,
      made: { a: "machine:camp", b: "timber:4" },
    },
    // Cut stone: pebbles and awls make stone chips. A camp with a chisel.
    {
      id: "mason",
      name: msg("Mason's lodge"),
      inputs: [{ item: "stone:0", count: 1 }, { item: "arms:0", count: 1 }],
      output: "cutstone:0",
      time: 2,
      energy: 1,
      price: 0,
      made: { a: "machine:camp", b: "ironware:1" },
    },
    // The goal: the First Bridge stands after 20 runs in a row. A Forge with a windlass.
    {
      id: "bridgeworks",
      name: msg("Bridge works"),
      inputs: [{ item: "steel:0", count: 1 }, { item: "timber:2", count: 1 }, { item: "cutstone:1", count: 1 }],
      goal: { runs: 20, wait: 15, item: msg("First Bridge") },
      time: 8,
      energy: 4,
      price: 0,
      made: { a: "machine:forge", b: "rollers:4" },
    },
    // The era's new logistics: a belt carries items tile by tile. Bought, like paving.
    {
      id: "belt",
      name: msg("Belt"),
      inputs: [],
      belt: true,
      time: 0.5,
      price: 4,
      unlock: "rollers:2",
      items: [{ item: "timber:1", count: 1 }],
    },
  ],
  // Cheese joins the food that fuels camps: a Cattle farm beside a camp gives
  // about 100 energy a minute, enough for two machines of this era.
  fuel: [{ chain: "cheese", energy: 5 }],
  // A warehouse holds four storehouses' worth. A storehouse with an axe head.
  containers: [{ id: "warehouse", name: msg("Warehouse"), price: 0, capacity: 64, upgrades: 0, upgradePrice: 0, made: { a: "container:storehouse", b: "ironware:3" } }],
  // Machines from now on stand on paving, bought tile by tile once a sett has been made.
  foundation: { name: msg("Stone paving"), price: 4, unlock: "cutstone:2" },
  start: ["pinewood", "cattle", "orepit"],
  goal: "goal:bridgeworks",
};
