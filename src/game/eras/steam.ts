// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 7, Steam: the Boiler, grown out of a camp at the end of the Medieval
// age, burns coal and gives its energy to everything up to two tiles
// around it, so machines no longer have to touch a camp. Coal, cotton and
// cement come from the start spawners; pistons (iron strips sealed with
// cotton), rails (iron strips on split logs) and gauges (diamond panes and
// crown wheels) start by hand from level 1 items. The Glazier, the
// Clockmaker and the Rolling mill make the Medieval age's windows,
// clockwork and plate, which it merged by hand. New logistics, bought tile
// by tile like belts: the Fast belt, which carries twice as fast, and the
// Bridge, on which two belts cross without mixing. The goal is the
// Generator, grown out of a Boiler with a steam cylinder: for now a store
// that holds more and reaches further; it moves to the Electric age, and
// feeds its grid, once that era is built. Machines stand on Iron's stone
// paving. Currency: shillings. Chains that start from recipes are worth
// half as much again. Numbers are proposals; npm run eras shows what they
// ask.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const STEAM: EraDef = {
  id: "steam",
  name: msg("Steam Age"),
  currency: msg("shillings"),
  baseValue: 1,
  chains: [
    {
      id: "coal",
      line: "fuel",
      names: [msg("coal dust"), msg("coal lump"), msg("coal chunk"), msg("coal bucket"), msg("coal sack"), msg("coal crate"), msg("mine cart")],
    },
    {
      id: "cotton",
      line: "textile",
      names: [msg("cotton fluff"), msg("cotton boll"), msg("cotton bale"), msg("thread spool"), msg("calico roll"), msg("sail"), msg("patchwork quilt")],
    },
    {
      id: "cement",
      line: "building",
      names: [msg("cement dust"), msg("clinker"), msg("cement bag"), msg("cement block"), msg("cement pipe"), msg("cement stairs"), msg("cement arch")],
    },
    {
      id: "piston",
      line: "parts",
      value: 1.5,
      names: [msg("piston ring"), msg("piston"), msg("piston rod"), msg("steam cylinder"), msg("flywheel"), msg("steam pump"), msg("steam engine")],
    },
    {
      id: "rail",
      line: "transport",
      value: 1.5,
      names: [msg("rail spike"), msg("rail plate"), msg("rail"), msg("track piece"), msg("handcar"), msg("rail coach"), msg("locomotive")],
    },
    {
      id: "gauge",
      line: "ceramics",
      value: 1.5,
      names: [msg("glass tube"), msg("water gauge"), msg("thermometer"), msg("pressure gauge"), msg("signal lamp"), msg("gauge board"), msg("lighthouse lamp")],
    },
  ],
  recipes: [
    // A chain without a spawner of its own starts from level 1 items by hand.
    { a: "plate:1", b: "cotton:1", out: "piston:0" },
    { a: "plate:1", b: "timber:1", out: "rail:0" },
    { a: "window:1", b: "clockwork:1", out: "gauge:0" },
    // Plans: the Medieval age's top items and an item of this era.
    { a: "peat:6", b: "coal:3", out: "plan:coalmine" },
    { a: "wool:6", b: "cotton:3", out: "plan:cottonfield" },
    { a: "lime:6", b: "cement:3", out: "plan:cementworks" },
  ],
  blueprints: [
    { id: "coalmine", name: msg("Coal mine plan") },
    { id: "cottonfield", name: msg("Cotton field plan") },
    { id: "cementworks", name: msg("Cement works plan") },
  ],
  spawners: [
    { id: "coalpit", name: msg("Coal pit"), spawns: [{ item: "coal:0", weight: 1 }], stock: 8, refill: 3, made: { a: "coal:5", b: "coal:4" } },
    { id: "cottonpatch", name: msg("Cotton patch"), spawns: [{ item: "cotton:0", weight: 1 }], stock: 8, refill: 3, made: { a: "cotton:5", b: "cotton:4" } },
    { id: "marlpit", name: msg("Marl pit"), spawns: [{ item: "cement:0", weight: 1 }], stock: 8, refill: 3, made: { a: "cement:5", b: "cement:4" } },
    {
      id: "coalmine",
      name: msg("Coal mine"),
      spawns: [{ item: "coal:0", weight: 85 }, { item: "coal:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:coalpit", b: "plan:coalmine" },
    },
    {
      id: "cottonfield",
      name: msg("Cotton field"),
      spawns: [{ item: "cotton:0", weight: 85 }, { item: "cotton:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:cottonpatch", b: "plan:cottonfield" },
    },
    {
      id: "cementworks",
      name: msg("Cement works"),
      spawns: [{ item: "cement:0", weight: 85 }, { item: "cement:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:marlpit", b: "plan:cementworks" },
    },
  ],
  machines: [
    // The era's new mechanic: an energy store reaching two tiles around it, burning only
    // coal. A camp with a cauldron: the Medieval age's goal.
    { id: "boiler", name: msg("Boiler"), inputs: [], store: { capacity: 240, boost: 1, reach: 2, burns: ["coal"] }, made: { a: "machine:camp", b: "plate:6" } },
    // Machines for the Medieval age's chains, which it merged by hand from low items.
    // Windows: glass beads and galena make pane chips. A camp with a rose window.
    {
      id: "glazier",
      name: msg("Glazier"),
      inputs: [{ item: "glass:0", count: 1 }, { item: "lead:0", count: 1 }],
      output: "window:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "window:6" },
    },
    // Clockwork: cogs and pins make pinions. A camp with a foliot (an astrolabe would ask
    // eight times as much, of the longest chain so far).
    {
      id: "clockmaker",
      name: msg("Clockmaker"),
      inputs: [{ item: "gears:0", count: 1 }, { item: "automaton:0", count: 1 }],
      output: "clockwork:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "clockwork:3" },
    },
    // Plate: iron filings and nails make rivets. A camp with a kettle.
    {
      id: "rollingmill",
      name: msg("Rolling mill"),
      inputs: [{ item: "steel:0", count: 1 }, { item: "ironware:0", count: 1 }],
      output: "plate:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "plate:5" },
    },
    // The era's new logistics. A belt of cotton canvas, twice as fast.
    {
      id: "fastbelt",
      name: msg("Fast belt"),
      inputs: [],
      belt: true,
      time: 0.25,
      price: 8,
      unlock: "piston:1",
      items: [{ item: "cotton:1", count: 1 }],
    },
    // Two belts cross on it without mixing.
    {
      id: "bridge",
      name: msg("Bridge"),
      inputs: [],
      belt: true,
      cross: true,
      time: 0.5,
      price: 6,
      unlock: "rail:2",
      items: [{ item: "rail:0", count: 1 }],
    },
    // The goal: a store four times a Boiler's, reaching twice as far. A Boiler with a steam cylinder.
    { id: "generator", name: msg("Generator"), inputs: [], store: { capacity: 960, boost: 1, reach: 4, burns: ["coal"] }, made: { a: "machine:boiler", b: "piston:3" } },
  ],
  // Coal, the first fuel a Boiler burns; camps take it too, a step above peat.
  fuel: [{ chain: "coal", energy: 14 }],
  start: ["coalpit", "cottonpatch", "marlpit"],
  goal: "machine:generator",
};
