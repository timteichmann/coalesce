// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 3, Bronze: the first machines. The Bronze furnace grows out of a
// camp and makes bronze, which Fire & Clay merged by hand, from malachite
// and tin sand fed to it, energy from a camp touching it. The Kiln grows
// out of a camp too and makes pinch pots from clay and water. So does the
// Workbench; dropping on it an item of a recipe the player has made by
// hand makes it a workbench for that item, malachite say. Bronze makes arms, arms make
// cut stone and wheels, and the First Column, merged up by hand, opens
// the Iron Age. A beam stack and an oak beam make another Oak wood; a
// plan from a sacred basin and an oak plank makes it an Oak grove. The
// Storehouse grows out of a Storage jar. Every structure is 1 × 1.
// Currency: rings. Chains that start from recipes are worth half as much
// again. Numbers are proposals, to be tuned with the pacing simulator.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const BRONZE: EraDef = {
  id: "bronze",
  name: msg("Bronze Age"),
  currency: msg("rings"),
  baseValue: 1,
  chains: [
    {
      id: "oak",
      line: "wood",
      names: [msg("acorn"), msg("oak twig"), msg("oak bough"), msg("oak plank"), msg("oak beam"), msg("beam stack"), msg("oak chest")],
      perk: { kind: "refill", spawners: ["oakwood", "oakgrove"], text: msg("Oak wood and Oak grove refill faster") },
    },
    {
      id: "arms",
      line: "parts",
      value: 1.5,
      names: [msg("awl"), msg("sickle"), msg("hammer"), msg("axe"), msg("sword"), msg("shield"), msg("panoply")],
      perk: { kind: "speed", machines: ["workbench"], text: msg("Workbench works faster") },
    },
    {
      id: "cutstone",
      line: "building",
      value: 1.5,
      names: [msg("stone chip"), msg("rough block"), msg("sett"), msg("cut block"), msg("ashlar"), msg("statue"), msg("First Column")],
      perk: { kind: "build", text: msg("Machines cost less") },
    },
    {
      id: "wheel",
      line: "transport",
      value: 1.5,
      names: [msg("wheel disc"), msg("spoked wheel"), msg("axle"), msg("handcart"), msg("cart"), msg("wagon"), msg("chariot")],
      perk: { kind: "capacity", text: msg("Containers hold more") },
    },
  ],
  recipes: [
    { a: "bronze:1", b: "wood:2", out: "arms:0" },
    { a: "stone:2", b: "arms:1", out: "cutstone:0" },
    { a: "oak:3", b: "arms:1", out: "wheel:0" },
    // The plan that makes an Oak wood an Oak grove: Fire & Clay's top water and a plank.
    { a: "water:6", b: "oak:3", out: "plan:oakgrove" },
  ],
  blueprints: [{ id: "oakgrove", name: msg("Oak grove plan") }],
  spawners: [
    { id: "oakwood", name: msg("Oak wood"), spawns: [{ item: "oak:0", weight: 1 }], stock: 8, refill: 3, made: { a: "oak:5", b: "oak:4" } },
    {
      id: "oakgrove",
      name: msg("Oak grove"),
      spawns: [{ item: "oak:0", weight: 85 }, { item: "oak:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:oakwood", b: "plan:oakgrove" },
    },
  ],
  machines: [
    // The first machine: malachite and tin sand, from the spawners touching it or fed
    // to it, make bronze drops. A camp with an oak beam.
    {
      id: "furnace",
      name: msg("Bronze furnace"),
      inputs: [{ item: "ore:0", count: 1 }, { item: "tin:0", count: 1 }],
      output: "bronze:0",
      time: 2,
      energy: 1,
      price: 0,
      made: { a: "machine:camp", b: "oak:4" },
    },
    // Pottery's machine: pinch pots from clay and water drops, which Fire & Clay
    // merged by hand from bowls. A camp with a spoked wheel, the potter's wheel.
    {
      id: "kiln",
      name: msg("Kiln"),
      inputs: [{ item: "clay:0", count: 1 }, { item: "water:0", count: 1 }],
      output: "pottery:0",
      time: 2,
      energy: 1,
      price: 0,
      made: { a: "machine:camp", b: "wheel:1" },
    },
    // A camp with a hammer. Made for one item of a recipe the player has made by hand by
    // dropping it on it. A machine of an item's own (the furnace for bronze) makes it better.
    { id: "workbench", name: msg("Workbench"), inputs: [], makes: "recipe", time: 4, energy: 2, price: 0, made: { a: "machine:camp", b: "arms:2" } },
  ],
  containers: [
    { id: "storehouse", name: msg("Storehouse"), price: 0, capacity: 16, upgrades: 0, upgradePrice: 0, made: { a: "container:jar", b: "wheel:3" } },
  ],
  start: ["oakwood"],
  goal: "cutstone:6",
};
