// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 10, Computers: the Robot arm, grown out of an Assembler at the end of
// the Industrial age, carries one kind of item to any tile in its reach.
// Silicon, rare earths and uranium come from the start spawners; circuits
// (quartz and a comb of plastic), computers (plugboards and magnets) and
// drones (car wheels and microchips) start by hand from recipes. The
// Plastics works, the Control works and the Car works make the Industrial
// age's recipe chains, which it merged by hand. The Reactor, grown out of a
// Power station, burns uranium for the grid. New for building: Copy, which
// puts down a section of the player's land again (see section.ts). The goal
// is the Launch pad, grown out of a Robot arm with a laptop: it puts things
// anywhere on the player's land, and is the Space age's mechanic once that
// era is built. Machines stand on Iron's stone paving. Currency: credits.
// Chains that start from recipes are worth half as much again. Numbers are
// proposals; npm run eras shows what they ask.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const DIGITAL: EraDef = {
  id: "digital",
  name: msg("Digital Age"),
  currency: msg("credits"),
  baseValue: 1,
  copy: true,
  chains: [
    {
      id: "silicon",
      line: "ceramics",
      names: [msg("silica sand"), msg("quartz crystal"), msg("silicon lump"), msg("silicon ingot"), msg("silicon wafer"), msg("fibre lamp"), msg("solar panel")],
    },
    {
      id: "rareearth",
      line: "metal",
      names: [msg("monazite"), msg("magnet"), msg("headphones"), msg("loudspeaker"), msg("camera"), msg("laser cutter"), msg("body scanner")],
    },
    {
      id: "uranium",
      line: "fuel",
      names: [msg("pitchblende"), msg("yellowcake"), msg("fuel pellets"), msg("fuel rods"), msg("uranium drum"), msg("fuel bundle"), msg("fuel cask")],
    },
    {
      id: "circuit",
      line: "parts",
      value: 1.5,
      names: [msg("transistor"), msg("microchip"), msg("memory stick"), msg("circuit board"), msg("graphics card"), msg("mainboard"), msg("server rack")],
    },
    {
      id: "computer",
      line: "knowledge",
      value: 1.5,
      names: [msg("floppy disk"), msg("pocket calculator"), msg("mobile phone"), msg("laptop"), msg("home computer"), msg("arcade machine"), msg("supercomputer")],
    },
    {
      id: "drone",
      line: "transport",
      value: 1.5,
      names: [msg("propeller blade"), msg("remote control"), msg("robot vacuum"), msg("camera drone"), msg("delivery drone"), msg("delivery robot"), msg("air taxi")],
    },
  ],
  recipes: [
    { a: "silicon:1", b: "plastic:1", out: "circuit:0" },
    { a: "control:1", b: "rareearth:1", out: "computer:0" },
    { a: "car:1", b: "circuit:1", out: "drone:0" },
    // Plans: the Industrial age's top items and an item of this era.
    { a: "aluminium:6", b: "silicon:3", out: "plan:siliconfoundry" },
    { a: "concrete:6", b: "rareearth:3", out: "plan:separationplant" },
    { a: "oil:6", b: "uranium:3", out: "plan:enrichmentplant" },
  ],
  blueprints: [
    { id: "siliconfoundry", name: msg("Silicon foundry plan") },
    { id: "separationplant", name: msg("Separation plant plan") },
    { id: "enrichmentplant", name: msg("Enrichment plant plan") },
  ],
  spawners: [
    { id: "quartzcave", name: msg("Quartz cave"), spawns: [{ item: "silicon:0", weight: 1 }], stock: 8, refill: 3, made: { a: "silicon:5", b: "silicon:4" } },
    { id: "rareearthquarry", name: msg("Rare earth quarry"), spawns: [{ item: "rareearth:0", weight: 1 }], stock: 8, refill: 3, made: { a: "rareearth:5", b: "rareearth:4" } },
    { id: "uraniummine", name: msg("Uranium mine"), spawns: [{ item: "uranium:0", weight: 1 }], stock: 8, refill: 3, made: { a: "uranium:5", b: "uranium:4" } },
    {
      id: "siliconfoundry",
      name: msg("Silicon foundry"),
      spawns: [{ item: "silicon:0", weight: 85 }, { item: "silicon:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:quartzcave", b: "plan:siliconfoundry" },
    },
    {
      id: "separationplant",
      name: msg("Separation plant"),
      spawns: [{ item: "rareearth:0", weight: 85 }, { item: "rareearth:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:rareearthquarry", b: "plan:separationplant" },
    },
    {
      id: "enrichmentplant",
      name: msg("Enrichment plant"),
      spawns: [{ item: "uranium:0", weight: 85 }, { item: "uranium:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:uraniummine", b: "plan:enrichmentplant" },
    },
  ],
  machines: [
    // The era's new mechanic, and the Industrial age's goal: carries one kind of item to a tile
    // the player chooses. An Assembler with a control panel.
    { id: "robotarm", name: msg("Robot arm"), inputs: [], arm: 3, time: 1, energy: 1, made: { a: "machine:assembler", b: "control:4" } },
    // A store four times a Power station's, on the grid like it. A Power station with a circuit board.
    { id: "reactor", name: msg("Reactor"), inputs: [], store: { capacity: 16000, boost: 1, reach: 2, burns: ["uranium"], grid: 5 }, made: { a: "machine:powerstation", b: "circuit:3" } },
    // Machines for the Industrial age's chains, which it merged by hand from low items.
    // Plastic: oil and grapes. A camp with a toy duck.
    {
      id: "plasticsworks",
      name: msg("Plastics works"),
      inputs: [{ item: "oil:0", count: 1 }, { item: "wine:0", count: 1 }],
      output: "plastic:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "plastic:5" },
    },
    // Controls: copper wire and paper pulp make punch cards. A camp with a control panel.
    {
      id: "controlworks",
      name: msg("Control works"),
      inputs: [{ item: "wire:0", count: 1 }, { item: "paper:0", count: 1 }],
      output: "control:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "control:4" },
    },
    // Cars: commutators and bauxite make wheel hubs. A camp with a car engine: higher ones take too long by hand.
    {
      id: "carworks",
      name: msg("Car works"),
      inputs: [{ item: "motor:0", count: 1 }, { item: "aluminium:0", count: 1 }],
      output: "car:0",
      time: 2,
      energy: 1,
      made: { a: "machine:camp", b: "car:2" },
    },
    // The goal: a Robot arm that puts things anywhere on the player's land. A Robot arm with a laptop.
    { id: "launchpad", name: msg("Launch pad"), inputs: [], arm: 3, far: true, time: 1, energy: 1, made: { a: "machine:robotarm", b: "computer:3" } },
  ],
  fuel: [{ chain: "uranium", energy: 28 }],
  start: ["quartzcave", "rareearthquarry", "uraniummine"],
  goal: "machine:launchpad",
};
