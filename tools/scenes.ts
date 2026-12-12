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
  for (const k of ["stone:0", "stone:1", "stone:2", "wood:0", "wood:1", "flint:0", "fibre:0", "tools:0"]) world.discover(world.cat.itemId(k)!);
  world.recipes.add("flint:0+wood:1");
  world.hints.add("stone:4+tools:0");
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
  for (const [chain, n] of [["stone", 3], ["wood", 1], ["tools", 2]] as const) {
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

/** Fire & Clay under way: its spawners, some items and machines around the start; optionally a machine panel or the workbench picker open. */
function fireClay(open?: "panel" | "picker" | "drawer" | "jar" | "item" | "top" | "camp" | "sell" | "spawner" | "start" | "locked" | "info" | MenuPage): () => Scene {
  return () => {
  const cat = gameCatalog();
  const world = World.fromSave(cat, newState(7));
  world.era = 1;
  world.currencies[0] = 37;
  world.currencies[1] = 120;
  // Made so far: enough to open a few machines and workbench merges.
  for (const k of ["stone:1", "stone:2", "wood:1", "clay:0", "clay:1", "clay:2", "grain:1", "bread:0", "bread:1", "pottery:0", "pottery:1"]) world.discover(cat.itemId(k)!);
  const mid = MAP / 2;
  const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
  // The start spawners sit at (-1, -1) and (0, -1).
  spawner("hearth", 1, -1);
  spawner("riverbank", 2, -1);
  spawner("wildgrass", -2, -1);
  const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
  machine("kiln", -4, 1);
  machine("oven", 2, 1);
  machine("workbench", -1, 2);
  machine("quern", 0, 2);
  machine("clamp", 1, 2);
  // A camp beside the workbench, half full.
  world.machines[machine("camp", -2, 2)]!.energy = 22;
  const items = ["clay:1", "water:0", "pottery:2", "bread:1", "ash:1", "grain:1", "reed:1", "ore:0", "figures:0", "brick:1"];
  items.forEach((k, i) => world.setItem(mid - 4 + (i % 4) * 2, mid - 4 + Math.floor(i / 4), cat.itemId(k)!));
  world.recipes.add("clay:1+water:0");
  // A storage jar beside the drying rack, upgraded once, half full of what it made.
  const jar = world.addContainer(cat.containerId("jar")!, mid + 3, mid + 3);
  world.containers[jar]!.level = 1;
  world.containers[jar]!.item = cat.itemId("clay:2")!;
  world.containers[jar]!.count = 9;
  world.addMachine(cat.machineId("dryingrack")!, mid + 2, mid + 3);
  const quern = world.machineAt(mid, mid + 2);
  world.machines[quern]!.buffer = [3];
  world.machines[quern]!.progress = 30;
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  const inner = scene as unknown as { selected: { x: number; y: number } | null; picker: { show(m: number): void }; drawer: { open: boolean }; info: { show(s: { type: "spawner"; kind: number }): void } };
  if (open === "panel") inner.selected = { x: mid, y: mid + 2 };
  if (open === "jar") inner.selected = { x: mid + 3, y: mid + 3 };
  if (open === "item") inner.selected = { x: mid - 4, y: mid - 4 };
  if (open === "camp") inner.selected = { x: mid - 2, y: mid + 2 };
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
    // A made spawner, the camp and the 2 × 2 kiln locked in place; the spawner's panel open, its sell button dimmed.
    spawner("greenhill", 3, -1);
    for (const [x, y] of [[3, -1], [-2, 2], [-4, 1]] as const) world.structureAt(mid + x, mid + y)!.locked = true;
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
  if (open === "picker") inner.picker.show(world.machineAt(mid - 1, mid + 2));
  else if (open && open !== "panel" && open !== "jar" && open !== "item" && open !== "top" && open !== "camp" && open !== "drawer" && open !== "sell" && open !== "spawner" && open !== "start" && open !== "locked" && open !== "info") (scene as unknown as { menu: Menu }).menu.show(open);
  return scene;
  };
}

/**
 * The Bronze Age under way: its spawners, a three-input furnace, a camp,
 * a storehouse and a cart on its way to the furnace; optionally a panel,
 * the build drawer or the cart's info card open.
 */
function bronze(open?: "furnace" | "cart" | "camp" | "storehouse" | "drawer" | "info" | "laying"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(11));
    world.era = 2;
    world.currencies[1] = 40;
    world.currencies[2] = 260;
    for (const k of ["copper:1", "copper:2", "tin:1", "bronze:2", "wheel:3", "olive:0", "honey:0"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("smelter", 1, -1);
    spawner("tinstream", 2, -1);
    spawner("oakwood", -2, -1);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    // A plank floor under the machines that need it, and a little more.
    for (const [x, y] of [[-2, 1], [0, 1], [1, 1], [0, 2], [1, 2], [2, 1], [2, 2], [2, 3], [1, 3], [-1, 1]] as const) world.ground[(mid + y) * 128 + mid + x] = 3;
    // The furnace, fed from the storehouse by a cart; a camp powers both.
    const furnace = world.machines[machine("furnace", 0, 1)]!;
    furnace.buffer = [1, 2, 1];
    const box = world.addContainer(cat.containerId("storehouse")!, mid - 4, mid + 1);
    world.containers[box]!.item = cat.itemId("copper:1")!;
    world.containers[box]!.count = 21;
    const cart = world.machines[machine("cart", -2, 1)]!;
    cart.dir = 1; // right, towards the furnace
    cart.load = cat.itemId("copper:1")!;
    cart.dist = 2;
    cart.progress = 7;
    world.machines[machine("camp", -2, 2)]!.energy = 31;
    const items = ["copper:2", "tin:1", "oak:3", "flax:2", "olive:1", "honey:1", "gold:2", "arms:2", "tablets:0", "iron:1"];
    items.forEach((k, i) => world.setItem(mid - 4 + (i % 4) * 2, mid - 4 + Math.floor(i / 4), cat.itemId(k)!));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean; section: string }; info: { show(s: { type: "machine"; kind: number }): void } };
    if (open === "furnace") inner.selected = { x: mid, y: mid + 1 };
    if (open === "cart") inner.selected = { x: mid - 2, y: mid + 1 };
    if (open === "camp") inner.selected = { x: mid - 2, y: mid + 2 };
    if (open === "storehouse") inner.selected = { x: mid - 4, y: mid + 1 };
    if (open === "drawer" || open === "info") {
      inner.drawer.open = true;
      inner.drawer.section = "machine";
    }
    if (open === "info") inner.info.show({ type: "machine", kind: cat.machineId("cart")! });
    if (open === "laying") (scene as unknown as { laying: string }).laying = "foundation";
    return scene;
  };
}

/**
 * The Iron Age under way: its spawners, a bloomery and forge on stone
 * paving, a camp, and belts carrying ore from the ore pit to the
 * bloomery; optionally a belt's panel, the build drawer or belt laying.
 */
function iron(open?: "belt" | "drawer" | "laying" | "warehouse"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(12));
    world.era = 3;
    world.currencies[2] = 30;
    world.currencies[3] = 340;
    for (const k of ["steel:3", "ironware:3", "timber:3", "leather:2", "rollers:3", "cutstone:3", "runes:4", "cheese:4", "amber:1", "iron:3"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("pinewood", -3, -1);
    spawner("cattle", -1, -1);
    spawner("orepit", -4, 3);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    // Stone paving under the bloomery and forge.
    for (let y = 1; y <= 4; y++) for (let x = 0; x <= 3; x++) world.ground[(mid + y) * 128 + mid + x] = 4;
    const bloomery = world.machines[machine("bloomery", 0, 1)]!;
    bloomery.buffer = [3, 1];
    bloomery.progress = 30;
    world.machines[machine("forge", 2, 3)]!.buffer = [1, 0];
    world.machines[machine("camp", 2, 1)]!.energy = 22;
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
    const items = ["steel:2", "timber:3", "cheese:3", "leather:1", "cutstone:2", "rollers:1", "runes:2", "amber:2"];
    items.forEach((k, i) => world.setItem(mid + 1 + (i % 4), mid - 4 + Math.floor(i / 4), cat.itemId(k)!));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean; section: string }; laying: string | null };
    if (open === "belt") inner.selected = { x: mid - 1, y: mid + 2 };
    if (open === "warehouse") inner.selected = { x: mid - 4, y: mid - 4 };
    if (open === "drawer") {
      inner.drawer.open = true;
      inner.drawer.section = "machine";
    }
    if (open === "laying") inner.laying = "belt";
    return scene;
  };
}

export const SCENES: Record<string, () => Scene> = {
  bronze: bronze(),
  "bronze-furnace": bronze("furnace"),
  "bronze-cart": bronze("cart"),
  "bronze-camp": bronze("camp"),
  "bronze-storehouse": bronze("storehouse"),
  "bronze-drawer": bronze("drawer"),
  "bronze-info": bronze("info"),
  "bronze-laying": bronze("laying"),
  iron: iron(),
  "iron-belt": iron("belt"),
  "iron-drawer": iron("drawer"),
  "iron-laying": iron("laying"),
  "iron-warehouse": iron("warehouse"),
  "fire-clay": fireClay(),
  "fire-clay-panel": fireClay("panel"),
  "fire-clay-picker": fireClay("picker"),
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
