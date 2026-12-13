// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 4, Iron: heavy machines and chains. The First Column becomes the
// Stone yard, whose cut stone lays stone paving, one sett per tile; every
// Iron machine is 2 × 2 or larger and stands on it. The Bloomery (its plan
// from ore and charcoal) makes steel, which only it can make; the Forge
// works steel and timber into ironware. The goal is the Bridge works, a
// 3 × 3 machine that builds the First Bridge from a steady supply of
// steel, timber and cut stone: it counts its runs in a row, and a long
// wait for an input starts the count over. New logistics: belts, which
// carry items tile by tile and need no energy and no foundation.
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
      names: [msg("wood chips"), msg("split log"), msg("pine log"), msg("squared log"), msg("timber beam"), msg("beam stack"), msg("timber frame")],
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
      names: [msg("milk drop"), msg("milk pail"), msg("curds"), msg("soft cheese"), msg("cheese wheel"), msg("cheese stack"), msg("cheese cellar")],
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
      perk: { kind: "speed", machines: ["logger", "bridgeworks"], text: msg("Logger and Bridge works work faster") },
    },
    {
      id: "rollers",
      line: "transport",
      value: 1.5,
      names: [msg("peg"), msg("roller"), msg("pulley"), msg("pulley block"), msg("windlass"), msg("treadwheel"), msg("crane")],
      perk: { kind: "speed", machines: ["belt"], text: msg("Belts run faster") },
    },
  ],
  recipes: [
    // There is no hand recipe for steel: it comes from the Bloomery.
    { a: "steel:1", b: "timber:1", out: "ironware:0" },
    { a: "wheel:0", b: "timber:1", out: "rollers:0" },
    { a: "cheese:2", b: "pottery:3", out: "cheese:3" },
    // Machine plans: the Bloomery from ore and charcoal, the goal from ironware and rollers.
    { a: "iron:3", b: "ash:3", out: "machine:bloomery" },
    { a: "ironware:3", b: "rollers:3", out: "machine:bridgeworks" },
    { a: "timber:3", b: "oak:3", out: "spawner:pineforest" },
    { a: "iron:3", b: "ironware:1", out: "spawner:ironmine" },
    { a: "cheese:3", b: "timber:2", out: "spawner:herd" },
  ],
  spawners: [
    { id: "pinewood", name: msg("Pinewood"), spawns: [{ item: "timber:0", weight: 1 }], stock: 8, refill: 3 },
    { id: "cattle", name: msg("Cattle farm"), spawns: [{ item: "cheese:0", weight: 1 }], stock: 8, refill: 3 },
    // Ore with charcoal from the pit's fires: the Bloomery takes both straight from it.
    { id: "orepit", name: msg("Ore pit"), spawns: [{ item: "iron:0", weight: 50 }, { item: "iron:1", weight: 15 }, { item: "ash:1", weight: 35 }], stock: 8, refill: 3 },
    // From the First Column: cut stone for paving and for the Bridge works.
    { id: "stoneyard", name: msg("Stone yard"), spawns: [{ item: "cutstone:1", weight: 1 }], stock: 10, refill: 2 },
    { id: "pineforest", name: msg("Pine forest"), plan: msg("Pine forest plan"), spawns: [{ item: "timber:0", weight: 60 }, { item: "timber:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "ironmine", name: msg("Iron mine"), plan: msg("Iron mine plan"), spawns: [{ item: "iron:1", weight: 60 }, { item: "iron:2", weight: 40 }], stock: 10, refill: 2 },
    { id: "herd", name: msg("Herd"), plan: msg("Herd plan"), spawns: [{ item: "cheese:0", weight: 60 }, { item: "cheese:1", weight: 40 }], stock: 10, refill: 2 },
  ],
  machines: [
    // Ore and charcoal make iron filings, faster than one Ore pit feeds it.
    {
      id: "bloomery",
      name: msg("Bloomery"),
      plan: msg("Bloomery plan"),
      inputs: [{ item: "iron:1", count: 1 }, { item: "ash:1", count: 1 }],
      output: "steel:0",
      time: 4,
      energy: 2,
      price: 150,
      size: 2,
      items: [{ item: "bronze:3", count: 1 }],
    },
    {
      id: "forge",
      name: msg("Forge"),
      inputs: [{ item: "steel:1", count: 1 }, { item: "timber:2", count: 1 }],
      output: "ironware:2",
      time: 6,
      energy: 4,
      price: 200,
      size: 2,
      items: [{ item: "arms:3", count: 1 }],
    },
    { id: "logger", name: msg("Logger"), inputs: [], output: "timber:2", time: 8, energy: 8, price: 80, size: 2, items: [{ item: "arms:2", count: 1 }] },
    // The goal: the First Bridge stands after 20 runs in a row, each input from its own line.
    {
      id: "bridgeworks",
      name: msg("Bridge works"),
      plan: msg("Bridge works plan"),
      inputs: [{ item: "steel:0", count: 1 }, { item: "timber:2", count: 1 }, { item: "cutstone:1", count: 1 }],
      goal: { runs: 20, wait: 15, item: msg("First Bridge") },
      time: 8,
      energy: 4,
      price: 400,
      size: 3,
      items: [{ item: "ironware:4", count: 1 }],
    },
    // The era's new logistics: a belt carries items tile by tile.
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
  // A warehouse holds four storehouses' worth.
  containers: [
    {
      id: "warehouse",
      name: msg("Warehouse"),
      price: 80,
      capacity: 64,
      size: 2,
      upgrades: 3,
      upgradePrice: 120,
      items: [{ item: "ironware:2", count: 1 }],
      upgradeItems: [[{ item: "ironware:3", count: 1 }], [{ item: "ironware:4", count: 1 }], [{ item: "ironware:5", count: 1 }]],
    },
  ],
  // Machines from now on stand on paving, one sett per tile.
  foundation: { name: msg("Stone paving"), item: "cutstone:2" },
  start: ["pinewood", "cattle", "orepit"],
  fromGoal: "stoneyard",
  goal: "goal:bridgeworks",
};
