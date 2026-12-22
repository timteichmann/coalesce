// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 8, Electricity: the Generator, grown out of a Boiler at the end of
// the Steam age, burns coal like one and also feeds a power grid. Poles,
// bought tile by tile, link by themselves to every pole, Generator and
// Battery up to five tiles away and bring the grid's energy to everything
// two tiles around them, so energy no longer has to stand beside what uses
// it. A Battery, grown out of a warehouse, keeps what the Generators have
// to spare. Rubber, paper and porcelain come from the start spawners;
// wires (crushed ore in rubber), motors (pistons and wire coils) and
// switches (water gauges on marble) start by hand from recipes. The Engine
// works, the Rail works and the Instrument maker make the Steam age's
// pistons, rails and gauges, which it merged by hand. New logistics, bought
// like belts: the Sorter, which sends one item ahead and the rest aside.
// The goal is the Assembler, grown out of a Workbench with a power drill:
// it makes a recipe's item from level 0 items, merging on its own, and is
// the Industrial age's mechanic once that era is built. Machines stand on
// Iron's stone paving. Currency: nickels. Chains that start from recipes
// are worth half as much again. Numbers are proposals; npm run eras shows
// what they ask.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

/** Tiles between two things linked on the grid. */
const LINK = 5;
/** Tiles around it that everything on the grid gives energy to, as a Boiler does. */
const REACH = 2;

export const ELECTRIC: EraDef = {
  id: "electric",
  name: msg("Electric Age"),
  currency: msg("nickels"),
  baseValue: 1,
  chains: [
    {
      id: "rubber",
      line: "textile",
      names: [msg("latex drop"), msg("rubber ball"), msg("rubber hose"), msg("rubber boots"), msg("bicycle tyre"), msg("raincoat"), msg("rubber dinghy")],
    },
    {
      id: "paper",
      line: "wood",
      names: [msg("paper pulp"), msg("paper sheet"), msg("envelope"), msg("newspaper"), msg("cardboard box"), msg("paper reel"), msg("paper lantern")],
    },
    {
      id: "porcelain",
      line: "ceramics",
      names: [msg("kaolin lump"), msg("teacup"), msg("insulator"), msg("porcelain vase"), msg("teapot"), msg("washbasin"), msg("tiled stove")],
    },
    {
      id: "wire",
      line: "metal",
      value: 1.5,
      names: [msg("copper wire"), msg("wire coil"), msg("cable"), msg("electromagnet"), msg("cable reel"), msg("transformer"), msg("Tesla coil")],
    },
    {
      id: "motor",
      line: "parts",
      value: 1.5,
      names: [msg("commutator"), msg("rotor"), msg("electric motor"), msg("electric fan"), msg("power drill"), msg("lift winch"), msg("electric tram")],
    },
    {
      id: "switch",
      line: "knowledge",
      value: 1.5,
      names: [msg("push button"), msg("light switch"), msg("fuse box"), msg("telegraph key"), msg("telephone"), msg("radio set"), msg("switchboard")],
    },
  ],
  recipes: [
    // Wire is drawn from ore rather than metal, so it asks no more than the era has time for.
    { a: "ore:2", b: "rubber:1", out: "wire:0" },
    { a: "piston:1", b: "wire:2", out: "motor:0" },
    { a: "gauge:1", b: "marble:1", out: "switch:0" },
    // Plans: the Steam age's top items and an item of this era.
    { a: "cotton:6", b: "rubber:3", out: "plan:rubberplantation" },
    { a: "coal:6", b: "paper:3", out: "plan:papermill" },
    { a: "cement:6", b: "porcelain:3", out: "plan:porcelainworks" },
  ],
  blueprints: [
    { id: "rubberplantation", name: msg("Rubber plantation plan") },
    { id: "papermill", name: msg("Paper mill plan") },
    { id: "porcelainworks", name: msg("Porcelain works plan") },
  ],
  spawners: [
    { id: "rubbertree", name: msg("Rubber tree"), spawns: [{ item: "rubber:0", weight: 1 }], stock: 8, refill: 3, made: { a: "rubber:5", b: "rubber:4" } },
    { id: "pulpvat", name: msg("Pulp vat"), spawns: [{ item: "paper:0", weight: 1 }], stock: 8, refill: 3, made: { a: "paper:5", b: "paper:4" } },
    { id: "kaolinpit", name: msg("Kaolin pit"), spawns: [{ item: "porcelain:0", weight: 1 }], stock: 8, refill: 3, made: { a: "porcelain:5", b: "porcelain:4" } },
    {
      id: "rubberplantation",
      name: msg("Rubber plantation"),
      spawns: [{ item: "rubber:0", weight: 85 }, { item: "rubber:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:rubbertree", b: "plan:rubberplantation" },
    },
    {
      id: "papermill",
      name: msg("Paper mill"),
      spawns: [{ item: "paper:0", weight: 85 }, { item: "paper:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:pulpvat", b: "plan:papermill" },
    },
    {
      id: "porcelainworks",
      name: msg("Porcelain works"),
      spawns: [{ item: "porcelain:0", weight: 85 }, { item: "porcelain:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:kaolinpit", b: "plan:porcelainworks" },
    },
  ],
  machines: [
    // The era's new mechanic, and the Steam age's goal: a store four times a Boiler's, on the
    // grid. It reaches two tiles by itself, as the Boiler it was made from did.
    { id: "generator", name: msg("Generator"), inputs: [], store: { capacity: 960, boost: 1, reach: REACH, burns: ["coal"], grid: LINK }, made: { a: "machine:boiler", b: "piston:3" } },
    {
      id: "powerpole",
      name: msg("Power pole"),
      inputs: [],
      pole: { link: LINK, reach: REACH },
      price: 10,
      unlock: "wire:2",
      items: [{ item: "rail:0", count: 1 }, { item: "porcelain:0", count: 1 }],
    },
    // Spare energy for the whole grid. A warehouse with an electromagnet.
    { id: "battery", name: msg("Battery"), inputs: [], store: { capacity: 2000, boost: 1, reach: REACH, burns: [], grid: LINK }, made: { a: "container:warehouse", b: "wire:3" } },
    // Machines for the Steam age's chains, which it merged by hand from low items.
    // Pistons: rivets and cotton fluff make piston rings. A camp with a steam pump.
    {
      id: "engineworks",
      name: msg("Engine works"),
      inputs: [{ item: "plate:0", count: 1 }, { item: "cotton:0", count: 1 }],
      output: "piston:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "piston:5" },
    },
    // Rails: rivets and split wood make rail spikes. A camp with a rail coach.
    {
      id: "railworks",
      name: msg("Rail works"),
      inputs: [{ item: "plate:0", count: 1 }, { item: "timber:0", count: 1 }],
      output: "rail:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "rail:5" },
    },
    // Gauges: pane chips and pinions make glass tubes. A camp with a pressure gauge.
    {
      id: "instrumentmaker",
      name: msg("Instrument maker"),
      inputs: [{ item: "window:0", count: 1 }, { item: "clockwork:0", count: 1 }],
      output: "gauge:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "gauge:3" },
    },
    // The era's new logistics: one item goes ahead, the rest to the sides.
    {
      id: "sorter",
      name: msg("Sorter"),
      inputs: [],
      belt: true,
      sort: true,
      time: 0.5,
      price: 12,
      unlock: "motor:2",
      items: [{ item: "wire:0", count: 1 }],
    },
    // The goal: a Workbench that merges a recipe's items up from level 0 itself. A Workbench with a power drill.
    { id: "assembler", name: msg("Assembler"), inputs: [], makes: "recipe", basic: true, time: 6, energy: 6, made: { a: "machine:workbench", b: "motor:4" } },
  ],
  start: ["rubbertree", "pulpvat", "kaolinpit"],
  goal: "machine:assembler",
};
