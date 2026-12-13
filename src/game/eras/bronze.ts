// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 3, Bronze: the first machine. The Furnace plan from Fire & Clay
// builds the Furnace, and bronze comes only from it: copper and tin from
// the spawners touching it, energy from a camp touching it. Bronze makes
// arms, arms make cut stone and wheels, and the First Column opens the
// Iron Age. Every structure is still 1 × 1. Currency: rings.
// Copper and tin belong to this era only. Chains that start from recipes
// are worth half as much again. Numbers are proposals, to be tuned with
// the pacing simulator.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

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
      line: "wood",
      names: [msg("acorn"), msg("oak twig"), msg("oak bough"), msg("oak plank"), msg("oak beam"), msg("beam stack"), msg("sacred oak")],
      perk: { kind: "refill", spawners: ["oakwood", "oakgrove"], text: msg("Oak wood and Oak grove refill faster") },
    },
    {
      id: "bronze",
      line: "metal",
      value: 1.5,
      names: [msg("bronze drop"), msg("bronze bead"), msg("bronze bar"), msg("bronze ingot"), msg("bronze sheet"), msg("bronze bell"), msg("great bell")],
      perk: { kind: "speed", machines: ["furnace"], text: msg("Furnace works faster") },
    },
    {
      id: "arms",
      line: "parts",
      value: 1.5,
      names: [msg("awl"), msg("sickle"), msg("hammer"), msg("axe"), msg("sword"), msg("shield"), msg("panoply")],
      perk: { kind: "speed", machines: ["copperminer", "forester", "tinwasher"], text: msg("Copper miner, Forester and Tin washer work faster") },
    },
    {
      id: "cutstone",
      line: "building",
      value: 1.5,
      names: [msg("stone chip"), msg("cobble"), msg("sett"), msg("cut block"), msg("ashlar"), msg("First Column"), msg("colonnade")],
      perk: { kind: "build", text: msg("Machines cost less") },
    },
    {
      id: "wheel",
      line: "transport",
      value: 1.5,
      names: [msg("wheel disc"), msg("spoked wheel"), msg("axle"), msg("handcart"), msg("cart"), msg("wagon"), msg("caravan")],
      perk: { kind: "speed", machines: ["mason", "workbench"], text: msg("Mason and Workbench work faster") },
    },
  ],
  recipes: [
    // There is no hand recipe for bronze: it comes from the Furnace.
    { a: "bronze:1", b: "wood:2", out: "arms:0" },
    { a: "stone:2", b: "arms:0", out: "cutstone:0" },
    { a: "oak:3", b: "arms:0", out: "wheel:0" },
    { a: "copper:2", b: "clay:3", out: "spawner:coppermine" },
    { a: "tin:3", b: "pottery:2", out: "spawner:tinmine" },
    { a: "oak:3", b: "water:3", out: "spawner:oakgrove" },
  ],
  spawners: [
    // The Furnace takes its copper and tin straight from the spawners touching it.
    { id: "smelter", name: msg("Smelter"), spawns: [{ item: "copper:0", weight: 70 }, { item: "ash:0", weight: 30 }], stock: 8, refill: 3 },
    { id: "tinstream", name: msg("Tin stream"), spawns: [{ item: "tin:0", weight: 1 }], stock: 8, refill: 3 },
    { id: "oakwood", name: msg("Oak wood"), spawns: [{ item: "oak:0", weight: 1 }], stock: 8, refill: 3 },
    { id: "coppermine", name: msg("Copper mine"), plan: msg("Copper mine plan"), spawns: [{ item: "copper:0", weight: 60 }, { item: "copper:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "tinmine", name: msg("Tin mine"), plan: msg("Tin mine plan"), spawns: [{ item: "tin:0", weight: 60 }, { item: "tin:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "oakgrove", name: msg("Oak grove"), plan: msg("Oak grove plan"), spawns: [{ item: "oak:0", weight: 60 }, { item: "oak:1", weight: 40 }], stock: 10, refill: 2 },
  ],
  machines: [
    // The first machine, from its plan: copper and tin from the spawners touching it make
    // bronze drops; a workbench beside it can merge them on.
    {
      id: "furnace",
      name: msg("Furnace"),
      plan: msg("Furnace plan"),
      inputs: [{ item: "copper:0", count: 1 }, { item: "tin:0", count: 1 }],
      output: "bronze:0",
      time: 2,
      energy: 1,
      price: 60,
      items: [{ item: "arms:1", count: 1 }],
    },
    // Set to any merge made by hand; beside a spawner it merges the drops for the machine next to it.
    { id: "workbench", name: msg("Workbench"), inputs: [], workbench: true, time: 4, energy: 4, price: 20, items: [{ item: "bronze:2", count: 1 }] },
    // Producers: level 2 at about a player's pace from a spawner.
    { id: "copperminer", name: msg("Copper miner"), inputs: [], output: "copper:2", time: 8, energy: 8, price: 40, items: [{ item: "arms:0", count: 1 }] },
    { id: "tinwasher", name: msg("Tin washer"), inputs: [], output: "tin:2", time: 8, energy: 8, price: 40, items: [{ item: "pottery:1", count: 1 }] },
    { id: "forester", name: msg("Forester"), inputs: [], output: "oak:2", time: 8, energy: 8, price: 40, items: [{ item: "arms:1", count: 1 }] },
    {
      id: "mason",
      name: msg("Mason"),
      inputs: [{ item: "stone:3", count: 1 }, { item: "arms:1", count: 1 }],
      output: "cutstone:2",
      time: 4,
      energy: 4,
      price: 80,
      items: [{ item: "arms:2", count: 1 }],
    },
  ],
  containers: [
    {
      id: "storehouse",
      name: msg("Storehouse"),
      price: 40,
      capacity: 16,
      upgrades: 3,
      upgradePrice: 60,
      items: [{ item: "wheel:2", count: 1 }],
      upgradeItems: [[{ item: "wheel:3", count: 1 }], [{ item: "wheel:4", count: 1 }], [{ item: "wheel:5", count: 1 }]],
    },
  ],
  start: ["smelter", "tinstream", "oakwood"],
  // The goal one level short of the chain's top, so the era is shorter than Iron.
  goal: "cutstone:5",
};
