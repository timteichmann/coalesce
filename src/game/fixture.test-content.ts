// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Small content for rule tests, independent of the real eras.

import { msg } from "../engine/i18n.ts";
import type { EraDef } from "./content.ts";

const names = (base: string) => [0, 1, 2, 3, 4, 5, 6].map((l) => msg(`${base} ${l}`));

export const TEST_ERAS: readonly EraDef[] = [
  {
    id: "one",
    name: msg("Era one"),
    currency: msg("beads"),
    baseValue: 1,
    chains: [
      { id: "rock", names: names("rock") },
      { id: "wood", names: names("wood") },
      { id: "tool", names: names("tool"), value: 1.5 },
    ],
    recipes: [
      { a: "rock:1", b: "wood:1", out: "tool:0" },
      // Two top tools make a blueprint, which makes a Pile a Mine.
      { a: "tool:6", b: "tool:6", out: "plan:mine" },
    ],
    blueprints: [{ id: "mine", name: msg("Mine plan") }],
    spawners: [
      { id: "pile", name: msg("Pile"), spawns: [{ item: "rock:0", weight: 3 }, { item: "wood:0", weight: 1 }], stock: 4, refill: 2, made: { a: "rock:5", b: "rock:4" } },
      { id: "quarry", name: msg("Quarry"), spawns: [{ item: "rock:1", weight: 1 }], stock: 6, refill: 1, made: { a: "rock:3", b: "tool:0" } },
      // Made by merging two top rocks.
      { id: "heap", name: msg("Heap"), spawns: [{ item: "rock:0", weight: 1 }], stock: 5, refill: 1, made: { a: "rock:6", b: "rock:6" } },
      { id: "mine", name: msg("Mine"), spawns: [{ item: "rock:1", weight: 1 }], stock: 7, refill: 1, made: { a: "spawner:pile", b: "plan:mine" } },
    ],
    machines: [
      { id: "digger", name: msg("Digger"), inputs: [], output: "rock:0", time: 1, price: 5 },
      { id: "press", name: msg("Press"), inputs: [{ item: "rock:1", count: 2 }, { item: "wood:1", count: 1 }], output: "tool:0", time: 2, price: 10 },
      { id: "bench", name: msg("Bench"), inputs: [], makes: "level", time: 4, price: 3, unlock: "rock:1" },
      { id: "camp", name: msg("Camp"), inputs: [], store: { capacity: 4 }, price: 1 },
      {
        id: "eater",
        name: msg("Eater"),
        inputs: [],
        output: "wood:0",
        time: 1,
        energy: 2,
        price: 1,
        unlock: "wood:0",
        items: [{ item: "rock:1", count: 2 }],
      },
    ],
    fuel: [{ chain: "rock", energy: 1 }],
    containers: [
      { id: "box", name: msg("Box"), capacity: 2, made: { a: "rock:4", b: "wood:4" } },
      { id: "basket", name: msg("Basket"), capacity: 3, made: { a: "wood:3", b: "tool:1" } },
      // Holds two kinds at once, like a hopper; grows out of a box.
      { id: "bin", name: msg("Bin"), capacity: 2, kinds: 2, made: { a: "container:box", b: "tool:4" } },
    ],
    start: ["pile"],
    goal: "tool:2",
  },
  {
    id: "two",
    name: msg("Era two"),
    currency: msg("coins"),
    baseValue: 10,
    chains: [{ id: "clay", names: names("clay") }],
    recipes: [
      // Made only of era one's items, but held back until era two opens.
      { a: "rock:5", b: "wood:6", out: "clay:1" },
    ],
    spawners: [
      { id: "hearth", name: msg("Hearth"), spawns: [{ item: "clay:0", weight: 1 }], stock: 3, refill: 1, made: { a: "clay:5", b: "clay:4" } },
      { id: "pit", name: msg("Pit"), spawns: [{ item: "clay:0", weight: 1 }], stock: 3, refill: 1, made: { a: "clay:4", b: "clay:3" } },
    ],
    start: ["pit"],
    fromGoal: "hearth",
    foundation: { name: msg("Floor"), price: 4, unlock: "clay:2" },
    // Grows out of era one's basket.
    containers: [{ id: "chest", name: msg("Chest"), capacity: 4, made: { a: "container:basket", b: "clay:3" } }],
    machines: [
      { id: "late", name: msg("Late"), inputs: [], output: "clay:0", time: 1, price: 1, unlock: "rock:0" },
      { id: "kiln", name: msg("Kiln"), inputs: [{ item: "clay:1", count: 1 }], output: "clay:2", time: 1, made: { a: "clay:2", b: "rock:2" } },
      { id: "brazier", name: msg("Brazier"), inputs: [], store: { capacity: 6, boost: 1 }, price: 1, unlock: "rock:0" },
      // Made of era one's items, but an era two machine: it waits for era two, and stands on its floor.
      { id: "oven", name: msg("Oven"), inputs: [], store: { capacity: 5 }, made: { a: "rock:4", b: "wood:5" } },
      // Grows out of era one's camp.
      { id: "stove", name: msg("Stove"), inputs: [], store: { capacity: 8 }, made: { a: "machine:camp", b: "clay:4" } },
      // Machines made for one item: a level one and a recipe one.
      { id: "forge", name: msg("Forge"), inputs: [], makes: "level", time: 1, made: { a: "clay:6", b: "clay:6" } },
      { id: "mixer", name: msg("Mixer"), inputs: [], makes: "recipe", time: 1, made: { a: "clay:5", b: "rock:5" } },
      // Two levels a run, grown out of a forge.
      { id: "doubleforge", name: msg("Double forge"), inputs: [], makes: "level", steps: 2, time: 1, made: { a: "machine:forge", b: "clay:4" } },
      {
        id: "yard",
        name: msg("Yard"),
        inputs: [
          { item: "clay:1", count: 1 },
          { item: "rock:1", count: 1 },
        ],
        time: 1,
        price: 2,
        unlock: "rock:0",
        goal: { runs: 3, wait: 2, item: msg("Yard goal") },
      },
    ],
    goal: "goal:yard",
  },
];
