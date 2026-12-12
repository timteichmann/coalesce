// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Era 1, the Stone Age: pebbles and twigs to the First Flame. Currency:
// shells. Chains that start from recipes (tools, shelter, fire) are worth
// half as much again.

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
      names: [msg("pebble"), msg("stone"), msg("cobble"), msg("rock"), msg("boulder"), msg("crag"), msg("monolith")],
      perk: { kind: "refill", spawners: ["scree", "quarry"], text: msg("Scree slope and Quarry refill faster") },
    },
    {
      id: "wood",
      names: [msg("twig"), msg("stick"), msg("branch"), msg("pole"), msg("log"), msg("log stack"), msg("elder trunk")],
      perk: { kind: "refill", spawners: ["thicket", "grove"], text: msg("Thicket and Grove refill faster") },
    },
    {
      id: "flint",
      names: [msg("flint chip"), msg("flint"), msg("flint nodule"), msg("flint core"), msg("blade core"), msg("flint hoard"), msg("obsidian heart")],
      perk: { kind: "speed", machines: ["workbench", "knapper"], text: msg("Workbenches and Knapper work faster") },
    },
    {
      id: "fibre",
      names: [msg("grass blade"), msg("tuft"), msg("fibre bundle"), msg("cord"), msg("rope"), msg("net"), msg("great net")],
      perk: { kind: "refill", spawners: ["meadow"], text: msg("Meadow refills faster") },
    },
    {
      id: "berries",
      names: [msg("berry"), msg("berry cluster"), msg("handful"), msg("berry heap"), msg("berry store"), msg("feast basket"), msg("harvest")],
      perk: { kind: "stock", text: msg("Spawners hold more") },
    },
    {
      id: "bone",
      names: [msg("bone shard"), msg("bone"), msg("bone pile"), msg("antler"), msg("horn"), msg("totem bone"), msg("ancestor skull")],
      perk: { kind: "upgrade", text: msg("Spawners may drop a level higher") },
    },
    {
      id: "hide",
      names: [msg("hide scrap"), msg("hide"), msg("pelt"), msg("fur"), msg("fur bundle"), msg("fur bedding"), msg("great fur")],
      perk: { kind: "refill", spawners: ["hunting", "tidepool", "redcliff"], text: msg("Hunting ground, Tide pool and Red cliff refill faster") },
    },
    {
      id: "shell",
      names: [msg("shell"), msg("cowrie"), msg("shell string"), msg("necklace"), msg("shell hoard"), msg("trade shells"), msg("chief's regalia")],
      perk: { kind: "sell", text: msg("Stone Age items sell for more") },
    },
    {
      id: "ochre",
      names: [msg("ochre dust"), msg("ochre lump"), msg("pigment"), msg("paint pot"), msg("handprint"), msg("cave painting"), msg("painted cavern")],
      perk: { kind: "hints", text: msg("Hints cost less") },
    },
    {
      id: "tools",
      value: 1.5,
      names: [msg("hand axe"), msg("scraper"), msg("spear"), msg("sling"), msg("bow"), msg("atlatl"), msg("hunter's kit")],
      perk: { kind: "free", text: msg("Spawners may give an item for free") },
    },
    {
      id: "shelter",
      value: 1.5,
      names: [msg("windbreak"), msg("lean-to"), msg("hut frame"), msg("hut"), msg("longhouse"), msg("camp"), msg("settlement")],
      perk: { kind: "land", text: msg("Land costs less") },
    },
    {
      id: "fire",
      value: 1.5,
      names: [msg("spark"), msg("tinder"), msg("kindling"), msg("embers"), msg("campfire"), msg("bonfire"), msg("First Flame")],
      perk: { kind: "refill", spawners: ["hearth"], text: msg("Hearth refills faster") },
    },
  ],
  recipes: [
    { a: "wood:1", b: "flint:0", out: "tools:0" },
    { a: "flint:1", b: "bone:1", out: "tools:1" },
    { a: "wood:3", b: "flint:3", out: "tools:2" },
    { a: "fibre:3", b: "hide:1", out: "tools:3" },
    { a: "wood:2", b: "fibre:3", out: "tools:4" },
    { a: "wood:3", b: "bone:3", out: "tools:5" },
    { a: "wood:2", b: "hide:1", out: "shelter:0" },
    { a: "wood:3", b: "hide:2", out: "shelter:1" },
    { a: "wood:4", b: "fibre:4", out: "shelter:2" },
    { a: "flint:1", b: "stone:1", out: "fire:0" },
    { a: "fibre:1", b: "fire:0", out: "fire:1" },
    { a: "wood:1", b: "fire:1", out: "fire:2" },
    { a: "stone:0", b: "ochre:0", out: "ochre:1" },
    { a: "shell:0", b: "fibre:3", out: "shell:2" },
    { a: "stone:4", b: "tools:0", out: "spawner:quarry" },
    { a: "wood:4", b: "tools:0", out: "spawner:grove" },
    { a: "fibre:2", b: "stone:1", out: "spawner:meadow" },
    { a: "tools:2", b: "berries:3", out: "spawner:hunting" },
    { a: "fibre:5", b: "stone:3", out: "spawner:tidepool" },
    { a: "tools:1", b: "stone:4", out: "spawner:redcliff" },
  ],
  spawners: [
    {
      id: "scree",
      name: msg("Scree slope"),
      spawns: [{ item: "stone:0", weight: 85 }, { item: "flint:0", weight: 15 }],
      stock: 8,
      refill: 3,
    },
    {
      id: "thicket",
      name: msg("Thicket"),
      spawns: [{ item: "wood:0", weight: 85 }, { item: "fibre:0", weight: 15 }],
      stock: 8,
      refill: 3,
    },
    {
      id: "quarry",
      name: msg("Quarry"),
      plan: msg("Quarry plan"),
      spawns: [{ item: "stone:0", weight: 60 }, { item: "flint:0", weight: 40 }],
      stock: 10,
      refill: 2,
    },
    { id: "grove", name: msg("Grove"), plan: msg("Grove plan"), spawns: [{ item: "wood:0", weight: 60 }, { item: "wood:1", weight: 40 }], stock: 10, refill: 2 },
    {
      id: "meadow",
      name: msg("Meadow"),
      plan: msg("Meadow plan"),
      spawns: [{ item: "fibre:0", weight: 60 }, { item: "berries:0", weight: 40 }],
      stock: 8,
      refill: 3,
    },
    {
      id: "hunting",
      name: msg("Hunting ground"),
      plan: msg("Hunting ground plan"),
      spawns: [{ item: "bone:0", weight: 50 }, { item: "hide:0", weight: 50 }],
      stock: 8,
      refill: 4,
    },
    { id: "tidepool", name: msg("Tide pool"), plan: msg("Tide pool plan"), spawns: [{ item: "shell:0", weight: 1 }], stock: 8, refill: 4 },
    { id: "redcliff", name: msg("Red cliff"), plan: msg("Red cliff plan"), spawns: [{ item: "ochre:0", weight: 1 }], stock: 8, refill: 4 },
  ],
  // Land plots cost shelter items once the first few are bought (see rules.ts plotItems).
  land: "shelter",
  start: ["scree", "thicket"],
  goal: "fire:6",
};
