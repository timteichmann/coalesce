// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 9, Industry: the Assembler, grown out of a Workbench at the end of
// the Electric age, makes a recipe's item from level 0 items, merging on its
// own. Oil, aluminium and concrete come from the start spawners; plastic
// (petrol and wine), cars (rotors and aluminium sheet) and controls (wire
// coils and paper) start by hand from recipes. The Wire mill, the Motor
// works and the Switch works make the Electric age's recipe chains, which
// it merged by hand. The Power station, grown out of a Generator, burns oil
// for the grid. New logistics, bought like belts: the Air tube, whose ends
// send items under whatever lies between them. The goal is the Robot arm,
// grown out of an Assembler with a control panel: it carries one kind of
// item to any tile in its reach, without belts, and is the Digital age's
// mechanic once that era is built. Machines stand on Iron's stone paving.
// Currency: dimes. Chains that start from recipes are worth half as much
// again. Numbers are proposals; npm run eras shows what they ask.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const INDUSTRIAL: EraDef = {
  id: "industrial",
  name: msg("Industrial Age"),
  currency: msg("dimes"),
  baseValue: 1,
  chains: [
    {
      id: "oil",
      line: "fuel",
      names: [msg("oil drop"), msg("petrol can"), msg("oil drum"), msg("petrol pump"), msg("gas cylinder"), msg("oil tank"), msg("tank wagon")],
    },
    {
      id: "aluminium",
      line: "metal",
      names: [msg("bauxite"), msg("aluminium sheet"), msg("drink can"), msg("saucepan"), msg("milk churn"), msg("propeller"), msg("aeroplane")],
    },
    {
      id: "concrete",
      line: "building",
      names: [msg("gravel"), msg("kerbstone"), msg("concrete pipe"), msg("concrete stairs"), msg("road bridge"), msg("cooling tower"), msg("tower block")],
    },
    {
      id: "plastic",
      line: "textile",
      value: 1.5,
      names: [msg("plastic pellets"), msg("comb"), msg("plastic bottle"), msg("bucket"), msg("garden chair"), msg("toy duck"), msg("beach umbrella")],
    },
    {
      id: "car",
      line: "transport",
      value: 1.5,
      names: [msg("wheel hub"), msg("car wheel"), msg("car engine"), msg("scooter"), msg("small car"), msg("van"), msg("lorry")],
    },
    {
      id: "control",
      line: "knowledge",
      value: 1.5,
      names: [msg("punch card"), msg("plugboard"), msg("tape reel"), msg("typewriter"), msg("control panel"), msg("tape cabinet"), msg("control desk")],
    },
  ],
  recipes: [
    { a: "oil:1", b: "wine:1", out: "plastic:0" },
    { a: "motor:1", b: "aluminium:1", out: "car:0" },
    // From wire rather than switches, which take many times as long to merge by hand.
    { a: "wire:1", b: "paper:1", out: "control:0" },
    // Plans: the Electric age's top items and an item of this era.
    { a: "rubber:6", b: "oil:3", out: "plan:oilfield" },
    { a: "porcelain:6", b: "aluminium:3", out: "plan:smeltery" },
    { a: "paper:6", b: "concrete:3", out: "plan:mixingplant" },
  ],
  blueprints: [
    { id: "oilfield", name: msg("Oil field plan") },
    { id: "smeltery", name: msg("Aluminium smelter plan") },
    { id: "mixingplant", name: msg("Mixing plant plan") },
  ],
  spawners: [
    { id: "oilwell", name: msg("Oil well"), spawns: [{ item: "oil:0", weight: 1 }], stock: 8, refill: 3, made: { a: "oil:5", b: "oil:4" } },
    { id: "bauxitepit", name: msg("Bauxite pit"), spawns: [{ item: "aluminium:0", weight: 1 }], stock: 8, refill: 3, made: { a: "aluminium:5", b: "aluminium:4" } },
    { id: "gravelpit", name: msg("Gravel pit"), spawns: [{ item: "concrete:0", weight: 1 }], stock: 8, refill: 3, made: { a: "concrete:5", b: "concrete:4" } },
    {
      id: "oilfield",
      name: msg("Oil field"),
      spawns: [{ item: "oil:0", weight: 85 }, { item: "oil:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:oilwell", b: "plan:oilfield" },
    },
    {
      id: "smeltery",
      name: msg("Aluminium smelter"),
      spawns: [{ item: "aluminium:0", weight: 85 }, { item: "aluminium:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:bauxitepit", b: "plan:smeltery" },
    },
    {
      id: "mixingplant",
      name: msg("Mixing plant"),
      spawns: [{ item: "concrete:0", weight: 85 }, { item: "concrete:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:gravelpit", b: "plan:mixingplant" },
    },
  ],
  machines: [
    // The era's new mechanic, and the Electric age's goal: a Workbench that merges a recipe's
    // items up from level 0 itself. A Workbench with a power drill.
    { id: "assembler", name: msg("Assembler"), inputs: [], makes: "recipe", basic: true, time: 6, energy: 6, made: { a: "machine:workbench", b: "motor:4" } },
    // A store four times a Generator's, on the grid like it. A Generator with a car wheel, for its flywheel.
    { id: "powerstation", name: msg("Power station"), inputs: [], store: { capacity: 4000, boost: 1, reach: 2, burns: ["oil"], grid: 5 }, made: { a: "machine:generator", b: "car:1" } },
    // Machines for the Electric age's chains, which it merged by hand from low items.
    // Wire: bog ore and latex. A camp with a transformer.
    {
      id: "wiremill",
      name: msg("Wire mill"),
      inputs: [{ item: "ore:0", count: 1 }, { item: "rubber:0", count: 1 }],
      output: "wire:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "wire:5" },
    },
    // Motors: piston rings and copper wire make commutators. A camp with an electric fan.
    {
      id: "motorworks",
      name: msg("Motor works"),
      inputs: [{ item: "piston:0", count: 1 }, { item: "wire:0", count: 1 }],
      output: "motor:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "motor:3" },
    },
    // Switches: glass tubes and marble chips make push buttons. A camp with a light switch: higher ones take too long by hand.
    {
      id: "switchworks",
      name: msg("Switch works"),
      inputs: [{ item: "gauge:0", count: 1 }, { item: "marble:0", count: 1 }],
      output: "switch:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "switch:1" },
    },
    // The era's new logistics: belts end to end under whatever lies between.
    {
      id: "airtube",
      name: msg("Air tube"),
      inputs: [],
      belt: true,
      tube: 4,
      time: 0.25,
      price: 15,
      unlock: "plastic:2",
      items: [{ item: "switch:0", count: 1 }],
    },
    // The goal: carries one kind of item to a tile the player chooses. An Assembler with a control panel.
    { id: "robotarm", name: msg("Robot arm"), inputs: [], arm: 3, time: 1, energy: 1, made: { a: "machine:assembler", b: "control:4" } },
  ],
  fuel: [{ chain: "oil", energy: 20 }],
  start: ["oilwell", "bauxitepit", "gravelpit"],
  goal: "machine:robotarm",
};
