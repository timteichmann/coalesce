// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 2, Fire & Clay: energy, before any machine. The First Flame becomes
// the Hearth; clay, water, grain and fire lead to pottery, bread and the
// First Copper. A camp (its plan from fire and clay) takes in food from
// next to it, and while it has energy every spawner touching it refills
// twice as fast: the player learns that energy comes from a fed camp and
// reaches only what touches it. The goal is the plan of the first
// machine, the Furnace, which opens the Bronze Age. Malachite from the
// Green hill stays the Furnace's copper ore there. Currency: tokens.
// Chains that start from recipes are worth half as much again.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const FIRE_CLAY: EraDef = {
  id: "fire",
  name: msg("Fire & Clay"),
  currency: msg("tokens"),
  baseValue: 1,
  chains: [
    {
      id: "clay",
      line: "ceramics",
      names: [msg("mud"), msg("clay lump"), msg("clay ball"), msg("clay coil"), msg("clay slab"), msg("clay heap"), msg("clay trough")],
      perk: { kind: "land", text: msg("Land costs less") },
    },
    {
      id: "water",
      line: "water",
      names: [msg("drop"), msg("splash"), msg("puddle"), msg("water skin"), msg("water trough"), msg("stone basin"), msg("sacred basin")],
      perk: { kind: "refill", spawners: ["riverbank", "well"], text: msg("Riverbank and Well refill faster") },
    },
    {
      id: "ash",
      line: "fuel",
      names: [msg("ash"), msg("cinder"), msg("charcoal"), msg("charcoal heap"), msg("charcoal sack"), msg("charcoal basket"), msg("ever-ember")],
      perk: { kind: "fuel", text: msg("Fuel gives more energy") },
    },
    {
      id: "grain",
      names: [msg("seed"), msg("ear"), msg("sheaf"), msg("stook"), msg("grain sack"), msg("grain bin"), msg("golden sheaf")],
      perk: { kind: "refill", spawners: ["wildgrass", "field"], text: msg("Wild grass and Field refill faster") },
    },
    {
      id: "pottery",
      line: "ceramics",
      value: 1.5,
      names: [msg("pinch pot"), msg("bowl"), msg("jug"), msg("jar"), msg("amphora"), msg("jar rack"), msg("great urn")],
      perk: { kind: "capacity", text: msg("Containers hold more") },
    },
    {
      id: "bread",
      line: "food",
      value: 1.5,
      names: [msg("flour"), msg("dough"), msg("flatbread"), msg("loaf"), msg("bread basket"), msg("bread board"), msg("feast bread")],
      perk: { kind: "store", text: msg("Camps hold more energy") },
    },
    {
      id: "ore",
      value: 1.5,
      names: [msg("malachite"), msg("green stone"), msg("crushed ore"), msg("ore basket"), msg("smelt charge"), msg("crucible"), msg("First Copper")],
      perk: { kind: "refill", spawners: ["greenhill", "coppermine", "claypit"], text: msg("Green hill, Copper mine and Clay pit refill faster") },
    },
  ],
  recipes: [
    { a: "clay:1", b: "water:0", out: "pottery:0" },
    { a: "grain:1", b: "stone:1", out: "bread:0" },
    { a: "bread:0", b: "water:1", out: "bread:1" },
    { a: "bread:1", b: "ash:1", out: "bread:2" },
    { a: "ore:2", b: "ash:2", out: "ore:4" },
    { a: "ore:4", b: "pottery:3", out: "ore:5" },
    // A camp: embers banked in a clay ring.
    { a: "fire:3", b: "clay:2", out: "machine:camp" },
    // The goal: copper and a crucible make the plan of the first machine.
    { a: "ore:6", b: "pottery:5", out: "machine:furnace" },
    { a: "clay:6", b: "fire:2", out: "spawner:claypit" },
    { a: "water:6", b: "pottery:1", out: "spawner:well" },
    { a: "grain:6", b: "wood:3", out: "spawner:field" },
    { a: "stone:4", b: "ash:2", out: "spawner:greenhill" },
  ],
  spawners: [
    {
      id: "hearth",
      name: msg("Hearth"),
      spawns: [{ item: "fire:0", weight: 45 }, { item: "ash:0", weight: 45 }, { item: "clay:0", weight: 10 }],
      stock: 8,
      refill: 3,
      // Two First Flames, the Stone Age's goal.
      made: { a: "fire:6", b: "fire:6" },
    },
    { id: "riverbank", name: msg("Riverbank"), spawns: [{ item: "clay:0", weight: 60 }, { item: "water:0", weight: 40 }], stock: 8, refill: 3 },
    { id: "wildgrass", name: msg("Wild grass"), spawns: [{ item: "grain:0", weight: 1 }], stock: 8, refill: 3 },
    { id: "claypit", name: msg("Clay pit"), plan: msg("Clay pit plan"), spawns: [{ item: "clay:0", weight: 60 }, { item: "clay:1", weight: 40 }], stock: 10, refill: 2, price: 86 },
    { id: "well", name: msg("Well"), plan: msg("Well plan"), spawns: [{ item: "water:0", weight: 60 }, { item: "water:1", weight: 40 }], stock: 10, refill: 2, price: 11 },
    { id: "field", name: msg("Field"), plan: msg("Field plan"), spawns: [{ item: "grain:0", weight: 60 }, { item: "grain:1", weight: 40 }], stock: 10, refill: 2, price: 12 },
    { id: "greenhill", name: msg("Green hill"), plan: msg("Green hill plan"), spawns: [{ item: "ore:0", weight: 1 }], stock: 8, refill: 4 },
  ],
  machines: [
    // The camp, the energy store of this era: it takes in food (fuel) from next to it,
    // and while it has energy every spawner touching it refills twice as fast, one
    // energy per item, but for one dropping food. A minute's worth for two machines.
    // The plan pays for the first; more cost tokens. [proposal: numbers]
    { id: "camp", name: msg("Camp"), plan: msg("Camp plan"), inputs: [], store: { capacity: 60, boost: 1 }, price: 15 },
  ],
  // Fuel: food for camps, energy of level 0, doubling per level. [proposal: numbers]
  fuel: [
    { chain: "berries", energy: 4 },
    { chain: "bread", energy: 8 },
  ],
  containers: [
    {
      id: "jar",
      name: msg("Storage jar"),
      price: 20,
      capacity: 8,
      upgrades: 3,
      upgradePrice: 30,
      items: [{ item: "pottery:3", count: 1 }],
      upgradeItems: [[{ item: "pottery:4", count: 1 }], [{ item: "pottery:5", count: 1 }], [{ item: "pottery:6", count: 1 }]],
    },
  ],
  start: ["riverbank", "wildgrass"],
  goal: "plan:furnace",
};
