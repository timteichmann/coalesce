// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The scenes the screenshots show, each a fresh game in a fixed state, and
// the screens they are drawn on. Shared by the screenshots
// (shots.test.ts) and the text fit check (textfit.test.ts).

import { fit } from "../src/engine/display.ts";
import { Gfx, type Draw2D } from "../src/engine/gfx.ts";
import { SceneManager, type Scene } from "../src/engine/scene.ts";
import { newState } from "../src/core/state.ts";
import { gameCatalog } from "../src/game/eras/index.ts";
import { tap } from "../src/game/rules.ts";
import { MAP, World } from "../src/game/world.ts";
import type { PowerSummary } from "../src/core/power.ts";
import type { Summary } from "../src/core/stats.ts";
import type { Menu, MenuPage } from "../src/menu/menu.ts";
import { TitleScene } from "../src/menu/title.ts";
import { GameScene } from "../src/play/scene.ts";
import { FakeCanvas } from "./fakeCanvas.ts";

export const SCREENS = [
  { name: "phone", w: 412, h: 915, dpr: 2.625 },
  { name: "phone-landscape", w: 915, h: 412, dpr: 2.625 },
  { name: "tablet", w: 768, h: 1024, dpr: 2 },
] as const;

/** Stats as after about half an hour of play, for the stats page. */
const SAMPLE_STATS: Summary = {
  activeMs: 1_874_000,
  sessions: 3,
  count: { plot: 4 },
  merges: 312,
  taps: 655,
  mergeGap: 2350,
  tapGap: 820,
  mergeHold: 610,
  mergeDist: 2.2,
  eras: [1_712_000],
};

/** Power figures as after a quarter hour of play, for the power log page. */
const SAMPLE_POWER: PowerSummary = { seconds: 912, awake: 0.38, fps: 60, work: 2.4, janks: 1.3, busiest: "tiles", awakeFor: "input" };

/** A fresh game with a few items tapped out of the start spawners, optionally with a menu page open. */
function startedGame(page?: MenuPage): () => Scene {
  return () => {
    const world = World.fromSave(gameCatalog(), newState(7));
    for (const s of world.spawners) for (let i = 0; i < 4; i++) tap(world, { x: s.x, y: s.y });
    const actions = { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {}, power: () => SAMPLE_POWER };
    // A fixed clock keeps the animals in the same places on every run.
    const scene = new GameScene(world, () => {}, actions, () => 0);
    if (page) (scene as unknown as { menu: Menu }).menu.show(page);
    return scene;
  };
}

/** The journal early on: one recipe made, one hint bought, enough shells for the next. */
function journalHint(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  for (const k of ["stone:0", "stone:1", "stone:2", "wood:0", "wood:1", "flint:0", "flint:1", "fibre:0", "fire:0"]) world.discover(world.cat.itemId(k)!);
  world.recipes.add("flint:1+stone:1");
  world.hints.add("fire:0+fibre:1");
  world.currencies[0] = 70;
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  (scene as unknown as { journal: { show(): void } }).journal.show();
  return scene;
}

/** The journal in Fire & Clay with every recipe of both eras made: full recipe columns with their dividers. */
function journalFull(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  const cat = world.cat;
  world.era = 1;
  for (const c of cat.chains) if (c.era <= 1) for (let l = 0; l < 4; l++) world.discover(c.first + l);
  for (const r of cat.recipes) if (r.era <= 1) world.recipes.add(r.key);
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  (scene as unknown as { journal: { show(): void } }).journal.show();
  return scene;
}

/** The journal's research tab: a few top items researched, some chains' top items not found yet. */
function journalResearch(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  const cat = world.cat;
  const top = (chain: string) => cat.chains.findIndex((c) => cat.key[c.first]!.startsWith(`${chain}:`));
  for (const [chain, n] of [["stone", 3], ["wood", 1], ["fire", 2]] as const) {
    const i = top(chain);
    world.discover(cat.chains[i]!.first + 6);
    for (let k = 0; k < n; k++) world.researchChain(i);
  }
  world.discover(cat.chains[top("flint")]!.first + 6);
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  const journal = (scene as unknown as { journal: { show(): void; tab: string } }).journal;
  journal.show();
  journal.tab = "research";
  return scene;
}

/** Fire & Clay under way: its spawners, camps boosting the spawners they touch, some items and a jar; optionally a panel, the drawer or a menu open. */
function fireClay(open?: "drawer" | "jar" | "item" | "top" | "camp" | "sell" | "spawner" | "start" | "locked" | "info" | MenuPage): () => Scene {
  return () => {
  const cat = gameCatalog();
  const world = World.fromSave(cat, newState(7));
  world.era = 1;
  world.currencies[0] = 37;
  world.currencies[1] = 120;
  for (const k of ["stone:1", "stone:2", "wood:1", "fire:3", "clay:0", "clay:1", "clay:2", "grain:1", "bread:0", "bread:1", "pottery:0", "pottery:1", "plan:camp"]) world.discover(cat.itemId(k)!);
  const mid = MAP / 2;
  const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
  // The start spawners sit at (-1, -1) and (0, -1).
  spawner("hearth", 1, -1);
  spawner("riverbank", 2, -1);
  spawner("wildgrass", -2, -1);
  const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
  // A camp under the hearth and the riverbank's corner, half full; another by the wild grass, nearly empty.
  world.machines[machine("camp", 1, 0)]!.energy = 22;
  world.machines[machine("camp", -2, 0)]!.energy = 3;
  const items = ["clay:1", "water:0", "pottery:2", "bread:1", "ash:1", "grain:1", "berries:1", "ore:0", "fire:2", "plan:camp"];
  items.forEach((k, i) => world.setItem(mid - 4 + (i % 4) * 2, mid - 4 + Math.floor(i / 4), cat.itemId(k)!));
  world.recipes.add("clay:1+water:0");
  // A storage jar, upgraded once, half full of clay.
  const jar = world.addContainer(cat.containerId("jar")!, mid + 3, mid + 3);
  world.containers[jar]!.level = 1;
  world.containers[jar]!.item = cat.itemId("clay:2")!;
  world.containers[jar]!.count = 9;
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean }; info: { show(s: { type: "spawner"; kind: number }): void } };
  if (open === "jar") inner.selected = { x: mid + 3, y: mid + 3 };
  if (open === "item") inner.selected = { x: mid - 4, y: mid - 4 };
  if (open === "camp") inner.selected = { x: mid + 1, y: mid };
  if (open === "top") {
    // A top item, its chain researched twice already.
    world.setItem(mid + 3, mid - 3, cat.itemId("clay:6")!);
    world.researchChain(cat.chain[cat.itemId("clay:6")!]!);
    world.researchChain(cat.chain[cat.itemId("clay:6")!]!);
    inner.selected = { x: mid + 3, y: mid - 3 };
  }
  if (open === "drawer") inner.drawer.open = true;
  if (open === "info") {
    inner.drawer.open = true;
    inner.info.show({ type: "spawner", kind: cat.spawnerId("riverbank")! });
  }
  // A made spawner paid back in two currencies, or a start spawner, opened by a long press.
  if (open === "spawner") {
    spawner("greenhill", 3, -1);
    inner.selected = { x: mid + 3, y: mid - 1 };
  }
  if (open === "start") inner.selected = { x: mid + 1, y: mid - 1 };
  if (open === "locked") {
    // A made spawner, a camp and the jar locked in place; the spawner's panel open, its sell button dimmed.
    spawner("greenhill", 3, -1);
    for (const [x, y] of [[3, -1], [1, 0], [3, 3]] as const) world.structureAt(mid + x, mid + y)!.locked = true;
    inner.selected = { x: mid + 3, y: mid - 1 };
  }
  if (open === "sell") {
    // The jar lifted a little up and left, with the sell spot showing what it would pay.
    const cam = (scene as unknown as { cam: { toScreenX(x: number): number; toScreenY(y: number): number } }).cam;
    const finger = {
      get dx() {
        return cam.toScreenX((mid + 2) * 16);
      },
      get dy() {
        return cam.toScreenY((mid + 3) * 16);
      },
      x: 0,
      y: 0,
    };
    (scene as unknown as { hold: unknown }).hold = { kind: "structure", from: { x: mid + 3, y: mid + 3 }, start: finger, at: finger, moved: true, since: 0 };
  }
  if (open && open !== "jar" && open !== "item" && open !== "top" && open !== "camp" && open !== "drawer" && open !== "sell" && open !== "spawner" && open !== "start" && open !== "locked" && open !== "info") (scene as unknown as { menu: Menu }).menu.show(open);
  return scene;
  };
}

/**
 * The Bronze Age under way: the Furnace between the Smelter and the Tin
 * stream, a workbench merging its bronze, camps powering both, a Mason and
 * a storehouse; optionally a panel, the workbench picker, the build drawer
 * or the Furnace's info card open.
 */
function bronze(open?: "furnace" | "picker" | "mason" | "camp" | "storehouse" | "drawer" | "info"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(11));
    world.era = 2;
    world.currencies[1] = 40;
    world.currencies[2] = 260;
    for (const k of ["copper:0", "copper:1", "copper:2", "tin:0", "tin:1", "bronze:0", "bronze:1", "bronze:2", "arms:1", "wheel:2", "oak:1", "cutstone:1"]) world.discover(cat.itemId(k)!);
    world.recipes.add("bronze:1+wood:2");
    const mid = MAP / 2;
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("smelter", 1, -1);
    spawner("tinstream", 2, 0);
    spawner("oakwood", -2, -1);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    // The Furnace takes copper and tin from the spawners touching it; a workbench beside it merges its bronze.
    const furnace = world.machines[machine("furnace", 1, 0)]!;
    furnace.buffer = [1, 1];
    furnace.progress = 20;
    machine("workbench", 0, 0);
    world.machines[machine("camp", 1, 1)]!.energy = 31;
    world.machines[machine("camp", 0, 1)]!.energy = 12;
    // A Mason with its own camp, and a storehouse of copper.
    world.machines[machine("mason", -2, 2)]!.buffer = [1, 0];
    world.machines[machine("camp", -2, 3)]!.energy = 8;
    const box = world.addContainer(cat.containerId("storehouse")!, mid - 4, mid + 1);
    world.containers[box]!.item = cat.itemId("copper:1")!;
    world.containers[box]!.count = 12;
    const items = ["copper:2", "tin:1", "oak:3", "bronze:1", "arms:1", "arms:2", "cutstone:1", "wheel:0", "pottery:2", "ash:0"];
    items.forEach((k, i) => world.setItem(mid - 4 + (i % 4) * 2, mid - 4 + Math.floor(i / 4), cat.itemId(k)!));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; picker: { show(m: number): void }; drawer: { open: boolean; section: string }; info: { show(s: { type: "machine"; kind: number }): void } };
    if (open === "furnace") inner.selected = { x: mid + 1, y: mid };
    if (open === "mason") inner.selected = { x: mid - 2, y: mid + 2 };
    if (open === "camp") inner.selected = { x: mid + 1, y: mid + 1 };
    if (open === "storehouse") inner.selected = { x: mid - 4, y: mid + 1 };
    if (open === "picker") inner.picker.show(world.machineAt(mid, mid));
    if (open === "drawer" || open === "info") {
      inner.drawer.open = true;
      inner.drawer.section = "machine";
    }
    if (open === "info") inner.info.show({ type: "machine", kind: cat.machineId("furnace")! });
    return scene;
  };
}

/**
 * The Iron Age under way: its spawners, a Bloomery and Forge on stone
 * paving with camps between them, belts carrying ore from the Ore pit to
 * the Bloomery, and the Bridge works part way to the First Bridge;
 * optionally a panel, the build drawer, or belt or paving laying.
 */
function iron(open?: "belt" | "drawer" | "laying" | "paving" | "warehouse" | "bridgeworks"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(12));
    world.era = 3;
    world.currencies[2] = 30;
    world.currencies[3] = 340;
    for (const k of ["steel:3", "ironware:3", "timber:3", "rollers:3", "cutstone:3", "cheese:4", "iron:3", "plan:bridgeworks"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("pinewood", -3, -1);
    spawner("cattle", -1, -1);
    spawner("orepit", -4, 3);
    spawner("stoneyard", 3, -1);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    // Stone paving under the Bridge works, the Bloomery and the Forge.
    for (let y = -4; y <= -2; y++) for (let x = 1; x <= 3; x++) world.ground[(mid + y) * 128 + mid + x] = 4;
    for (let y = 1; y <= 3; y++) for (let x = 0; x <= 3; x++) world.ground[(mid + y) * 128 + mid + x] = 4;
    const bloomery = world.machines[machine("bloomery", 0, 1)]!;
    bloomery.buffer = [3, 1];
    bloomery.progress = 30;
    world.machines[machine("forge", 2, 2)]!.buffer = [1, 0];
    // One camp powers the Bloomery and the Forge, another the Bridge works, fed cut stone by the Stone yard below it.
    world.machines[machine("camp", 2, 1)]!.energy = 22;
    world.machines[machine("camp", 2, -1)]!.energy = 9;
    const works = world.machines[machine("bridgeworks", 1, -4)]!;
    works.buffer = [1, 1, 0];
    works.streak = 7;
    // Belts from the ore pit round to the bloomery.
    const belt = (x: number, y: number, dir: number, load?: string, progress = 0) => {
      const m = world.machines[machine("belt", x, y)]!;
      m.dir = dir;
      if (load) {
        m.load = cat.itemId(load)!;
        m.progress = progress;
      }
    };
    belt(-3, 3, 1, "iron:1", 4);
    belt(-2, 3, 1);
    belt(-1, 3, 3, "iron:0", 7);
    belt(-1, 2, 1, "iron:1", 2);
    world.addContainer(cat.containerId("warehouse")!, -2 + mid - 2, mid - 4);
    const items = ["steel:2", "timber:3", "cheese:3", "ironware:1", "cutstone:2", "rollers:1"];
    items.forEach((k, i) => world.setItem(mid - 2 + (i % 3), mid - 4 + Math.floor(i / 3), cat.itemId(k)!));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean; section: string }; laying: string | null };
    if (open === "belt") inner.selected = { x: mid - 1, y: mid + 2 };
    if (open === "warehouse") inner.selected = { x: mid - 4, y: mid - 4 };
    if (open === "bridgeworks") inner.selected = { x: mid + 1, y: mid - 4 };
    if (open === "drawer") {
      inner.drawer.open = true;
      inner.drawer.section = "machine";
    }
    if (open === "laying") inner.laying = "belt";
    if (open === "paving") inner.laying = "foundation";
    return scene;
  };
}

export const SCENES: Record<string, () => Scene> = {
  bronze: bronze(),
  "bronze-furnace": bronze("furnace"),
  "bronze-picker": bronze("picker"),
  "bronze-mason": bronze("mason"),
  "bronze-camp": bronze("camp"),
  "bronze-storehouse": bronze("storehouse"),
  "bronze-drawer": bronze("drawer"),
  "bronze-info": bronze("info"),
  iron: iron(),
  "iron-belt": iron("belt"),
  "iron-bridgeworks": iron("bridgeworks"),
  "iron-drawer": iron("drawer"),
  "iron-laying": iron("laying"),
  "iron-paving": iron("paving"),
  "iron-warehouse": iron("warehouse"),
  "fire-clay": fireClay(),
  "fire-clay-drawer": fireClay("drawer"),
  "fire-clay-jar": fireClay("jar"),
  "fire-clay-item": fireClay("item"),
  "fire-clay-top": fireClay("top"),
  "fire-clay-camp": fireClay("camp"),
  "fire-clay-sell": fireClay("sell"),
  "fire-clay-spawner": fireClay("spawner"),
  "fire-clay-start": fireClay("start"),
  "fire-clay-locked": fireClay("locked"),
  "fire-clay-info": fireClay("info"),
  "fire-clay-menu": fireClay("main"),
  "fire-clay-resources": fireClay("resources"),
  "fire-clay-declutter": fireClay("declutter"),
  title: () => new TitleScene(),
  game: startedGame(),
  "journal-hint": journalHint,
  "journal-research": journalResearch,
  "journal-full": journalFull,
  "menu-stats": startedGame("stats"),
  "menu-power": startedGame("power"),
  "menu-reset": startedGame("reset"),
  "menu-settings": startedGame("settings"),
  "menu-about": startedGame("about"),
};

/** Draws a scene on a screen as the screenshots do: a few frames so the ground bakes, menus fully in. */
export function render(make: () => Scene, screen: { w: number; h: number; dpr: number }): { canvas: FakeCanvas; scale: number; width: number; height: number } {
  const f = fit(screen.w, screen.h, screen.dpr);
  const canvas = new FakeCanvas(f.deviceW, f.deviceH);
  const ctx = canvas.getContext("2d") as unknown as Draw2D;
  const scenes = new SceneManager(f);
  const scene = make();
  scenes.go(scene);
  for (let i = 0; i < 3; i++) scenes.update(1 / 60);
  if (scene instanceof GameScene) scene.settle();
  scenes.draw({ ctx, gfx: new Gfx(ctx), fit: f });
  return { canvas, scale: f.scale, width: f.width, height: f.height };
}
