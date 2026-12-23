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
import { recipeKey } from "../src/game/catalog.ts";
import { drag, freeSpot, tap, type GameEvent } from "../src/game/rules.ts";
import { LEVELS } from "../src/game/content.ts";
import { MAP, World, structureKey } from "../src/game/world.ts";
import type { PowerSummary } from "../src/core/power.ts";
import type { Summary } from "../src/core/stats.ts";
import type { Menu, MenuPage } from "../src/menu/menu.ts";
import { BootScene } from "../src/menu/boot.ts";
import { GameScene } from "../src/play/scene.ts";
import { FakeCanvas } from "./fakeCanvas.ts";
import { skipAllLessons } from "../src/game/guide.ts";
import { copySection, sectionCost, stampSection } from "../src/game/section.ts";

export const SCREENS = [
  { name: "phone", w: 412, h: 915, dpr: 2.625 },
  { name: "phone-landscape", w: 915, h: 412, dpr: 2.625 },
  { name: "tablet", w: 768, h: 1024, dpr: 2 },
  { name: "desktop", w: 1920, h: 1080, dpr: 1 },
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
    skipAllLessons(world);
    for (const s of world.spawners) for (let i = 0; i < 4; i++) tap(world, { x: s.x, y: s.y });
    const actions = { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {}, power: () => SAMPLE_POWER };
    // A fixed clock keeps the animals in the same places on every run.
    const scene = new GameScene(world, () => {}, actions, () => 0);
    if (page) (scene as unknown as { menu: Menu }).menu.show(page);
    return scene;
  };
}

/** A fresh game whose only Scree slope just became a Quarry: the toast says pebbles stopped, and how to get them back. */
function lastSpawner(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  skipAllLessons(world);
  const cat = world.cat;
  const scree = world.spawners.find((s) => s.kind === cat.spawnerId("scree"))!;
  const spot = freeSpot(world, { x: scree.x + 2, y: scree.y + 2 })!;
  world.setItem(spot.x, spot.y, cat.itemId("plan:quarry")!);
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  (scene as unknown as { apply(e: GameEvent): void }).apply(drag(world, spot, { x: scree.x, y: scree.y }));
  return scene;
}

/** In Iron: Thickets at every level in a row with their badges, and two level-1 Scree slopes just merged into level 2, its burst going off. */
function levelUp(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  skipAllLessons(world);
  const cat = world.cat;
  world.era = 3;
  const scree = world.spawners.find((s) => s.kind === cat.spawnerId("scree"))!;
  const thicket = cat.spawnerId("thicket")!;
  for (let l = 1; l < LEVELS; l++) {
    const spot = freeSpot(world, { x: scree.x - 3 + l, y: scree.y + 3 })!;
    world.spawners[world.addSpawner(thicket, spot.x, spot.y, 0, 0)]!.level = l;
  }
  const spot = freeSpot(world, { x: scree.x + 2, y: scree.y })!;
  world.addSpawner(scree.kind, spot.x, spot.y, 0, 0);
  scree.level = 1;
  world.spawners[world.spawners.length - 1]!.level = 1;
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  (scene as unknown as { apply(e: GameEvent): void }).apply(drag(world, spot, { x: scree.x, y: scree.y }));
  for (let i = 0; i < 9; i++) scene.update(1 / 60);
  return scene;
}

/** The journal early on: one recipe made, one hint bought, enough shells for the next. */
function journalHint(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  skipAllLessons(world);
  // Fire:1 merged from two sparks, so a hint for wood + fire:1 is ready to buy.
  for (const k of ["stone:0", "stone:1", "stone:2", "wood:0", "wood:1", "flint:0", "flint:1", "fibre:0", "fire:0", "fire:1"]) world.discover(world.cat.itemId(k)!);
  world.recipes.add(recipeKey("flint:1", "stone:1"));
  world.hints.add(recipeKey("fire:0", "fibre:1"));
  world.currencies[0] = 70;
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  (scene as unknown as { journal: { show(): void } }).journal.show();
  return scene;
}

/** The journal in Fire & Clay with every recipe of both eras made: full recipe columns with their dividers. */
function journalFull(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  skipAllLessons(world);
  const cat = world.cat;
  world.era = 1;
  for (const c of cat.chains) if (c.era <= 1) for (let l = 0; l < 4; l++) world.discover(c.first + l);
  for (const r of cat.recipes) if (r.era <= 1) world.recipes.add(r.key);
  for (const b of cat.builds) if (b.era <= 1) world.built.add(structureKey(cat, b.out));
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  (scene as unknown as { journal: { show(): void } }).journal.show();
  return scene;
}

/** The journal's Structures tab in Bronze: every structure of the first three eras made, the start spawner a level up. */
function journalStructures(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  skipAllLessons(world);
  const cat = world.cat;
  world.era = 2;
  for (const c of cat.chains) if (c.era <= 2) for (let l = 0; l < LEVELS; l++) world.discover(c.first + l);
  for (const b of [...cat.builds, ...cat.upgrades]) if (b.era <= 2) world.built.add(structureKey(cat, b.out));
  world.spawners[0]!.level = 1;
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  const journal = (scene as unknown as { journal: { show(): void; showTab(tab: string): void } }).journal;
  journal.show();
  journal.showTab("structures");
  return scene;
}

/** A new game showing the guide's first card. */
function guideStart(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  scene.update(0.02);
  return scene;
}

/** The journal's Guide tab, in the Iron Age with every lesson up to it shown. */
function journalGuide(): Scene {
  const world = World.fromSave(gameCatalog(), newState(7));
  const cat = world.cat;
  world.era = 3;
  for (const c of cat.chains) for (let l = 0; l < LEVELS; l++) world.discover(c.first + l);
  for (const b of [...cat.builds, ...cat.upgrades]) world.built.add(structureKey(cat, b.out));
  skipAllLessons(world);
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  const journal = (scene as unknown as { journal: { show(): void; showTab(tab: string): void } }).journal;
  journal.show();
  journal.showTab("guide");
  return scene;
}

/** Fire & Clay under way: its spawners, camps boosting the spawners they touch, some items and a jar; optionally a panel, the drawer or a menu open. */
function fireClay(open?: "jar" | "item" | "top" | "camp" | "sell" | "spawner" | "start" | "locked" | "info" | MenuPage): () => Scene {
  return () => {
  const cat = gameCatalog();
  const world = World.fromSave(cat, newState(7));
  skipAllLessons(world);
  world.era = 1;
  world.currencies[0] = 37;
  world.currencies[1] = 120;
  for (const k of ["stone:1", "stone:2", "wood:1", "fire:3", "clay:0", "clay:1", "clay:2", "grain:1", "grain:3", "grain:4", "pottery:0", "pottery:1", "tin:0", "ore:0", "plan:well"]) world.discover(cat.itemId(k)!);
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
  const items = ["clay:1", "water:0", "pottery:2", "grain:4", "ash:1", "tin:0", "berries:1", "ore:0", "fire:2", "plan:well"];
  items.forEach((k, i) => world.setItem(mid - 4 + (i % 4) * 2, mid - 4 + Math.floor(i / 4), cat.itemId(k)!));
  world.recipes.add("clay:1+water:1");
  // A storage jar at level 1, half full of clay.
  const jar = world.addContainer(cat.containerId("jar")!, mid + 3, mid + 3);
  world.containers[jar]!.level = 1;
  world.containers[jar]!.held = [{ item: cat.itemId("clay:2")!, count: 9 }];
  const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
  const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean }; info: { show(s: { type: "spawner"; kind: number }): void } };
  if (open === "jar") inner.selected = { x: mid + 3, y: mid + 3 };
  if (open === "item") inner.selected = { x: mid - 4, y: mid - 4 };
  if (open === "camp") inner.selected = { x: mid + 1, y: mid };
  if (open === "top") {
    // A top item.
    world.setItem(mid + 3, mid - 3, cat.itemId("clay:6")!);
    inner.selected = { x: mid + 3, y: mid - 3 };
  }
  if (open === "info") {
    inner.info.show({ type: "spawner", kind: cat.spawnerId("riverbank")! });
  }
  // A made spawner paid back in two currencies, or a start spawner, opened by a long press.
  if (open === "spawner") {
    spawner("well", 3, -1);
    inner.selected = { x: mid + 3, y: mid - 1 };
  }
  if (open === "start") inner.selected = { x: mid + 1, y: mid - 1 };
  if (open === "locked") {
    // A made spawner, a camp and the jar locked in place; the spawner's panel open, its sell button dimmed.
    spawner("well", 3, -1);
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
  if (open && open !== "jar" && open !== "item" && open !== "top" && open !== "camp" && open !== "sell" && open !== "spawner" && open !== "start" && open !== "locked" && open !== "info") (scene as unknown as { menu: Menu }).menu.show(open);
  return scene;
  };
}

/**
 * The Bronze Age under way: the Bronze furnace between the Riverbank and
 * the Tin river, a Workbench set to awls beside it, camps powering
 * both, and a storehouse; optionally a panel, the build drawer or the
 * Bronze furnace's info card open.
 */
function bronze(open?: "furnace" | "workbench" | "camp" | "storehouse" | "info"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(11));
    skipAllLessons(world);
    world.era = 2;
    world.currencies[1] = 40;
    world.currencies[2] = 260;
    for (const k of ["ore:0", "ore:1", "ore:2", "tin:0", "tin:1", "bronze:0", "bronze:1", "bronze:2", "arms:1", "wheel:2", "oak:1", "cutstone:1"]) world.discover(cat.itemId(k)!);
    world.recipes.add("bronze:1+wood:2");
    const mid = MAP / 2;
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("riverbank", 1, -1);
    spawner("tinriver", 2, 0);
    spawner("oakwood", -2, -1);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    // The Bronze furnace takes malachite and tin from the spawners touching it.
    const furnace = world.machines[machine("furnace", 1, 0)]!;
    furnace.buffer = [1, 1];
    furnace.progress = 20;
    machine("workbench", 0, 0);
    machine("kiln", 0, -1);
    // An awl dropped on the Workbench sets it to awls: bronze drops + twig bundles, a recipe made by hand.
    world.setItem(mid - 1, mid, cat.itemId("arms:0")!);
    drag(world, { x: mid - 1, y: mid }, { x: mid, y: mid });
    world.machines[machine("camp", 1, 1)]!.energy = 31;
    world.machines[machine("camp", 0, 1)]!.energy = 12;
    // A storehouse of malachite.
    const box = world.addContainer(cat.containerId("storehouse")!, mid - 4, mid + 1);
    world.containers[box]!.held = [{ item: cat.itemId("ore:0")!, count: 12 }];
    const items = ["ore:2", "tin:1", "oak:3", "bronze:1", "arms:1", "arms:2", "cutstone:1", "wheel:0", "pottery:2", "ash:0"];
    items.forEach((k, i) => world.setItem(mid - 4 + (i % 4) * 2, mid - 4 + Math.floor(i / 4), cat.itemId(k)!));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean }; info: { show(s: { type: "machine"; kind: number }): void } };
    if (open === "furnace") inner.selected = { x: mid + 1, y: mid };
    if (open === "workbench") inner.selected = { x: mid, y: mid };
    if (open === "camp") inner.selected = { x: mid + 1, y: mid + 1 };
    if (open === "storehouse") inner.selected = { x: mid - 4, y: mid + 1 };
    if (open === "info") inner.info.show({ type: "machine", kind: cat.machineId("furnace")! });
    return scene;
  };
}

/**
 * The Iron Age under way: its spawners, a Bloomery fed by belts from the
 * Ore pit, a Smithy and a Forge made for setts on stone paving around a
 * camp, and a Mason's lodge between two camps; optionally a panel, the
 * build drawer, or belt or paving laying.
 */
function iron(open?: "belt" | "drawer" | "laying" | "paving" | "warehouse" | "guide" | "guide-hammer" | "guide-drawer"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(12));
    skipAllLessons(world);
    world.era = 3;
    world.currencies[2] = 30;
    world.currencies[3] = 340;
    for (const k of ["steel:3", "ironware:3", "timber:3", "rollers:3", "cutstone:3", "cheese:4", "iron:3", "arms:2"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("pinewood", -3, -1);
    spawner("cattle", -1, -1);
    spawner("orepit", -3, 1);
    spawner("scree", 3, -3);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    // Stone paving under the machines.
    for (let y = 1; y <= 2; y++) for (let x = -1; x <= 2; x++) world.ground[(mid + y) * MAP + mid + x] = 4;
    for (let x = 1; x <= 2; x++) world.ground[(mid - 3) * MAP + mid + x] = 4;
    const bloomery = world.machines[machine("bloomery", 0, 1)]!;
    bloomery.buffer = [1, 1];
    bloomery.progress = 30;
    machine("smithy", -1, 2);
    machine("forge", 1, 2);
    world.setItem(mid + 2, mid + 2, cat.itemId("cutstone:2")!);
    drag(world, { x: mid + 2, y: mid + 2 }, { x: mid + 1, y: mid + 2 });
    // One camp powers the Bloomery, the Smithy and the Forge, two more the Mason's lodge.
    world.machines[machine("camp", 0, 2)]!.energy = 22;
    world.machines[machine("camp", 1, -2)]!.energy = 9;
    world.machines[machine("camp", 2, -2)]!.energy = 14;
    machine("mason", 2, -3);
    // Belts from the ore pit to the bloomery.
    const belt = (x: number, y: number, dir: number, load?: string, progress = 0) => {
      const m = world.machines[machine("belt", x, y)]!;
      m.dir = dir;
      if (load) {
        m.load = cat.itemId(load)!;
        m.progress = progress;
      }
    };
    belt(-2, 1, 1, "iron:0", 4);
    belt(-1, 1, 1, "ash:0", 7);
    world.addContainer(cat.containerId("warehouse")!, mid - 4, mid - 4);
    const items = ["steel:2", "timber:3", "cheese:3", "ironware:1", "cutstone:2", "rollers:1"];
    items.forEach((k, i) => world.setItem(mid - 2 + (i % 3), mid - 4 + Math.floor(i / 3), cat.itemId(k)!));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean }; laying: string | null };
    if (open === "belt") inner.selected = { x: mid - 1, y: mid + 1 };
    if (open === "warehouse") inner.selected = { x: mid - 4, y: mid - 4 };
    if (open === "drawer") inner.drawer.open = true;
    if (open === "laying") inner.laying = "belt";
    if (open === "paving") inner.laying = "foundation";
    // The guide: the stone paving card, then its pointer on the hammer and in the drawer.
    const paving = { type: "foundation" as const, era: 3 };
    const guided = scene as unknown as { lessonCard: { show(l: unknown, points: boolean): void }; point(l: unknown): void };
    if (open === "guide") guided.lessonCard.show(paving, true);
    if (open === "guide-hammer" || open === "guide-drawer") guided.point(paving);
    if (open === "guide-drawer") inner.drawer.open = true;
    return scene;
  };
}

/**
 * The Classical Age under way: its spawners, a Hopper fed by belts from
 * two spawners through a divider, a Forge and the Toolsmith beside it on
 * paving, every new item lying about; optionally a panel or the build
 * drawer.
 */
function classical(open?: "hopper" | "divider" | "drawer" | "items" | "info"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(14));
    skipAllLessons(world);
    world.era = cat.eras.findIndex((e) => e.id === "classical");
    world.currencies[world.era] = 120;
    for (const k of ["marble:3", "wine:3", "lead:3", "gears:3", "glass:3", "automaton:3", "steel:2", "timber:2"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("marblequarry", -3, -3);
    spawner("vineyard", -1, -3);
    spawner("leadmine", 1, -3);
    spawner("terraces", 3, -3);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    for (let y = 0; y <= 2; y++) for (let x = 0; x <= 3; x++) world.ground[(mid + y) * MAP + mid + x] = 4;
    const belt = (key: string, x: number, y: number, dir: number, load?: string) => {
      const m = world.machines[machine(key, x, y)]!;
      m.dir = dir;
      if (load) {
        m.load = cat.itemId(load)!;
        m.progress = 3;
      }
    };
    // Lead and marble down to a divider, which splits them into the hopper and a belt beside it.
    belt("belt", -3, -2, 0, "marble:0");
    belt("belt", -3, -1, 1);
    belt("belt", -2, -1, 1, "lead:0");
    belt("divider", -1, -1, 1);
    belt("belt", -1, 0, 0, "marble:0");
    const hopper = world.addContainer(cat.containerId("hopper")!, mid, mid - 1);
    world.containers[hopper]!.held = [
      { item: cat.itemId("marble:0")!, count: 9 },
      { item: cat.itemId("lead:0")!, count: 4 },
      { item: cat.itemId("steel:0")!, count: 12 },
    ];
    world.machines[machine("toolsmith", 1, 0)]!.buffer = [1, 0];
    world.machines[machine("camp", 2, 0)]!.energy = 30;
    machine("doubleforge", 3, 0);
    machine("millwright", 2, 1);
    const items = ["marble", "wine", "lead", "gears", "glass", "automaton"];
    const levels = open === "items" ? [0, 1, 2, 3, 4, 5, 6] : [0, 3, 6];
    items.forEach((k, i) => levels.forEach((l, j) => world.setItem(mid - 4 + j, mid + 1 + i, cat.itemId(`${k}:${l}`)!)));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; drawer: { open: boolean }; info: { show(s: { type: "container"; kind: number }): void } };
    if (open === "hopper") inner.selected = { x: mid, y: mid - 1 };
    if (open === "divider") inner.selected = { x: mid - 1, y: mid - 1 };
    if (open === "drawer") inner.drawer.open = true;
    if (open === "info") inner.info.show({ type: "container", kind: cat.containerId("hopper")! });
    return scene;
  };
}

/**
 * The Medieval Age under way: its spawners, a Double forge and a Trip
 * hammer on paving beside a camp, a Boiler whose reach covers them, every
 * new item lying about; optionally a panel.
 */
function medieval(open?: "boiler" | "doubleforge" | "items" | "info"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(15));
    skipAllLessons(world);
    world.era = cat.eras.findIndex((e) => e.id === "medieval");
    world.currencies[world.era] = 140;
    for (const k of ["wool:3", "peat:3", "lime:3", "window:3", "clockwork:3", "plate:3", "gears:2", "glass:2"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const items = ["wool", "peat", "lime", "window", "clockwork", "plate"];
    if (open === "items") {
      // Every level of every new chain, on the land.
      items.forEach((k, i) => [0, 1, 2, 3, 4, 5, 6].forEach((l) => world.setItem(mid - 4 + l, mid - 3 + i, cat.itemId(`${k}:${l}`)!)));
      return new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    }
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("sheepfold", -3, -3);
    spawner("peatbog", -1, -3);
    spawner("limepit", 1, -3);
    spawner("flock", 3, -3);
    spawner("deepbog", -3, -1);
    spawner("limequarry", -1, -1);
    const machine = (key: string, x: number, y: number) => world.addMachine(cat.machineId(key)!, mid + x, mid + y);
    for (let y = -1; y <= 2; y++) for (let x = 0; x <= 3; x++) world.ground[(mid + y) * MAP + mid + x] = 4;
    world.machines[machine("camp", 1, 0)]!.energy = 30;
    machine("doubleforge", 2, 0);
    world.machines[machine("triphammer", 1, 1)]!.buffer = [1, 1];
    machine("glassworks", 0, 0);
    machine("mechanic", 3, 1);
    machine("boiler", 2, -1);
    items.forEach((k, i) => [0, 3, 6].forEach((l, j) => world.setItem(mid - 4 + j, mid + 1 + i, cat.itemId(`${k}:${l}`)!)));
    const scene = new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    const inner = scene as unknown as { selected: { x: number; y: number } | null; info: { show(s: { type: "machine"; kind: number }): void } };
    if (open === "boiler") inner.selected = { x: mid + 2, y: mid - 1 };
    if (open === "doubleforge") inner.selected = { x: mid + 2, y: mid };
    if (open === "info") inner.info.show({ type: "machine", kind: cat.machineId("boiler")! });
    return scene;
  };
}

/**
 * The Steam Age under way: its spawners, a Boiler fed coal over a bridge
 * that a line of cement crosses, the new machines within its reach, every
 * new item lying about; optionally a panel.
 */
function steam(open?: "bridge" | "boiler" | "items" | "info" | "bridge-info" | "drawer" | "laying"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(15));
    skipAllLessons(world);
    world.era = cat.eras.findIndex((e) => e.id === "steam");
    world.currencies[world.era] = 140;
    for (const k of ["coal:3", "cotton:3", "cement:3", "piston:3", "rail:3", "gauge:3", "piston:1", "rail:2", "window:2", "clockwork:2"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const items = ["coal", "cotton", "cement", "piston", "rail", "gauge"];
    const game = () => new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    if (open === "items") {
      // Every level of every new chain, on the land.
      items.forEach((k, i) => [0, 1, 2, 3, 4, 5, 6].forEach((l) => world.setItem(mid - 4 + l, mid - 3 + i, cat.itemId(`${k}:${l}`)!)));
      return game();
    }
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    spawner("coalpit", -4, -1);
    spawner("cottonpatch", -4, -3);
    spawner("marlpit", -2, -3);
    spawner("coalmine", 0, -3);
    spawner("cottonfield", 1, -3);
    spawner("cementworks", 3, -3);
    const machine = (key: string, x: number, y: number) => world.machines[world.addMachine(cat.machineId(key)!, mid + x, mid + y)]!;
    for (let y = -2; y <= 1; y++) for (let x = 0; x <= 3; x++) world.ground[(mid + y) * MAP + mid + x] = 4;
    // Coal runs right to the Boiler, cement down over it.
    const belt = (key: string, x: number, y: number, dir: number, load?: string) => {
      const m = machine(key, x, y);
      m.dir = dir;
      if (load) {
        m.load = cat.itemId(load)!;
        m.progress = 4;
      }
    };
    belt("fastbelt", -3, -1, 1, "coal:0");
    belt("fastbelt", -1, -1, 1);
    belt("belt", -2, -2, 0, "cement:0");
    belt("belt", -2, 0, 0, "cement:0");
    const bridge = machine("bridge", -2, -1);
    Object.assign(bridge, { dir: 1, load: cat.itemId("coal:0")!, progress: 7 });
    bridge.cross = { dir: 0, load: cat.itemId("cement:0")!, progress: 2 };
    machine("boiler", 0, -1).energy = 150;
    machine("glazier", 1, -2);
    machine("clockmaker", 2, -2);
    machine("rollingmill", 2, 0).buffer = [1, 1];
    items.forEach((k, i) => [0, 3, 6].forEach((l, j) => world.setItem(mid - 4 + i, mid + 2 + j, cat.itemId(`${k}:${l}`)!)));
    const scene = game();
    const inner = scene as unknown as { selected: { x: number; y: number } | null; info: { show(s: { type: "machine"; kind: number }): void }; drawer: { open: boolean }; laying: string | null; layKind: number };
    if (open === "bridge") inner.selected = { x: mid - 2, y: mid - 1 };
    if (open === "boiler") inner.selected = { x: mid, y: mid - 1 };
    if (open === "info") inner.info.show({ type: "machine", kind: cat.machineId("boiler")! });
    if (open === "bridge-info") inner.info.show({ type: "machine", kind: cat.machineId("bridge")! });
    if (open === "drawer") inner.drawer.open = true;
    if (open === "laying") {
      inner.laying = "belt";
      inner.layKind = cat.machineId("bridge")!;
    }
    return scene;
  };
}

/**
 * The Electric Age under way: its spawners, a Generator and a Battery on a
 * line of poles, machines round each pole and none beside a camp, a sorter
 * parting spikes from rings; optionally a panel, a card or the menu.
 */
function electric(open?: "pole" | "pole-lone" | "sorter" | "sorter-unset" | "battery" | "assembler" | "items" | "pole-info" | "sorter-info" | "battery-info" | "assembler-info" | "generator-info" | "drawer" | "laying" | "laying-sorter"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(15));
    skipAllLessons(world);
    world.era = cat.eras.findIndex((e) => e.id === "electric");
    world.currencies[world.era] = 140;
    for (const k of ["rubber:3", "paper:3", "porcelain:3", "porcelain:0", "wire:0", "wire:3", "motor:0", "motor:2", "motor:4", "switch:3", "wire:2", "rail:0", "piston:1", "gauge:1", "ore:0", "rubber:0"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const items = ["rubber", "paper", "porcelain", "wire", "motor", "switch"];
    const game = () => new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    if (open === "items") {
      items.forEach((k, i) => [0, 1, 2, 3, 4, 5, 6].forEach((l) => world.setItem(mid - 4 + l, mid - 3 + i, cat.itemId(`${k}:${l}`)!)));
      return game();
    }
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    ["rubbertree", "pulpvat", "kaolinpit", "rubberplantation", "papermill", "porcelainworks"].forEach((k, i) => spawner(k, -4 + i, -4));
    const machine = (key: string, x: number, y: number) => world.machines[world.addMachine(cat.machineId(key)!, mid + x, mid + y)]!;
    for (let y = -2; y <= 2; y++) for (let x = -4; x <= 3; x++) world.ground[(mid + y) * MAP + mid + x] = 4;
    machine("generator", -4, -2).energy = 700;
    machine("powerpole", -1, -1);
    machine("powerpole", 3, 0);
    machine("battery", 3, -3).energy = 900;
    const run = (key: string, x: number, y: number) => {
      const m = machine(key, x, y);
      m.buffer = m.inputs.map(() => 2);
      m.progress = 12;
    };
    run("engineworks", -2, -2);
    run("railworks", 0, -2);
    run("instrumentmaker", 1, 0);
    world.recipes.add(cat.recipes.find((r) => r.out.item === cat.itemId("wire:0")!)!.key);
    const assembler = machine("assembler", 2, 1);
    world.setMerge(world.machines.indexOf(assembler), cat.itemId("ore:2")!, cat.itemId("rubber:1")!);
    assembler.buffer = [4, 1];
    // Two kinds on one belt, parted by the sorter.
    const belt = (key: string, x: number, y: number, dir: number, load?: string) => {
      const m = machine(key, x, y);
      m.dir = dir;
      if (load) Object.assign(m, { load: cat.itemId(load)!, progress: 4 });
      return m;
    };
    belt("belt", -4, 1, 1, "rail:0");
    belt("belt", -3, 1, 1, "piston:0");
    if (open !== "sorter-unset") belt("sorter", -2, 1, 1).pick = cat.itemId("rail:0")!;
    else belt("sorter", -2, 1, 1);
    belt("belt", -1, 1, 1, "rail:0");
    belt("belt", -2, 0, 3);
    belt("belt", -2, 2, 0, "piston:0");
    if (open === "pole-lone") machine("powerpole", -4, 3 + 2);
    items.forEach((k, i) => world.setItem(mid - 4 + i, mid + 3, cat.itemId(`${k}:${i}`)!));
    const scene = game();
    const inner = scene as unknown as { selected: { x: number; y: number } | null; info: { show(s: { type: "machine"; kind: number }): void }; drawer: { open: boolean }; laying: string | null; layKind: number };
    const spots: Record<string, [number, number]> = { pole: [-1, -1], "pole-lone": [-4, 5], sorter: [-2, 1], "sorter-unset": [-2, 1], battery: [3, -3], assembler: [2, 1] };
    const spot = open && spots[open];
    if (spot) inner.selected = { x: mid + spot[0], y: mid + spot[1] };
    const cards: Record<string, string> = { "pole-info": "powerpole", "sorter-info": "sorter", "battery-info": "battery", "assembler-info": "assembler", "generator-info": "generator" };
    const card = open && cards[open];
    if (card) inner.info.show({ type: "machine", kind: cat.machineId(card)! });
    if (open === "drawer") inner.drawer.open = true;
    if (open === "laying" || open === "laying-sorter") {
      inner.laying = "belt";
      inner.layKind = cat.machineId(open === "laying" ? "powerpole" : "sorter")!;
    }
    return scene;
  };
}

/**
 * The Industrial Age under way: its spawners, a Power station fed with oil
 * through an air tube, its machines round a pole and a robot arm filling a
 * warehouse; optionally a panel, a card or the menu.
 */
function industrial(open?: "items" | "arm" | "arm-unset" | "arm-place" | "tube" | "tube-lone" | "station" | "arm-info" | "tube-info" | "station-info" | "oil-info" | "drawer" | "laying"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(16));
    skipAllLessons(world);
    world.era = cat.eras.findIndex((e) => e.id === "industrial");
    world.currencies[world.era] = 140;
    for (const k of ["oil:3", "aluminium:3", "concrete:3", "plastic:2", "car:1", "control:4", "switch:0", "switch:1", "wire:5", "motor:3", "ore:0", "rubber:0", "piston:0", "wire:0", "gauge:0", "marble:0", "motor:0"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const items = ["oil", "aluminium", "concrete", "plastic", "car", "control"];
    const game = () => new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    if (open === "items") {
      items.forEach((k, i) => [0, 1, 2, 3, 4, 5, 6].forEach((l) => world.setItem(mid - 4 + l, mid - 3 + i, cat.itemId(`${k}:${l}`)!)));
      return game();
    }
    const spawner = (key: string, x: number, y: number) => world.addSpawner(cat.spawnerId(key)!, mid + x, mid + y, 8, 0);
    ["oilwell", "bauxitepit", "gravelpit", "oilfield", "smeltery", "mixingplant"].forEach((k, i) => spawner(k, -4 + i, -4));
    const machine = (key: string, x: number, y: number) => world.machines[world.addMachine(cat.machineId(key)!, mid + x, mid + y)]!;
    for (let y = -2; y <= 2; y++) for (let x = -4; x <= 3; x++) world.ground[(mid + y) * MAP + mid + x] = 4;
    const tube = (x: number, y: number, dir: number, load?: string, progress = 1) => {
      const m = machine("airtube", x, y);
      m.dir = dir;
      if (load) Object.assign(m, { load: cat.itemId(load)!, progress });
    };
    // Oil down past two rows of machines, under them.
    tube(-4, -3, 0, "oil:0");
    machine("assembler", -4, -2);
    machine("powerpole", -4, -1);
    tube(-4, 0, 0, "oil:0", 4);
    machine("powerstation", -4, 1).energy = 2600;
    const run = (key: string, x: number, y: number) => {
      const m = machine(key, x, y);
      m.buffer = m.inputs.map(() => 2);
      m.progress = 12;
    };
    run("wiremill", -2, -1);
    run("motorworks", 0, -1);
    run("switchworks", 2, -1);
    machine("powerpole", 0, 0);
    const arm = machine("robotarm", -1, 1);
    if (open !== "arm-unset") Object.assign(arm, { pick: cat.itemId("wire:0")!, to: { dx: 3, dy: 1 }, load: cat.itemId("wire:0")!, progress: 9 });
    world.containers[world.addContainer(cat.containerId("warehouse")!, mid + 2, mid + 2)]!.held = [{ item: cat.itemId("wire:0")!, count: 7 }];
    world.setItem(mid - 2, mid, cat.itemId("wire:0")!);
    // Sideways, with things lying between the ends.
    tube(-3, 2, 1);
    world.setItem(mid - 2, mid + 2, cat.itemId("concrete:2")!);
    tube(0, 2, 1, "aluminium:1", 4);
    if (open === "tube-lone") tube(3, 0, 3);
    items.forEach((k, i) => world.setItem(mid - 4 + i, mid + 3, cat.itemId(`${k}:${i}`)!));
    const scene = game();
    const inner = scene as unknown as { selected: { x: number; y: number } | null; info: { show(s: { type: "machine" | "item"; kind: number }): void }; drawer: { open: boolean }; laying: string | null; layKind: number };
    const spots: Record<string, [number, number]> = { arm: [-1, 1], "arm-unset": [-1, 1], "arm-place": [-1, 1], tube: [-3, 2], "tube-lone": [3, 0], station: [-4, 1] };
    const spot = open && spots[open];
    if (spot) inner.selected = { x: mid + spot[0], y: mid + spot[1] };
    const cards: Record<string, string> = { "arm-info": "robotarm", "tube-info": "airtube", "station-info": "powerstation" };
    const card = open && cards[open];
    if (card) inner.info.show({ type: "machine", kind: cat.machineId(card)! });
    if (open === "oil-info") inner.info.show({ type: "item", kind: cat.itemId("oil:1")! });
    if (open === "drawer") inner.drawer.open = true;
    if (open === "arm-place") inner.laying = "place";
    if (open === "laying") {
      inner.laying = "belt";
      inner.layKind = cat.machineId("airtube")!;
    }
    return scene;
  };
}

/**
 * The Digital Age under way: its spawners, a Reactor, its machines round a
 * pole and a Launch pad filling a warehouse far off; optionally a panel, a
 * card, the menu or a section being copied.
 */
function digital(open?: "items" | "pad" | "pad-place" | "outline" | "outline-lifted" | "copy-mark" | "copy-stamp" | "copy-blocked" | "reactor" | "pad-info" | "reactor-info" | "works-info" | "uranium-info" | "drawer" | "guide"): () => Scene {
  return () => {
    const cat = gameCatalog();
    const world = World.fromSave(cat, newState(16));
    skipAllLessons(world);
    world.era = cat.eras.findIndex((e) => e.id === "digital");
    world.currencies[world.era] = 140;
    for (const k of ["cutstone:2", "silicon:3", "rareearth:3", "uranium:3", "circuit:3", "computer:3", "drone:1", "plastic:5", "control:4", "car:2", "oil:1", "wine:0", "wire:0", "paper:0", "motor:0", "aluminium:0"]) world.discover(cat.itemId(k)!);
    const mid = MAP / 2;
    const items = ["silicon", "rareearth", "uranium", "circuit", "computer", "drone"];
    const game = () => new GameScene(world, () => {}, { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => SAMPLE_STATS, exportStats: () => {} }, () => 0);
    if (open === "items") {
      items.forEach((k, i) => [0, 1, 2, 3, 4, 5, 6].forEach((l) => world.setItem(mid - 4 + l, mid - 3 + i, cat.itemId(`${k}:${l}`)!)));
      return game();
    }
    ["quartzcave", "rareearthquarry", "uraniummine", "siliconfoundry", "separationplant", "enrichmentplant"].forEach((k, i) => world.addSpawner(cat.spawnerId(k)!, mid - 4 + i, mid - 4, 8, 0));
    const machine = (key: string, x: number, y: number) => world.machines[world.addMachine(cat.machineId(key)!, mid + x, mid + y)]!;
    for (let y = -2; y <= 0; y++) for (let x = -4; x <= 3; x++) world.ground[(mid + y) * MAP + mid + x] = 4;
    machine("reactor", -4, -2).energy = 9000;
    machine("powerpole", -2, -2);
    const run = (key: string, x: number, y: number) => {
      const m = machine(key, x, y);
      m.buffer = m.inputs.map(() => 2);
      m.progress = 12;
    };
    run("plasticsworks", -4, 0);
    run("controlworks", -2, 0);
    run("carworks", 0, -2);
    const pad = machine("launchpad", 0, 0);
    Object.assign(pad, { pick: cat.itemId("plastic:0")!, to: { dx: 3, dy: 3 }, load: cat.itemId("plastic:0")!, progress: 9 });
    world.containers[world.addContainer(cat.containerId("warehouse")!, mid + 3, mid + 3)]!.held = [{ item: cat.itemId("plastic:0")!, count: 7 }];
    const arm = machine("robotarm", 2, -1);
    Object.assign(arm, { pick: cat.itemId("car:0")!, to: { dx: 1, dy: 1 } });
    items.forEach((k, i) => world.setItem(mid - 4 + i, mid + 4, cat.itemId(`${k}:${i}`)!));
    const at = { x: mid - 4, y: mid + 1 };
    const section = copySection(world, { x: mid - 2, y: mid - 2, w: 5, h: 3 })!;
    if (open !== "copy-blocked") {
      const cost = sectionCost(world, section, at);
      cost.money.forEach((m, e) => (world.currencies[e]! += m));
      cost.items.forEach((c, i) => {
        for (let n = 0; n < c.count; n++) world.setItem(mid + 1 + i, mid - 3 - n, c.item);
      });
    }
    if (open === "outline" || open === "outline-lifted") stampSection(world, section, at);
    if (open === "outline-lifted") machine("robotarm", -3, -2);
    const scene = game();
    const inner = scene as unknown as {
      selected: { x: number; y: number } | null;
      info: { show(s: { type: "machine" | "item"; kind: number }): void };
      drawer: { open: boolean };
      laying: string | null;
      outline: { x: number; y: number } | null;
      markFrom: { x: number; y: number } | null;
      section: unknown;
      stampAt: { x: number; y: number } | null;
    };
    const spots: Record<string, [number, number]> = { pad: [0, 0], "pad-place": [0, 0], reactor: [-4, -2], "outline-lifted": [-3, -2] };
    const spot = open && spots[open];
    if (spot) inner.selected = { x: mid + spot[0], y: mid + spot[1] };
    const cards: Record<string, string> = { "pad-info": "launchpad", "reactor-info": "reactor", "works-info": "plasticsworks" };
    const card = open && cards[open];
    if (card) inner.info.show({ type: "machine", kind: cat.machineId(card)! });
    if (open === "uranium-info") inner.info.show({ type: "item", kind: cat.itemId("uranium:1")! });
    if (open === "drawer") inner.drawer.open = true;
    if (open === "pad-place") inner.laying = "place";
    if (open === "outline") inner.outline = { x: at.x + 4, y: at.y + 1 };
    if (open === "guide") (scene as unknown as { lessonCard: { show(l: unknown, points: boolean): void } }).lessonCard.show({ type: "copy" }, true);
    if (open === "copy-mark") {
      inner.laying = "mark";
      inner.markFrom = { x: mid - 2, y: mid - 2 };
    }
    if (open === "copy-stamp" || open === "copy-blocked") Object.assign(inner, { laying: "stamp", section, stampAt: open === "copy-stamp" ? at : { x: at.x + 3, y: at.y + 1 } });
    return scene;
  };
}

export const SCENES: Record<string, () => Scene> = {
  classical: classical(),
  "classical-items": classical("items"),
  "classical-hopper": classical("hopper"),
  "classical-divider": classical("divider"),
  "classical-drawer": classical("drawer"),
  "classical-info": classical("info"),
  medieval: medieval(),
  "medieval-items": medieval("items"),
  "medieval-boiler": medieval("boiler"),
  "medieval-doubleforge": medieval("doubleforge"),
  "medieval-info": medieval("info"),
  steam: steam(),
  "steam-items": steam("items"),
  "steam-bridge": steam("bridge"),
  "steam-boiler": steam("boiler"),
  "steam-info": steam("info"),
  "steam-bridge-info": steam("bridge-info"),
  "steam-drawer": steam("drawer"),
  "steam-laying": steam("laying"),
  electric: electric(),
  "electric-items": electric("items"),
  "electric-pole": electric("pole"),
  "electric-pole-lone": electric("pole-lone"),
  "electric-sorter": electric("sorter"),
  "electric-sorter-unset": electric("sorter-unset"),
  "electric-battery": electric("battery"),
  "electric-assembler": electric("assembler"),
  "electric-pole-info": electric("pole-info"),
  "electric-sorter-info": electric("sorter-info"),
  "electric-battery-info": electric("battery-info"),
  "electric-assembler-info": electric("assembler-info"),
  "electric-generator-info": electric("generator-info"),
  "electric-drawer": electric("drawer"),
  "electric-laying": electric("laying"),
  "electric-laying-sorter": electric("laying-sorter"),
  industrial: industrial(),
  "industrial-items": industrial("items"),
  "industrial-arm": industrial("arm"),
  "industrial-arm-unset": industrial("arm-unset"),
  "industrial-arm-place": industrial("arm-place"),
  "industrial-tube": industrial("tube"),
  "industrial-tube-lone": industrial("tube-lone"),
  "industrial-station": industrial("station"),
  "industrial-arm-info": industrial("arm-info"),
  "industrial-tube-info": industrial("tube-info"),
  "industrial-station-info": industrial("station-info"),
  "industrial-oil-info": industrial("oil-info"),
  "industrial-drawer": industrial("drawer"),
  "industrial-laying": industrial("laying"),
  digital: digital(),
  "digital-items": digital("items"),
  "digital-pad": digital("pad"),
  "digital-pad-place": digital("pad-place"),
  "digital-outline": digital("outline"),
  "digital-outline-lifted": digital("outline-lifted"),
  "digital-copy-mark": digital("copy-mark"),
  "digital-copy-stamp": digital("copy-stamp"),
  "digital-copy-blocked": digital("copy-blocked"),
  "digital-reactor": digital("reactor"),
  "digital-pad-info": digital("pad-info"),
  "digital-reactor-info": digital("reactor-info"),
  "digital-works-info": digital("works-info"),
  "digital-uranium-info": digital("uranium-info"),
  "digital-drawer": digital("drawer"),
  "digital-guide": digital("guide"),
  bronze: bronze(),
  "bronze-furnace": bronze("furnace"),
  "bronze-workbench": bronze("workbench"),
  "bronze-camp": bronze("camp"),
  "bronze-storehouse": bronze("storehouse"),
  "bronze-info": bronze("info"),
  iron: iron(),
  "iron-belt": iron("belt"),
  "iron-drawer": iron("drawer"),
  "iron-laying": iron("laying"),
  "iron-paving": iron("paving"),
  "iron-warehouse": iron("warehouse"),
  "iron-guide": iron("guide"),
  "iron-guide-hammer": iron("guide-hammer"),
  "iron-guide-drawer": iron("guide-drawer"),
  "fire-clay": fireClay(),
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
  boot: () => new BootScene(),
  game: startedGame(),
  "game-last-spawner": lastSpawner,
  "game-level-up": levelUp,
  "journal-hint": journalHint,
  "journal-full": journalFull,
  "journal-structures": journalStructures,
  "journal-guide": journalGuide,
  "game-guide": guideStart,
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
