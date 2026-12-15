// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 2, Fire & Clay: energy, before any machine. Two First Flames make
// the Hearth, so fire is easy now. The Riverbank gives clay, water and
// tin; malachite is washed from cobbles by hand, and malachite with tin
// sand makes bronze, merged up by hand to the great bell, the goal. A camp
// (a log on a campfire) takes in food from next to it, and while it has
// energy every spawner touching it refills twice as fast: the player
// learns that energy comes from a fed camp and reaches only what touches
// it. Grain is the better food: building up to the Field raises the
// energy a camp gets. A clay heap and a clay slab make another Riverbank,
// the same of grain another Wild grass. Plans, each a Stone Age top item
// with an item of this era, turn them into a spawner of one item: the Clay
// pit, the Well, the Tin river and the Field; and a Scree slope into the
// Green hill, whose malachite and the Tin river's tin a Bronze furnace
// between them turns into bronze on its own in the next era. Two great urns make a
// Storage jar. Currency: tokens. Chains that start
// from recipes are worth half as much again.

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
      // Grain to bread: the food of camps, better than berries.
      id: "grain",
      line: "food",
      names: [msg("seed"), msg("ear"), msg("sheaf"), msg("grain sack"), msg("bread basket"), msg("bread board"), msg("feast bread")],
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
      id: "tin",
      names: [msg("tin sand"), msg("tin pebble"), msg("cassiterite"), msg("tin lump"), msg("tin bar"), msg("tin ingots"), msg("tin trove")],
      perk: { kind: "refill", spawners: ["tinriver"], text: msg("Tin river refills faster") },
    },
    {
      // Copper, from malachite washed out of cobbles.
      id: "ore",
      value: 1.5,
      names: [msg("malachite"), msg("green stone"), msg("crushed ore"), msg("ore basket"), msg("smelt charge"), msg("crucible"), msg("First Copper")],
      perk: { kind: "refill", spawners: ["greenhill"], text: msg("Green hill refills faster") },
    },
    {
      id: "bronze",
      line: "metal",
      value: 1.5,
      names: [msg("bronze drop"), msg("bronze bead"), msg("bronze bar"), msg("bronze ingot"), msg("bronze sheet"), msg("bronze bell"), msg("great bell")],
      perk: { kind: "speed", machines: ["furnace"], text: msg("Furnace works faster") },
    },
  ],
  recipes: [
    // A chain without a spawner of its own starts from level 1 items by hand; a machine made
    // for it (the Bronze furnace) takes level 0 straight from spawners, so it halves the work.
    { a: "clay:1", b: "water:1", out: "pottery:0" },
    // Malachite, washed out of cobbles; green stone with tin pebbles makes bronze.
    { a: "stone:2", b: "water:1", out: "ore:0" },
    { a: "ore:1", b: "tin:1", out: "bronze:0" },
    { a: "ore:2", b: "ash:2", out: "ore:4" },
    { a: "ore:4", b: "pottery:3", out: "ore:5" },
    // Plans, dropped onto a Riverbank or Wild grass: a Stone Age top item and one of this era.
    // A flint spade, a windlass, a stone weir, nets against the birds.
    { a: "flint:6", b: "clay:3", out: "plan:claypit" },
    { a: "wood:6", b: "water:3", out: "plan:well" },
    { a: "stone:6", b: "tin:3", out: "plan:tinriver" },
    { a: "fibre:6", b: "grain:3", out: "plan:field" },
    // An offering for finding the green vein, with a basket of the ore.
    { a: "berries:6", b: "ore:3", out: "plan:greenhill" },
  ],
  blueprints: [
    { id: "claypit", name: msg("Clay pit plan") },
    { id: "well", name: msg("Well plan") },
    { id: "field", name: msg("Field plan") },
    { id: "tinriver", name: msg("Tin river plan") },
    { id: "greenhill", name: msg("Green hill plan") },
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
    {
      id: "riverbank",
      name: msg("Riverbank"),
      spawns: [{ item: "clay:0", weight: 34 }, { item: "water:0", weight: 33 }, { item: "tin:0", weight: 33 }],
      stock: 8,
      refill: 3,
      made: { a: "clay:5", b: "clay:4" },
    },
    { id: "wildgrass", name: msg("Wild grass"), spawns: [{ item: "grain:0", weight: 1 }], stock: 8, refill: 3, made: { a: "grain:5", b: "grain:4" } },
    {
      id: "claypit",
      name: msg("Clay pit"),
      spawns: [{ item: "clay:0", weight: 85 }, { item: "clay:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:riverbank", b: "plan:claypit" },
    },
    {
      id: "well",
      name: msg("Well"),
      spawns: [{ item: "water:0", weight: 85 }, { item: "water:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:riverbank", b: "plan:well" },
    },
    {
      id: "tinriver",
      name: msg("Tin river"),
      spawns: [{ item: "tin:0", weight: 85 }, { item: "tin:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:riverbank", b: "plan:tinriver" },
    },
    {
      id: "greenhill",
      name: msg("Green hill"),
      spawns: [{ item: "ore:0", weight: 85 }, { item: "ore:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:scree", b: "plan:greenhill" },
    },
    {
      id: "field",
      name: msg("Field"),
      spawns: [{ item: "grain:0", weight: 85 }, { item: "grain:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:wildgrass", b: "plan:field" },
    },
  ],
  machines: [
    // The camp, the energy store of this era: it takes in food (fuel) from next to it,
    // and while it has energy every spawner touching it refills twice as fast, one
    // energy per item, but for one dropping food. A log laid on a campfire.
    { id: "camp", name: msg("Camp"), inputs: [], store: { capacity: 60, boost: 1 }, price: 0, made: { a: "wood:4", b: "fire:4" } },
  ],
  // Fuel: food for camps, energy of level 0, doubling per level. [proposal: numbers]
  fuel: [
    { chain: "berries", energy: 4 },
    { chain: "grain", energy: 6 },
  ],
  containers: [
    {
      id: "jar",
      name: msg("Storage jar"),
      price: 0,
      capacity: 8,
      upgrades: 0,
      upgradePrice: 0,
      made: { a: "pottery:6", b: "pottery:6" },
    },
  ],
  start: ["riverbank", "wildgrass"],
  goal: "bronze:6",
};
