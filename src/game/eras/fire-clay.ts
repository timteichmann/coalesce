// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 2, Fire & Clay: the first machines. The First Flame becomes the
// Hearth; clay, water, grain and fire lead to pottery, bricks, bread and
// at last the First Copper. Currency: tokens. Chains that start from
// recipes are worth half as much again. Machines drop what they make next
// to them and take their inputs from next to them: an item lying there or
// a spawner there (the player may also carry inputs by hand). A workbench
// automates any merge already made, 4 × slower than a themed machine.
// Speeds aim at a person's hand pace (about 2.5 s a merge with fetching
// the pair): a workbench is a little slower at 4 s but needs no hands, a
// themed machine is 4 × faster. Producers drop level 2 or 3 (worth 4 or 8
// base items) at about the pace a player makes those from a spawner, so
// they save merges instead of adding them.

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
      names: [msg("mud"), msg("clay lump"), msg("clay ball"), msg("clay coil"), msg("clay slab"), msg("clay heap"), msg("clay bed")],
      perk: { kind: "speed", machines: ["dryingrack", "clayworker"], text: msg("Drying rack and Clay pit worker work faster") },
    },
    {
      id: "water",
      names: [msg("drop"), msg("splash"), msg("puddle"), msg("pool"), msg("pond"), msg("spring"), msg("sacred spring")],
      perk: { kind: "refill", spawners: ["riverbank", "well"], text: msg("Riverbank and Well refill faster") },
    },
    {
      id: "ash",
      names: [msg("ash"), msg("cinder"), msg("charcoal"), msg("charcoal heap"), msg("charcoal mound"), msg("charcoal stack"), msg("ever-ember")],
      perk: { kind: "speed", machines: ["clamp", "oven", "kiln"], text: msg("Charcoal clamp, Oven and Kiln work faster") },
    },
    {
      id: "reed",
      names: [msg("reed"), msg("reed bundle"), msg("mat"), msg("basket"), msg("reed boat"), msg("reed hut"), msg("reed island")],
      perk: { kind: "buffer", step: 0.5, text: msg("Machines hold more inputs") },
    },
    {
      id: "grain",
      names: [msg("seed"), msg("ear"), msg("sheaf"), msg("stook"), msg("field"), msg("terraces"), msg("golden valley")],
      perk: { kind: "refill", spawners: ["wildgrass", "field"], text: msg("Wild grass and Field refill faster") },
    },
    {
      id: "wool",
      names: [msg("wool tuft"), msg("fleece"), msg("yarn"), msg("thread spool"), msg("cloth"), msg("rug"), msg("tapestry")],
      perk: { kind: "build", text: msg("Machines cost less") },
    },
    {
      id: "herbs",
      names: [msg("herb leaf"), msg("sprig"), msg("herb bunch"), msg("herb garland"), msg("herb pouch"), msg("remedy"), msg("healer's chest")],
      perk: { kind: "refill", spawners: ["pasture", "saltflat", "greenhill"], text: msg("Pasture, Salt flat and Green hill refill faster") },
    },
    {
      id: "salt",
      names: [msg("salt grain"), msg("salt crust"), msg("salt cake"), msg("salt block"), msg("salt pan"), msg("salt store"), msg("salt road")],
      perk: { kind: "sell", text: msg("Fire & Clay items sell for more") },
    },
    {
      id: "pottery",
      value: 1.5,
      names: [msg("pinch pot"), msg("bowl"), msg("jug"), msg("jar"), msg("amphora"), msg("jar row"), msg("great urn")],
      perk: { kind: "capacity", text: msg("Containers hold more") },
    },
    {
      id: "brick",
      value: 1.5,
      names: [msg("mud brick"), msg("brick"), msg("brick row"), msg("wall"), msg("house"), msg("courtyard"), msg("walled town")],
      perk: { kind: "speed", machines: ["brickmould", "wheel", "crusher"], text: msg("Brick mould, Potter's wheel and Ore crusher work faster") },
    },
    {
      id: "bread",
      value: 1.5,
      names: [msg("flour"), msg("dough"), msg("flatbread"), msg("loaf"), msg("bread basket"), msg("oven batch"), msg("feast bread")],
      perk: { kind: "speed", machines: ["pebblepile", "twigpile", "ropewalk", "quern"], text: msg("Pebble pile, Twig pile, Rope walk and Quern work faster") },
    },
    {
      id: "figures",
      value: 1.5,
      names: [msg("clay figure"), msg("painted figure"), msg("idol"), msg("shrine"), msg("altar"), msg("temple"), msg("ziggurat")],
      perk: { kind: "double", text: msg("Machines may make two items") },
    },
    {
      id: "ore",
      value: 1.5,
      names: [msg("malachite"), msg("green stone"), msg("crushed ore"), msg("ore basket"), msg("smelt charge"), msg("crucible"), msg("First Copper")],
      perk: { kind: "refill", spawners: ["greenhill"], text: msg("Green hill refills faster") },
    },
  ],
  recipes: [
    { a: "clay:1", b: "water:0", out: "pottery:0" },
    { a: "clay:2", b: "reed:1", out: "brick:0" },
    { a: "grain:1", b: "stone:1", out: "bread:0" },
    { a: "bread:0", b: "water:1", out: "bread:1" },
    { a: "bread:1", b: "ash:1", out: "bread:2" },
    { a: "clay:1", b: "ochre:1", out: "figures:0" },
    { a: "figures:0", b: "ochre:2", out: "figures:1" },
    { a: "wool:1", b: "wood:1", out: "wool:2" },
    { a: "herbs:2", b: "pottery:1", out: "herbs:4" },
    { a: "ore:2", b: "ash:2", out: "ore:4" },
    { a: "ore:4", b: "pottery:3", out: "ore:5" },
    { a: "water:2", b: "salt:1", out: "salt:2" },
    { a: "clay:5", b: "tools:0", out: "spawner:claypit" },
    { a: "water:3", b: "pottery:1", out: "spawner:well" },
    { a: "grain:2", b: "tools:1", out: "spawner:field" },
    { a: "grain:2", b: "hide:3", out: "spawner:pasture" },
    { a: "water:4", b: "clay:4", out: "spawner:saltflat" },
    { a: "stone:4", b: "ash:2", out: "spawner:greenhill" },
  ],
  spawners: [
    {
      id: "hearth",
      name: msg("Hearth"),
      spawns: [{ item: "fire:0", weight: 45 }, { item: "ash:0", weight: 45 }, { item: "clay:0", weight: 10 }],
      stock: 8,
      refill: 3,
    },
    {
      id: "riverbank",
      name: msg("Riverbank"),
      spawns: [{ item: "clay:0", weight: 50 }, { item: "reed:0", weight: 30 }, { item: "water:0", weight: 20 }],
      stock: 8,
      refill: 3,
    },
    { id: "wildgrass", name: msg("Wild grass"), spawns: [{ item: "grain:0", weight: 1 }], stock: 8, refill: 3 },
    { id: "claypit", name: msg("Clay pit"), plan: msg("Clay pit plan"), spawns: [{ item: "clay:0", weight: 60 }, { item: "clay:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "well", name: msg("Well"), plan: msg("Well plan"), spawns: [{ item: "water:0", weight: 60 }, { item: "water:1", weight: 40 }], stock: 10, refill: 2 },
    { id: "field", name: msg("Field"), plan: msg("Field plan"), spawns: [{ item: "grain:0", weight: 60 }, { item: "grain:1", weight: 40 }], stock: 10, refill: 2 },
    {
      id: "pasture",
      name: msg("Pasture"),
      plan: msg("Pasture plan"),
      spawns: [{ item: "wool:0", weight: 60 }, { item: "herbs:0", weight: 40 }],
      stock: 8,
      refill: 3,
    },
    { id: "saltflat", name: msg("Salt flat"), plan: msg("Salt flat plan"), spawns: [{ item: "salt:0", weight: 1 }], stock: 8, refill: 4 },
    { id: "greenhill", name: msg("Green hill"), plan: msg("Green hill plan"), spawns: [{ item: "ore:0", weight: 1 }], stock: 8, refill: 4 },
  ],
  machines: [
    // Workers' camp, the energy store of this era: takes in food (fuel) from next to it; every machine touching it draws its energy from it.
    // 2 × 2, so it can touch two machines that touch each other (a 1 × 1 store never can). [proposal: numbers]
    { id: "camp", name: msg("Camp"), inputs: [], store: { capacity: 40 }, price: 15, size: 2, items: [{ item: "shelter:1", count: 1 }] },
    {
      id: "workbench",
      name: msg("Workbench"),
      inputs: [],
      workbench: true,
      time: 4,
      energy: 4,
      price: 20,
      items: [{ item: "shelter:2", count: 1 }, { item: "brick:0", count: 1 }],
    },
    { id: "dryingrack", name: msg("Drying rack"), inputs: [], output: "clay:2", time: 8, energy: 8, price: 15, items: [{ item: "brick:0", count: 1 }] },
    { id: "clayworker", name: msg("Clay pit worker"), inputs: [], output: "clay:3", time: 16, energy: 16, price: 30, items: [{ item: "brick:0", count: 1 }] },
    {
      id: "clamp",
      name: msg("Charcoal clamp"),
      inputs: [{ item: "wood:3", count: 1 }],
      output: "ash:2",
      time: 1.5,
      energy: 2,
      price: 60,
      items: [{ item: "clay:4", count: 1 }, { item: "brick:0", count: 1 }],
    },
    {
      id: "quern",
      name: msg("Quern"),
      inputs: [{ item: "grain:1", count: 2 }],
      output: "bread:0",
      time: 1,
      energy: 1,
      price: 25,
      items: [{ item: "grain:2", count: 1 }, { item: "brick:0", count: 1 }],
    },
    {
      id: "brickmould",
      name: msg("Brick mould"),
      inputs: [{ item: "clay:2", count: 1 }, { item: "reed:1", count: 1 }],
      output: "brick:0",
      time: 1.5,
      energy: 2,
      price: 25,
      size: 2,
      items: [{ item: "brick:0", count: 4 }],
    },
    {
      id: "wheel",
      name: msg("Potter's wheel"),
      inputs: [{ item: "clay:1", count: 1 }, { item: "water:0", count: 1 }],
      output: "pottery:0",
      time: 1.25,
      energy: 2,
      price: 25,
      size: 2,
      items: [{ item: "brick:0", count: 4 }],
    },
    {
      id: "oven",
      name: msg("Oven"),
      inputs: [{ item: "bread:1", count: 1 }, { item: "ash:1", count: 1 }],
      output: "bread:2",
      time: 2,
      energy: 2,
      price: 90,
      size: 2,
      items: [{ item: "clay:4", count: 1 }, { item: "brick:0", count: 4 }],
    },
    {
      id: "crusher",
      name: msg("Ore crusher"),
      inputs: [{ item: "ore:1", count: 2 }],
      output: "ore:2",
      time: 2,
      energy: 2,
      price: 90,
      size: 2,
      items: [{ item: "brick:3", count: 1 }, { item: "brick:0", count: 4 }],
    },
    {
      id: "kiln",
      name: msg("Kiln"),
      inputs: [{ item: "pottery:2", count: 2 }],
      output: "pottery:3",
      time: 2.5,
      energy: 3,
      price: 180,
      size: 2,
      items: [{ item: "clay:4", count: 1 }, { item: "brick:0", count: 4 }],
    },
    // Relief for the Stone Age, so the old chains feed the new ones.
    {
      id: "pebblepile",
      name: msg("Pebble pile"),
      inputs: [],
      output: "stone:2",
      time: 8,
      energy: 8,
      price: 15,
      items: [{ item: "tools:1", count: 1 }, { item: "brick:0", count: 1 }],
    },
    {
      id: "twigpile",
      name: msg("Twig pile"),
      inputs: [],
      output: "wood:2",
      time: 8,
      energy: 8,
      price: 15,
      items: [{ item: "tools:1", count: 1 }, { item: "brick:0", count: 1 }],
    },
    {
      id: "knapper",
      name: msg("Knapper"),
      inputs: [{ item: "flint:1", count: 2 }],
      output: "flint:2",
      time: 1.25,
      energy: 2,
      price: 60,
      items: [{ item: "tools:2", count: 1 }, { item: "brick:0", count: 1 }],
    },
    {
      id: "ropewalk",
      name: msg("Rope walk"),
      inputs: [{ item: "fibre:3", count: 2 }],
      output: "fibre:4",
      time: 1.5,
      energy: 2,
      price: 240,
      items: [{ item: "tools:4", count: 1 }, { item: "brick:0", count: 1 }],
    },
  ],
  // Fuel: food for camps, energy of level 0, doubling per level. [proposal: numbers]
  fuel: [
    { chain: "berries", energy: 4 },
    { chain: "herbs", energy: 6 },
    { chain: "bread", energy: 8 },
  ],
  // Machines put what they make into a jar next to them and stop when it is full. [proposal: numbers]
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
  // Land plots cost brick items from now on.
  land: "brick",
  // Machines cost items besides tokens from the second of a kind on: a tool or part, and one mud brick per tile of
  // footprint as its foundation. [proposal]
  start: ["riverbank", "wildgrass"],
  fromGoal: "hearth",
  goal: "ore:6",
};
