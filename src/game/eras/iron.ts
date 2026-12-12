// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 4, Iron: the bloom of the Bronze Age is worked into steel, steel into
// ironware, and ironware cuts stone, leather and timber. Currency: bars.
// The First Iron becomes an Ore pit. Every chain but amber carries a line
// on from an older era: iron into steel, arms into ironware, oak into
// timber and leather, hide into leather, stone into cut stone, wheels into
// rollers, tablets into runes. Its machines stand on stone paving, one sett
// per tile. New logistics: belts, which carry items tile by tile, need no
// energy and no foundation.
// Chains that start from recipes are worth half as much again. Numbers are
// proposals, to be tuned with the pacing simulator.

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
      perk: { kind: "speed", machines: ["logger", "oredigger", "mason"], text: msg("Logger, Ore digger and Mason work faster") },
    },
    {
      id: "leather",
      line: "textile",
      value: 1.5,
      names: [msg("leather scrap"), msg("strap"), msg("leather sheet"), msg("boot"), msg("jerkin"), msg("saddle"), msg("harness")],
      perk: { kind: "refill", spawners: ["cattle", "herd"], text: msg("Cattle farm and Herd refill faster") },
    },
    {
      id: "cutstone",
      line: "building",
      value: 1.5,
      names: [msg("stone chip"), msg("cobble"), msg("sett"), msg("cut block"), msg("ashlar"), msg("column drum"), msg("First Column")],
      perk: { kind: "build", text: msg("Machines cost less") },
    },
    {
      id: "rollers",
      line: "transport",
      value: 1.5,
      names: [msg("peg"), msg("roller"), msg("pulley"), msg("pulley block"), msg("windlass"), msg("treadwheel"), msg("crane")],
      perk: { kind: "speed", machines: ["belt"], text: msg("Belts run faster") },
    },
    {
      id: "runes",
      line: "knowledge",
      value: 1.5,
      names: [msg("tally stick"), msg("rune stick"), msg("rune tablet"), msg("rune stone"), msg("picture stone"), msg("rune circle"), msg("standing stones")],
      perk: { kind: "buffer", text: msg("Machines hold inputs for more runs") },
    },
    {
      id: "amber",
      names: [msg("amber chip"), msg("amber drop"), msg("amber bead"), msg("amber string"), msg("amber necklace"), msg("amber hoard"), msg("amber idol")],
      perk: { kind: "sell", text: msg("Iron Age items sell for more") },
    },
  ],
  recipes: [
    // Where each chain starts.
    { a: "iron:1", b: "ash:1", out: "steel:0" },
    { a: "steel:0", b: "timber:0", out: "ironware:0" },
    { a: "hide:3", b: "oak:1", out: "leather:0" },
    { a: "stone:2", b: "ironware:0", out: "cutstone:0" },
    { a: "wheel:0", b: "timber:1", out: "rollers:0" },
    { a: "timber:1", b: "ironware:0", out: "runes:0" },
    // Links from older chains further up.
    { a: "iron:4", b: "ash:3", out: "steel:3" },
    { a: "arms:3", b: "steel:1", out: "ironware:3" },
    { a: "leather:2", b: "flax:3", out: "leather:3" },
    { a: "tablets:3", b: "ironware:1", out: "runes:3" },
    { a: "cheese:2", b: "pottery:3", out: "cheese:3" },
    // Plans.
    { a: "timber:2", b: "ironware:3", out: "spawner:pineforest" },
    { a: "cheese:2", b: "leather:1", out: "spawner:herd" },
    { a: "iron:3", b: "ironware:2", out: "spawner:ironmine" },
    { a: "stone:4", b: "ironware:4", out: "spawner:stoneyard" },
    { a: "amber:2", b: "leather:1", out: "spawner:ambershore" },
  ],
  spawners: [
    { id: "pinewood", name: msg("Pinewood"), spawns: [{ item: "timber:0", weight: 75 }, { item: "amber:0", weight: 25 }], stock: 8, refill: 3 },
    { id: "cattle", name: msg("Cattle farm"), spawns: [{ item: "cheese:0", weight: 70 }, { item: "hide:0", weight: 30 }], stock: 8, refill: 3 },
    // Ore with charcoal from the pit's fires: steel needs both. It feeds the
    // era's first chain: a workbench merging ore beside it and a Bloomery
    // taking ore and charcoal, around one camp.
    { id: "orepit", name: msg("Ore pit"), spawns: [{ item: "iron:0", weight: 50 }, { item: "iron:1", weight: 15 }, { item: "ash:1", weight: 35 }], stock: 8, refill: 3 },
    { id: "pineforest", name: msg("Pine forest"), plan: msg("Pine forest plan"), spawns: [{ item: "timber:0", weight: 60 }, { item: "timber:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "herd", name: msg("Herd"), plan: msg("Herd plan"), spawns: [{ item: "cheese:0", weight: 60 }, { item: "cheese:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "ironmine", name: msg("Iron mine"), plan: msg("Iron mine plan"), spawns: [{ item: "iron:1", weight: 60 }, { item: "iron:2", weight: 40 }], stock: 10, refill: 2 },
    { id: "stoneyard", name: msg("Stone yard"), plan: msg("Stone yard plan"), spawns: [{ item: "cutstone:0", weight: 60 }, { item: "cutstone:1", weight: 40 }], stock: 8, refill: 3 },
    { id: "ambershore", name: msg("Amber shore"), plan: msg("Amber shore plan"), spawns: [{ item: "amber:0", weight: 60 }, { item: "amber:1", weight: 40 }], stock: 8, refill: 4 },
  ],
  machines: [
    // Producers: level 2 at about a player's pace from a spawner.
    { id: "logger", name: msg("Logger"), inputs: [], output: "timber:2", time: 8, energy: 8, price: 50, items: [{ item: "ironware:1", count: 1 }] },
    { id: "oredigger", name: msg("Ore digger"), inputs: [], output: "iron:2", time: 8, energy: 8, price: 50, items: [{ item: "ironware:2", count: 1 }] },
    // Ore and charcoal make a bloom worked into an iron bar: twice what the
    // hand recipe gives, at about the pace one Ore pit feeds it.
    {
      id: "bloomery",
      name: msg("Bloomery"),
      inputs: [{ item: "iron:1", count: 1 }, { item: "ash:1", count: 1 }],
      output: "steel:1",
      time: 8,
      energy: 4,
      price: 150,
      size: 2,
      items: [{ item: "bronze:3", count: 1 }],
    },
    {
      id: "forge",
      name: msg("Forge"),
      inputs: [{ item: "steel:1", count: 1 }, { item: "timber:2", count: 1 }],
      output: "ironware:2",
      time: 4,
      energy: 4,
      price: 200,
      size: 2,
      items: [{ item: "bronze:4", count: 1 }],
    },
    {
      id: "sawmill",
      name: msg("Sawmill"),
      inputs: [{ item: "oak:2", count: 1 }],
      output: "timber:3",
      time: 3,
      energy: 3,
      price: 120,
      size: 2,
      items: [{ item: "ironware:4", count: 1 }],
    },
    // Hide steeped in oak bark.
    {
      id: "tannery",
      name: msg("Tannery"),
      inputs: [{ item: "hide:2", count: 1 }, { item: "oak:1", count: 1 }],
      output: "leather:1",
      time: 3,
      energy: 3,
      price: 120,
      size: 2,
      items: [{ item: "pottery:4", count: 1 }],
    },
    {
      id: "mason",
      name: msg("Mason"),
      inputs: [{ item: "stone:3", count: 1 }, { item: "ironware:1", count: 1 }],
      output: "cutstone:2",
      time: 3,
      energy: 3,
      price: 150,
      size: 2,
      items: [{ item: "ironware:3", count: 1 }],
    },
    // Curds pressed in a linen cloth, in a copper cauldron.
    {
      id: "cheesevat",
      name: msg("Cheese vat"),
      inputs: [{ item: "cheese:1", count: 1 }, { item: "flax:2", count: 1 }],
      output: "cheese:3",
      time: 3,
      energy: 3,
      price: 80,
      items: [{ item: "copper:4", count: 1 }],
    },
    {
      id: "millwright",
      name: msg("Millwright"),
      inputs: [{ item: "wheel:1", count: 1 }, { item: "timber:2", count: 1 }],
      output: "rollers:2",
      time: 4,
      energy: 4,
      price: 150,
      size: 2,
      items: [{ item: "tin:4", count: 1 }],
    },
    {
      id: "carver",
      name: msg("Rune carver"),
      inputs: [{ item: "timber:1", count: 1 }, { item: "ironware:0", count: 1 }],
      output: "runes:1",
      time: 1.5,
      energy: 2,
      price: 50,
      items: [{ item: "tablets:4", count: 1 }],
    },
    // The era's new logistics: a belt carries items tile by tile; one costs a strap.
    {
      id: "belt",
      name: msg("Belt"),
      inputs: [],
      belt: true,
      time: 0.5,
      price: 4,
      unlock: "rollers:2",
      items: [{ item: "leather:1", count: 1 }],
    },
  ],
  // Cheese joins the food that fuels camps.
  fuel: [{ chain: "cheese", energy: 14 }],
  // A warehouse holds twice a storehouse.
  containers: [
    {
      id: "warehouse",
      name: msg("Warehouse"),
      price: 80,
      capacity: 64,
      size: 2,
      upgrades: 3,
      upgradePrice: 120,
      items: [{ item: "runes:3", count: 1 }],
      upgradeItems: [[{ item: "runes:4", count: 1 }], [{ item: "runes:5", count: 1 }], [{ item: "runes:6", count: 1 }]],
    },
  ],
  // Machines from now on stand on paving, one sett per tile.
  foundation: { name: msg("Stone paving"), item: "cutstone:2" },
  start: ["pinewood", "cattle"],
  fromGoal: "orepit",
  goal: "cutstone:6",
};
