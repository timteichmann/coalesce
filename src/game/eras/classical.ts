// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 5, Classical: the Hopper, grown out of a Warehouse at the end of
// Iron, holds four kinds of items at once. Belts pour into it from every
// side and the machines touching it take all their inputs from it, so the
// top machine of a line never waits. The Divider, bought tile by tile like
// belts, splits one belt three ways. Marble, wine and lead come from the
// start spawners; gears (bronze and iron tools), glass (sand and soda ash)
// and automaton parts (rollers and gears) start by hand from level 1
// items. The Toolsmith and the Millwright make Iron's ironware and rollers,
// which Iron merged by hand. The goal is the Double forge, grown out of a
// Forge: it climbs two levels a run, the end of the content for now (it
// moves to the Medieval age once that era is built). Machines stand on
// Iron's stone paving. Currency: coins. Chains that start from recipes are
// worth half as much again. Numbers are proposals; npm run eras shows what
// they ask.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const CLASSICAL: EraDef = {
  id: "classical",
  name: msg("Classical Age"),
  currency: msg("coins"),
  baseValue: 1,
  chains: [
    {
      id: "marble",
      line: "building",
      names: [msg("marble chip"), msg("marble slab"), msg("marble block"), msg("column drum"), msg("fluted column"), msg("capital"), msg("marble statue")],
    },
    {
      id: "wine",
      line: "food",
      names: [msg("grape"), msg("grape bunch"), msg("grape basket"), msg("wine cup"), msg("wine jug"), msg("amphora"), msg("amphora rack")],
    },
    {
      id: "lead",
      line: "metal",
      names: [msg("galena"), msg("lead bead"), msg("lead ingot"), msg("lead sheet"), msg("lead pipe"), msg("pipe bundle"), msg("lead cistern")],
    },
    {
      id: "gears",
      line: "parts",
      value: 1.5,
      names: [msg("cog"), msg("gear"), msg("gear pair"), msg("gear set"), msg("gearbox"), msg("gear train"), msg("star clock")],
    },
    {
      id: "glass",
      line: "ceramics",
      value: 1.5,
      names: [msg("glass bead"), msg("glass drop"), msg("glass cup"), msg("beaker"), msg("glass bottle"), msg("glass vase"), msg("cage cup")],
    },
    {
      id: "automaton",
      line: "transport",
      value: 1.5,
      names: [msg("pin"), msg("cam"), msg("lever arm"), msg("cam wheel"), msg("bellows"), msg("water organ"), msg("automaton")],
    },
  ],
  recipes: [
    // A chain without a spawner of its own starts from level 1 items by hand.
    { a: "bronze:1", b: "ironware:1", out: "gears:0" },
    { a: "stone:1", b: "ash:1", out: "glass:0" },
    { a: "rollers:1", b: "gears:1", out: "automaton:0" },
    // Plans: Iron's top items and an item of this era.
    { a: "iron:6", b: "marble:3", out: "plan:marblecliffs" },
    { a: "cheese:6", b: "wine:3", out: "plan:terraces" },
    { a: "steel:6", b: "lead:3", out: "plan:silvermine" },
  ],
  blueprints: [
    { id: "marblecliffs", name: msg("Marble cliffs plan") },
    { id: "terraces", name: msg("Vine terraces plan") },
    { id: "silvermine", name: msg("Silver mine plan") },
  ],
  spawners: [
    { id: "marblequarry", name: msg("Marble quarry"), spawns: [{ item: "marble:0", weight: 1 }], stock: 8, refill: 3, made: { a: "marble:5", b: "marble:4" } },
    { id: "vineyard", name: msg("Vineyard"), spawns: [{ item: "wine:0", weight: 1 }], stock: 8, refill: 3, made: { a: "wine:5", b: "wine:4" } },
    { id: "leadmine", name: msg("Lead mine"), spawns: [{ item: "lead:0", weight: 1 }], stock: 8, refill: 3, made: { a: "lead:5", b: "lead:4" } },
    {
      id: "marblecliffs",
      name: msg("Marble cliffs"),
      spawns: [{ item: "marble:0", weight: 85 }, { item: "marble:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:marblequarry", b: "plan:marblecliffs" },
    },
    {
      id: "terraces",
      name: msg("Vine terraces"),
      spawns: [{ item: "wine:0", weight: 85 }, { item: "wine:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:vineyard", b: "plan:terraces" },
    },
    {
      id: "silvermine",
      name: msg("Silver mine"),
      spawns: [{ item: "lead:0", weight: 85 }, { item: "lead:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:leadmine", b: "plan:silvermine" },
    },
  ],
  machines: [
    // Machines for Iron's chains, which it merged by hand from level 1 items.
    // Ironware: iron filings and wood chips make nails. A camp with an anvil.
    {
      id: "toolsmith",
      name: msg("Toolsmith"),
      inputs: [{ item: "steel:0", count: 1 }, { item: "timber:0", count: 1 }],
      output: "ironware:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "ironware:6" },
    },
    // Rollers: wheel discs and wood chips make pegs. A camp with a roof truss.
    {
      id: "millwright",
      name: msg("Millwright"),
      inputs: [{ item: "wheel:0", count: 1 }, { item: "timber:0", count: 1 }],
      output: "rollers:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "timber:6" },
    },
    // The goal: made for one item like a Forge, it takes four of the item two levels
    // below and makes it in one run. A Forge with a gear train.
    { id: "doubleforge", name: msg("Double forge"), inputs: [], makes: "level", steps: 2, time: 6, energy: 4, made: { a: "machine:forge", b: "gears:5" } },
    // The era's new logistics: a divider splits a belt three ways. Bought, like belts.
    {
      id: "divider",
      name: msg("Divider"),
      inputs: [],
      belt: true,
      split: true,
      time: 0.5,
      price: 6,
      unlock: "automaton:2",
      items: [{ item: "automaton:0", count: 1 }],
    },
  ],
  // Wine joins the food that fuels camps, a step above cheese.
  fuel: [{ chain: "wine", energy: 8 }],
  // The era's new mechanic: a hopper holds four kinds, and the machines touching it take
  // from it. A warehouse with a capstan: Iron's goal.
  containers: [{ id: "hopper", name: msg("Hopper"), capacity: 16, kinds: 4, made: { a: "container:warehouse", b: "rollers:5" } }],
  start: ["marblequarry", "vineyard", "leadmine"],
  goal: "machine:doubleforge",
};
