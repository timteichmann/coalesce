// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 3, Bronze: copper and tin make bronze, bronze makes tools, wheels
// and at last the First Iron. Currency: rings. The First Copper becomes the
// Smelter. New logistics: the Furnace, the first machine with three inputs
// (copper + tin + charcoal), and carts that drive items from a container to
// a structure a few tiles ahead. Machines stand on oak planks (one per
// tile of footprint, as their foundation); land is paid in clay tablets.
// Chains that start from recipes are worth half as much again. Numbers are
// proposals, to be tuned with the pacing simulator.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

const OAK = "oak:3";

export const BRONZE: EraDef = {
  id: "bronze",
  name: msg("Bronze Age"),
  currency: msg("rings"),
  baseValue: 1,
  chains: [
    {
      id: "copper",
      names: [msg("copper bead"), msg("copper nugget"), msg("copper lump"), msg("copper bar"), msg("oxhide ingot"), msg("ingot stack"), msg("copper hoard")],
      perk: { kind: "refill", spawners: ["smelter", "coppermine"], text: msg("Smelter and Copper mine refill faster") },
    },
    {
      id: "tin",
      names: [msg("tin sand"), msg("tin pebble"), msg("cassiterite"), msg("tin lump"), msg("tin bar"), msg("tin ingots"), msg("tin trove")],
      perk: { kind: "refill", spawners: ["tinstream", "tinmine"], text: msg("Tin stream and Tin mine refill faster") },
    },
    {
      id: "oak",
      names: [msg("acorn"), msg("oak twig"), msg("oak bough"), msg("oak plank"), msg("oak beam"), msg("beam stack"), msg("sacred oak")],
      perk: { kind: "refill", spawners: ["oakwood", "oakgrove"], text: msg("Oak wood and Oak grove refill faster") },
    },
    {
      id: "flax",
      names: [msg("flax"), msg("flax bundle"), msg("flax sheaf"), msg("linen thread"), msg("linen"), msg("linen bolt"), msg("sail")],
      perk: { kind: "refill", spawners: ["flaxfield", "terrace", "hives"], text: msg("Flax field, Olive terrace and Beehives refill faster") },
    },
    {
      id: "olive",
      names: [msg("olive"), msg("olive sprig"), msg("olive bowl"), msg("oil flask"), msg("oil jar"), msg("oil store"), msg("olive grove")],
      perk: { kind: "fuel", text: msg("Fuel gives more energy") },
    },
    {
      id: "honey",
      names: [msg("honey drop"), msg("honeycomb"), msg("comb pile"), msg("wax cake"), msg("candle"), msg("candle row"), msg("golden hive")],
      perk: { kind: "speed", machines: ["press", "loom", "scribe"], text: msg("Olive press, Loom and Scribe work faster") },
    },
    {
      id: "gold",
      names: [msg("gold dust"), msg("gold flake"), msg("gold nugget"), msg("gold ring"), msg("gold torque"), msg("gold mask"), msg("gold throne")],
      perk: { kind: "sell", text: msg("Bronze Age items sell for more") },
    },
    {
      id: "bronze",
      value: 1.5,
      names: [msg("bronze drop"), msg("bronze bead"), msg("bronze bar"), msg("bronze ingot"), msg("bronze sheet"), msg("bronze bell"), msg("great bell")],
      perk: { kind: "speed", machines: ["furnace", "caster"], text: msg("Furnace and Caster work faster") },
    },
    {
      id: "arms",
      value: 1.5,
      names: [msg("awl"), msg("sickle"), msg("hammer"), msg("axe"), msg("sword"), msg("shield"), msg("panoply")],
      perk: { kind: "speed", machines: ["copperminer", "forester", "tinwasher"], text: msg("Copper miner, Forester and Tin washer work faster") },
    },
    {
      id: "wheel",
      value: 1.5,
      names: [msg("wheel disc"), msg("spoked wheel"), msg("axle"), msg("handcart"), msg("cart"), msg("wagon"), msg("caravan")],
      perk: { kind: "speed", machines: ["cart"], text: msg("Carts drive faster") },
    },
    {
      id: "tablets",
      value: 1.5,
      names: [msg("clay tablet"), msg("sealed tablet"), msg("tablet stack"), msg("ledger"), msg("archive shelf"), msg("archive"), msg("great library")],
      perk: { kind: "store", text: msg("Camps hold more energy") },
    },
    {
      id: "iron",
      value: 1.5,
      names: [msg("bog ore"), msg("rust lump"), msg("roasted ore"), msg("ore cake"), msg("bloom"), msg("wrought bloom"), msg("First Iron")],
      perk: { kind: "refill", spawners: ["bog"], text: msg("Bog refills faster") },
    },
  ],
  recipes: [
    { a: "copper:1", b: "tin:1", out: "bronze:0" },
    { a: "bronze:0", b: "wood:1", out: "arms:0" },
    { a: "bronze:2", b: "wood:3", out: "arms:3" },
    { a: "bronze:3", b: "hide:3", out: "arms:4" },
    { a: "oak:3", b: "arms:0", out: "wheel:0" },
    { a: "wheel:2", b: "reed:3", out: "wheel:3" },
    { a: "clay:2", b: "reed:0", out: "tablets:0" },
    { a: "olive:2", b: "pottery:2", out: "olive:3" },
    { a: "honey:2", b: "pottery:1", out: "honey:3" },
    { a: "iron:1", b: "ash:2", out: "iron:2" },
    { a: "iron:3", b: "ash:3", out: "iron:4" },
    { a: "iron:4", b: "arms:2", out: "iron:5" },
    { a: "copper:2", b: "stone:3", out: "spawner:coppermine" },
    { a: "tin:3", b: "arms:2", out: "spawner:tinmine" },
    { a: "oak:3", b: "tools:0", out: "spawner:oakgrove" },
    { a: "flax:2", b: "arms:1", out: "spawner:flaxfield" },
    { a: "olive:1", b: "grain:4", out: "spawner:terrace" },
    { a: "honey:2", b: "reed:3", out: "spawner:hives" },
    { a: "gold:2", b: "pottery:1", out: "spawner:goldpan" },
    { a: "water:4", b: "arms:3", out: "spawner:bog" },
  ],
  spawners: [
    { id: "smelter", name: msg("Smelter"), spawns: [{ item: "copper:0", weight: 70 }, { item: "ash:0", weight: 30 }], stock: 8, refill: 3 },
    { id: "tinstream", name: msg("Tin stream"), spawns: [{ item: "tin:0", weight: 75 }, { item: "gold:0", weight: 25 }], stock: 8, refill: 3 },
    // Olives come from here too until the Olive terrace: its plan needs an olive sprig.
    {
      id: "oakwood",
      name: msg("Oak wood"),
      spawns: [{ item: "oak:0", weight: 40 }, { item: "flax:0", weight: 25 }, { item: "olive:0", weight: 20 }, { item: "honey:0", weight: 15 }],
      stock: 8,
      refill: 3,
    },
    { id: "coppermine", name: msg("Copper mine"), plan: msg("Copper mine plan"), spawns: [{ item: "copper:0", weight: 60 }, { item: "copper:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "tinmine", name: msg("Tin mine"), plan: msg("Tin mine plan"), spawns: [{ item: "tin:0", weight: 60 }, { item: "tin:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "oakgrove", name: msg("Oak grove"), plan: msg("Oak grove plan"), spawns: [{ item: "oak:0", weight: 60 }, { item: "oak:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "flaxfield", name: msg("Flax field"), plan: msg("Flax field plan"), spawns: [{ item: "flax:0", weight: 60 }, { item: "flax:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "terrace", name: msg("Olive terrace"), plan: msg("Olive terrace plan"), spawns: [{ item: "olive:0", weight: 1 }], stock: 8, refill: 3 },
    { id: "hives", name: msg("Beehives"), plan: msg("Beehives plan"), spawns: [{ item: "honey:0", weight: 60 }, { item: "honey:1", weight: 40 }], stock: 8, refill: 3 },
    { id: "goldpan", name: msg("Gold pan"), plan: msg("Gold pan plan"), spawns: [{ item: "gold:0", weight: 60 }, { item: "gold:1", weight: 40 }], stock: 8, refill: 4 },
    { id: "bog", name: msg("Bog"), plan: msg("Bog plan"), spawns: [{ item: "iron:0", weight: 1 }], stock: 8, refill: 4 },
  ],
  machines: [
    // Producers, like Fire & Clay's: level 2 at about a player's pace from a spawner.
    { id: "copperminer", name: msg("Copper miner"), inputs: [], output: "copper:2", time: 8, energy: 8, price: 40, items: [{ item: "arms:0", count: 1 }, { item: OAK, count: 1 }] },
    { id: "forester", name: msg("Forester"), inputs: [], output: "oak:2", time: 8, energy: 8, price: 40, items: [{ item: "arms:1", count: 1 }, { item: OAK, count: 1 }] },
    { id: "tinwasher", name: msg("Tin washer"), inputs: [], output: "tin:2", time: 8, energy: 8, price: 40, items: [{ item: "pottery:1", count: 1 }, { item: OAK, count: 1 }] },
    // The first machine with three inputs: copper + tin + fuel make bronze, a bead (two drops' worth) so the charcoal pays off.
    {
      id: "furnace",
      name: msg("Furnace"),
      inputs: [{ item: "copper:1", count: 1 }, { item: "tin:1", count: 1 }, { item: "ash:2", count: 1 }],
      output: "bronze:1",
      time: 3,
      energy: 3,
      price: 120,
      size: 2,
      items: [{ item: "brick:3", count: 1 }, { item: OAK, count: 4 }],
    },
    {
      id: "caster",
      name: msg("Caster"),
      inputs: [{ item: "bronze:2", count: 2 }],
      output: "bronze:3",
      time: 3,
      energy: 3,
      price: 160,
      size: 2,
      items: [{ item: "clay:4", count: 1 }, { item: OAK, count: 4 }],
    },
    {
      id: "smithy",
      name: msg("Smithy"),
      inputs: [{ item: "bronze:2", count: 1 }, { item: "wood:3", count: 1 }],
      output: "arms:3",
      time: 4,
      energy: 4,
      price: 200,
      size: 2,
      items: [{ item: "arms:2", count: 1 }, { item: OAK, count: 4 }],
    },
    {
      id: "wheelwright",
      name: msg("Wheelwright"),
      inputs: [{ item: "oak:3", count: 1 }, { item: "arms:0", count: 1 }],
      output: "wheel:0",
      time: 3,
      energy: 3,
      price: 100,
      size: 2,
      items: [{ item: "arms:1", count: 1 }, { item: OAK, count: 4 }],
    },
    {
      id: "scribe",
      name: msg("Scribe"),
      inputs: [{ item: "clay:2", count: 1 }, { item: "reed:0", count: 1 }],
      output: "tablets:0",
      time: 1.5,
      energy: 2,
      price: 40,
      items: [{ item: "reed:2", count: 1 }, { item: OAK, count: 1 }],
    },
    {
      id: "press",
      name: msg("Olive press"),
      inputs: [{ item: "olive:2", count: 1 }, { item: "pottery:2", count: 1 }],
      output: "olive:3",
      time: 3,
      energy: 3,
      price: 120,
      size: 2,
      items: [{ item: "stone:4", count: 1 }, { item: OAK, count: 4 }],
    },
    {
      id: "loom",
      name: msg("Loom"),
      inputs: [{ item: "flax:3", count: 2 }],
      output: "flax:4",
      time: 3,
      energy: 3,
      price: 120,
      size: 2,
      items: [{ item: "wood:3", count: 1 }, { item: OAK, count: 4 }],
    },
    {
      id: "roaster",
      name: msg("Roasting pit"),
      inputs: [{ item: "iron:1", count: 1 }, { item: "ash:2", count: 1 }],
      output: "iron:2",
      time: 3,
      energy: 3,
      price: 200,
      size: 2,
      items: [{ item: "arms:3", count: 1 }, { item: OAK, count: 4 }],
    },
    // The era's new logistics: a cart drives one item at a time from the container behind it to a structure ahead.
    {
      id: "cart",
      name: msg("Cart"),
      inputs: [],
      cart: { range: 6 },
      time: 0.5,
      energy: 1,
      price: 40,
      unlock: "wheel:3",
      items: [{ item: "wheel:3", count: 1 }, { item: OAK, count: 1 }],
    },
  ],
  // Food for camps: olives and honey join berries, herbs and bread.
  fuel: [
    { chain: "olive", energy: 10 },
    { chain: "honey", energy: 12 },
  ],
  // A storehouse holds four jars' worth on four tiles, and as a 2 × 2 it touches two machines that touch each other.
  containers: [
    {
      id: "storehouse",
      name: msg("Storehouse"),
      price: 60,
      capacity: 32,
      size: 2,
      upgrades: 3,
      upgradePrice: 90,
      items: [{ item: "tablets:3", count: 1 }],
      upgradeItems: [[{ item: "tablets:4", count: 1 }], [{ item: "tablets:5", count: 1 }], [{ item: "tablets:6", count: 1 }]],
    },
  ],
  // Land plots cost clay tablets from now on: the land's records.
  land: "tablets",
  start: ["tinstream", "oakwood"],
  fromGoal: "smelter",
  goal: "iron:6",
};
