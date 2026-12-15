// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 1, the Stone Age: pebbles and twigs to the Hearth. It teaches
// merging: two of a kind make the next, two different things may make
// something new, and everything is made by merging. A cairn and a boulder
// make another Scree slope, a log stack and a log another Thicket, the
// same of berries a Bramble. Recipes make plans, which dropped onto a
// Scree slope or a Thicket turn it into a spawner of one of its items: the
// Quarry gives flint, the Grove wood, the Meadow fibre and berries. Fire
// exists only by recipe; two First Flames make the Hearth, which opens
// Fire & Clay. Currency: shells. Fire, which starts from a recipe, is
// worth half as much again. The top items of stone, wood, flint and fibre
// make Fire & Clay's plans; berries burn as fuel in the next era.

import { msg } from "../../engine/i18n.ts";
import type { EraDef } from "../content.ts";

export const STONE_AGE: EraDef = {
  id: "stone",
  name: msg("Stone Age"),
  currency: msg("shells"),
  baseValue: 1,
  chains: [
    {
      id: "stone",
      line: "building",
      names: [msg("pebble"), msg("stone"), msg("cobble"), msg("rock"), msg("boulder"), msg("cairn"), msg("carved stone")],
      perk: { kind: "refill", spawners: ["scree", "quarry"], text: msg("Scree slope and Quarry refill faster") },
    },
    {
      id: "wood",
      line: "wood",
      names: [msg("twig"), msg("stick"), msg("branch"), msg("pole"), msg("log"), msg("log stack"), msg("heartwood log")],
      perk: { kind: "refill", spawners: ["thicket", "grove"], text: msg("Thicket and Grove refill faster") },
    },
    {
      id: "flint",
      names: [msg("flint chip"), msg("flint"), msg("flint nodule"), msg("flint core"), msg("blade core"), msg("flint hoard"), msg("obsidian heart")],
      perk: { kind: "free", text: msg("Spawners may give an item for free") },
    },
    {
      id: "fibre",
      names: [msg("grass blade"), msg("tuft"), msg("fibre bundle"), msg("cord"), msg("rope"), msg("net"), msg("great net")],
      perk: { kind: "refill", spawners: ["meadow"], text: msg("Meadow refills faster") },
    },
    {
      id: "berries",
      line: "food",
      names: [msg("berry"), msg("berry cluster"), msg("handful"), msg("berry heap"), msg("berry pouch"), msg("feast basket"), msg("harvest offering")],
      perk: { kind: "stock", text: msg("Spawners hold more") },
    },
    {
      id: "fire",
      line: "fuel",
      value: 1.5,
      names: [msg("spark"), msg("tinder"), msg("kindling"), msg("embers"), msg("campfire"), msg("bonfire"), msg("First Flame")],
      perk: { kind: "refill", spawners: ["hearth"], text: msg("Hearth refills faster") },
    },
  ],
  recipes: [
    { a: "flint:1", b: "stone:1", out: "fire:0" },
    { a: "fibre:1", b: "fire:0", out: "fire:1" },
    { a: "wood:1", b: "fire:1", out: "fire:2" },
    // Plans, dropped onto the spawner they improve.
    { a: "flint:5", b: "stone:3", out: "plan:quarry" },
    { a: "wood:4", b: "fibre:2", out: "plan:grove" },
    { a: "fibre:5", b: "wood:3", out: "plan:meadow" },
  ],
  blueprints: [
    { id: "quarry", name: msg("Quarry plan") },
    { id: "grove", name: msg("Grove plan") },
    { id: "meadow", name: msg("Meadow plan") },
  ],
  spawners: [
    {
      id: "scree",
      name: msg("Scree slope"),
      spawns: [{ item: "stone:0", weight: 85 }, { item: "flint:0", weight: 15 }],
      stock: 8,
      refill: 3,
      made: { a: "stone:5", b: "stone:4" },
    },
    {
      id: "thicket",
      name: msg("Thicket"),
      spawns: [{ item: "wood:0", weight: 85 }, { item: "fibre:0", weight: 15 }],
      stock: 8,
      refill: 3,
      made: { a: "wood:5", b: "wood:4" },
    },
    {
      id: "quarry",
      name: msg("Quarry"),
      // Flint, a rare drop of the Scree slope, from a spawner of its own.
      spawns: [{ item: "flint:0", weight: 85 }, { item: "flint:1", weight: 15 }],
      stock: 10,
      refill: 2,
      made: { a: "spawner:scree", b: "plan:quarry" },
    },
    { id: "grove", name: msg("Grove"), spawns: [{ item: "wood:0", weight: 85 }, { item: "wood:1", weight: 15 }], stock: 10, refill: 2, made: { a: "spawner:thicket", b: "plan:grove" } },
    {
      id: "meadow",
      name: msg("Meadow"),
      spawns: [{ item: "fibre:0", weight: 60 }, { item: "berries:0", weight: 40 }],
      stock: 8,
      refill: 3,
      made: { a: "spawner:thicket", b: "plan:meadow" },
    },
    // Berries only, from a berry pouch and a berry heap.
    { id: "bramble", name: msg("Bramble"), spawns: [{ item: "berries:0", weight: 1 }], stock: 8, refill: 3, made: { a: "berries:5", b: "berries:4" } },
  ],
  start: ["scree", "thicket"],
  // The Hearth belongs to Fire & Clay: making it opens that era.
  goal: "spawner:hearth",
};
