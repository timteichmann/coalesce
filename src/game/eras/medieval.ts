// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 6, Medieval: the Double forge, grown out of a Forge at the end of
// Classical, climbs two levels a run, so a ladder of Forges halves. Wool,
// peat and lime come from the start spawners; peat is the best fuel yet.
// Windows (glass and lead), clockwork (gears and automaton parts) and plate
// (iron bars and knives) start by hand from items of level 1 and 2. The Trip
// hammer, the Glassworks and the Mechanic's shop make Classical's gears,
// glass and automaton parts, which Classical merged by hand. The goal is
// the Boiler, grown out of a camp with a cauldron: an energy store whose
// energy reaches two tiles around it. It burns only coal, which the Steam
// age brings, so it is the end of the content for now (it moves to the
// Steam age once that era is built). Machines stand on Iron's stone paving.
// Currency: pennies. Chains that start from recipes are worth half as much
// again. Numbers are proposals; npm run eras shows what they ask.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const MEDIEVAL: EraDef = {
  id: "medieval",
  name: msg("Medieval Age"),
  currency: msg("pennies"),
  baseValue: 1,
  chains: [
    {
      id: "wool",
      line: "textile",
      names: [msg("wool tuft"), msg("fleece"), msg("wool roll"), msg("yarn ball"), msg("cloth bolt"), msg("cloth stack"), msg("tapestry")],
    },
    {
      id: "peat",
      line: "fuel",
      names: [msg("peat crumb"), msg("peat clod"), msg("peat sod"), msg("peat brick"), msg("peat stack"), msg("peat basket"), msg("peat sledge")],
    },
    {
      id: "lime",
      line: "building",
      names: [msg("lime grit"), msg("limestone"), msg("lime block"), msg("lime sack"), msg("mortar pail"), msg("mortar tub"), msg("mortar trough")],
    },
    {
      id: "window",
      line: "ceramics",
      value: 1.5,
      names: [msg("pane chip"), msg("diamond pane"), msg("leaded pane"), msg("lattice window"), msg("stained pane"), msg("stained window"), msg("rose window")],
    },
    {
      id: "clockwork",
      line: "parts",
      value: 1.5,
      names: [msg("pinion"), msg("crown wheel"), msg("escapement"), msg("foliot"), msg("clock dial"), msg("clock movement"), msg("astrolabe")],
    },
    {
      id: "plate",
      line: "metal",
      value: 1.5,
      names: [msg("rivet"), msg("iron strip"), msg("iron plate"), msg("riveted plate"), msg("iron drum"), msg("kettle"), msg("cauldron")],
    },
  ],
  recipes: [
    // A chain without a spawner of its own starts from low items by hand, never level 0.
    { a: "glass:1", b: "lead:1", out: "window:0" },
    { a: "gears:1", b: "automaton:1", out: "clockwork:0" },
    { a: "steel:2", b: "ironware:2", out: "plate:0" },
    // Plans: Classical's top items and an item of this era.
    { a: "marble:6", b: "wool:3", out: "plan:flock" },
    { a: "lead:6", b: "peat:3", out: "plan:deepbog" },
    { a: "wine:6", b: "lime:3", out: "plan:limequarry" },
  ],
  blueprints: [
    { id: "flock", name: msg("Flock plan") },
    { id: "deepbog", name: msg("Deep bog plan") },
    { id: "limequarry", name: msg("Lime quarry plan") },
  ],
  spawners: [
    { id: "sheepfold", name: msg("Sheepfold"), spawns: [{ item: "wool:0", weight: 1 }], stock: 8, refill: 3, made: { a: "wool:5", b: "wool:4" } },
    { id: "peatbog", name: msg("Peat bog"), spawns: [{ item: "peat:0", weight: 1 }], stock: 8, refill: 3, made: { a: "peat:5", b: "peat:4" } },
    { id: "limepit", name: msg("Lime pit"), spawns: [{ item: "lime:0", weight: 1 }], stock: 8, refill: 3, made: { a: "lime:5", b: "lime:4" } },
    {
      id: "flock",
      name: msg("Flock"),
      spawns: [{ item: "wool:0", weight: 85 }, { item: "wool:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:sheepfold", b: "plan:flock" },
    },
    {
      id: "deepbog",
      name: msg("Deep bog"),
      spawns: [{ item: "peat:0", weight: 85 }, { item: "peat:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:peatbog", b: "plan:deepbog" },
    },
    {
      id: "limequarry",
      name: msg("Lime quarry"),
      spawns: [{ item: "lime:0", weight: 85 }, { item: "lime:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:limepit", b: "plan:limequarry" },
    },
  ],
  machines: [
    // The era's new mechanic: made for one item like a Forge, it takes four of the item two
    // levels below and makes it in one run. A Forge with a gearbox: Classical's goal.
    { id: "doubleforge", name: msg("Double forge"), inputs: [], makes: "level", steps: 2, time: 6, energy: 4, made: { a: "machine:forge", b: "gears:4" } },
    // Machines for Classical's chains, which it merged by hand from level 1 items.
    // Gears: bronze drops and nails make cogs. A camp with a star clock.
    {
      id: "triphammer",
      name: msg("Trip hammer"),
      inputs: [{ item: "bronze:0", count: 1 }, { item: "ironware:0", count: 1 }],
      output: "gears:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "gears:6" },
    },
    // Glass: pebbles and ash make glass beads. A camp with a cage cup.
    {
      id: "glassworks",
      name: msg("Glassworks"),
      inputs: [{ item: "stone:0", count: 1 }, { item: "ash:0", count: 1 }],
      output: "glass:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "glass:6" },
    },
    // Automaton parts: pegs and cogs make pins. A camp with an automaton.
    {
      id: "mechanic",
      name: msg("Mechanic's shop"),
      inputs: [{ item: "rollers:0", count: 1 }, { item: "gears:0", count: 1 }],
      output: "automaton:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "automaton:6" },
    },
    // The goal: an energy store reaching two tiles around it, burning only coal, which
    // the Steam age brings (none until then). A camp with a cauldron.
    { id: "boiler", name: msg("Boiler"), inputs: [], store: { capacity: 240, boost: 1, reach: 2, burns: [] }, made: { a: "machine:camp", b: "plate:6" } },
  ],
  // Peat joins the fuel of camps, a step above wine.
  fuel: [{ chain: "peat", energy: 10 }],
  start: ["sheepfold", "peatbog", "limepit"],
  goal: "machine:boiler",
};
