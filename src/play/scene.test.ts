// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { newState } from "../core/state.ts";
import { fit, type Fit } from "../engine/display.ts";
import { Gfx, type Draw2D } from "../engine/gfx.ts";
import type { PointerAt } from "../engine/input.ts";
import { gameCatalog } from "../game/eras/index.ts";
import { JOIN_BEND, JOIN_LEFT, beltJoins, drag, freeSpot, looseCount, machineCost, reachTiles, sell, step, tubeTo, type GameEvent } from "../game/rules.ts";
import { MAP, World, boxCount } from "../game/world.ts";
import type { Camera } from "../engine/camera.ts";
import type { Effects } from "./fx.ts";
import { AMBIENT_ONLY, SIM_BEAT, GameScene } from "./scene.ts";
import { BUTTON_H } from "./widgets.ts";
import { animationSetting, pinchZoomSetting } from "../engine/setting.ts";
import { skipAllLessons } from "../game/guide.ts";
import { itemBox } from "../art/index.ts";
import type { Sprite } from "../engine/sprites.ts";

const actions = { exportSave: () => {}, importSave: async () => null, openSource: () => {}, resetProgress: async () => {}, stats: () => null, exportStats: () => {} };

/** A Fire & Clay game with tokens to spend, on a portrait phone (or turned on its side). */
function setup(clock: () => number = () => 0, landscape = false): { scene: GameScene; world: World; f: Fit; draw: () => void; at: (x: number, y: number) => PointerAt; tile: (tx: number, ty: number, lift?: number) => PointerAt } {
  const cat = gameCatalog();
  const world = World.fromSave(cat, newState(3));
  skipAllLessons(world);
  world.era = 1;
  world.currencies[1] = 500;
  const scene = new GameScene(world, () => {}, actions, clock);
  const f = landscape ? fit(915, 412, 2.625) : fit(412, 915, 2.625);
  scene.enter(f);
  const canvas = new FakeCanvas(f.deviceW, f.deviceH);
  const ctx = canvas.getContext("2d") as unknown as Draw2D;
  const draw = () => {
    scene.settle();
    scene.draw({ ctx, gfx: new Gfx(ctx), fit: f });
  };
  const at = (x: number, y: number): PointerAt => ({ x, y, dx: x * f.scale, dy: y * f.scale });
  const cam = (scene as unknown as { cam: { toScreenX(x: number): number; toScreenY(y: number): number } }).cam;
  // A pointer on a tile's centre, or `lift` world pixels below it.
  const tile = (tx: number, ty: number, lift = 0): PointerAt => {
    const dx = cam.toScreenX(tx * 16 + 8);
    const dy = cam.toScreenY(ty * 16 + 8 + lift);
    return { x: dx / f.scale, y: dy / f.scale, dx, dy };
  };
  return { scene, world, f, draw, at, tile };
}

describe("the build drawer", () => {
  beforeAll(() => installFakeCanvas());

  type Drawer = { open: boolean; scroller: { pos: number }; hits: { x: number; y: number; w: number; h: number; run(): void }[] };

  /** An Iron Age game with belts to buy and money for them. */
  function ironSetup(): ReturnType<typeof setup> {
    const s = setup();
    const cat = s.world.cat;
    s.world.era = cat.eras.findIndex((e) => e.id === "iron");
    s.world.discover(cat.itemId("rollers:2")!);
    s.world.currencies[s.world.era] = 500;
    return s;
  }

  /** Opens the drawer from the hammer in the bottom-right corner. */
  function openDrawer(scene: GameScene, f: Fit, draw: () => void, at: (x: number, y: number) => PointerAt): Drawer {
    draw();
    const hammer = at(f.width - 4 - 12, f.height - 4 - 12);
    scene.pointerDown(hammer);
    scene.pointerUp(hammer);
    draw();
    return (scene as unknown as { drawer: Drawer }).drawer;
  }

  it("keeps the loop awake while it slides in and out, and takes no taps once shut", () => {
    const { scene, f, draw, at } = ironSetup();
    const drawer = openDrawer(scene, f, draw, at);
    const close = drawer.hits[0]!;
    const p = at(close.x + close.w / 2, close.y + close.h / 2);
    scene.pointerDown(p);
    scene.pointerUp(p);
    expect(drawer.open).toBe(false);
    scene.update(0.02);
    expect(scene.animating()).toBe(true);
    // Still drawn while it slides away, but nothing in it can be pressed.
    const ctx = new FakeCanvas(f.deviceW, f.deviceH).getContext("2d") as unknown as Draw2D;
    scene.draw({ ctx, gfx: new Gfx(ctx), fit: f });
    expect(drawer.hits).toHaveLength(0);
    for (let i = 0; i < 30; i++) scene.update(1 / 60);
    expect((scene as unknown as { drawer: { busy: boolean } }).drawer.busy).toBe(false);
  });

  it("scrolls, without buying, when a drag starts on a Buy button", () => {
    const { scene, world, f, draw, at } = ironSetup();
    const drawer = openDrawer(scene, f, draw, at);
    const b = drawer.hits[1]!; // the first card's Buy (after the close button)
    const p = at(b.x + b.w / 2, b.y + b.h / 2);
    scene.pointerDown(p);
    scene.pointerMove(at(p.x, p.y - 30));
    scene.pointerUp(at(p.x, p.y - 30));
    expect(world.machines).toHaveLength(0);
    expect(world.currencies[world.era]).toBe(500);
    expect(drawer.open).toBe(true);
  });

  it("brings what a bend carries in from its side, or from where it last came from", () => {
    const { scene, world: w } = ironSetup();
    const e = scene as unknown as { beltEntry(index: number): number; onBelt(from: { x: number; y: number }, to: { x: number; y: number }): void };
    const o = { x: MAP / 2 + 4, y: MAP / 2 + 4 };
    const belt = w.cat.machineId("belt")!;
    // Right, then up: the second bends from its left.
    w.addMachine(belt, o.x, o.y);
    w.machines.at(-1)!.dir = 1;
    const bend = w.addMachine(belt, o.x + 1, o.y);
    w.machines[bend]!.dir = 3;
    expect(e.beltEntry(bend)).toBe(1);
    e.onBelt({ x: o.x + 1, y: o.y + 1 }, { x: o.x + 1, y: o.y });
    expect(e.beltEntry(bend)).toBe(3);
    // Never straight back against it: then as if unknown.
    e.onBelt({ x: o.x + 1, y: o.y - 1 }, { x: o.x + 1, y: o.y });
    expect(e.beltEntry(bend)).toBe(1);
  });

  it("draws what a belt carries centred on its band, every way, and round a bend on a quarter circle", () => {
    const { scene, world: w } = ironSetup();
    const o = { x: MAP / 2 + 4, y: MAP / 2 + 4 };
    const belt = w.cat.machineId("belt")!;
    const load = w.cat.itemId("ore:0")!;
    const box = itemBox(w.cat, load);
    /** The middle of the item's drawn pixels, as the painter puts a sprite shrunk about its bottom middle. */
    const centres: { x: number; y: number }[] = [];
    const painter = {
      shadow() {},
      sprite(s: Sprite, x: number, y: number, _v: string, _a: number, scale: number) {
        centres.push({ x: x + (s.width - s.width * scale) / 2 + ((box.x0 + box.x1) / 2) * scale, y: y + s.height * (1 - scale) + ((box.y0 + box.y1) / 2) * scale });
      },
    };
    const g = scene as unknown as { drawBeltLoads(p: unknown, isLifted: () => boolean): void; onBelt(from: { x: number; y: number }, to: { x: number; y: number }): void };
    const at = (done: number) => {
      const m = w.machines[0]!;
      m.load = load;
      m.progress = Math.round(done * w.work(m));
      centres.length = 0;
      g.drawBeltLoads(painter, () => false);
      return { x: centres[0]!.x - (o.x * 16 + 8), y: centres[0]!.y - (o.y * 16 + 8) };
    };
    w.addMachine(belt, o.x, o.y);
    for (let dir = 0; dir < 4; dir++) {
      w.machines[0]!.dir = dir;
      // Halfway, in the tile's middle; at the start, the middle of the edge it came in by. Whole pixels, so within one.
      const mid = at(0.5);
      expect(Math.abs(mid.x), `${dir}`).toBeLessThanOrEqual(1);
      expect(Math.abs(mid.y), `${dir}`).toBeLessThanOrEqual(1);
    }
    // Came in from below (heading up) on a belt heading right: round the corner at the tile's bottom right.
    w.machines[0]!.dir = 1;
    g.onBelt({ x: o.x, y: o.y + 1 }, o);
    for (const done of [0, 0.25, 0.5, 0.75, 1]) {
      const p = at(done);
      expect(Math.hypot(p.x - 8, p.y - 8), `${done}`).toBeGreaterThan(6.5);
      expect(Math.hypot(p.x - 8, p.y - 8), `${done}`).toBeLessThan(9.5);
    }
  });

  it("bends a line of belts where the player taps beside the last one laid", () => {
    const { scene, world: w } = ironSetup();
    const g = scene as unknown as { laying: string | null; lastLaid: unknown; beltDir: number; layAt(at: { x: number; y: number }, held: number): void };
    const belt = w.cat.machineId("belt")!;
    // Free land: a row of three with room above the middle, and the belts' items lying further off.
    const ok = (x: number, y: number) => [0, 1, 2].every((i) => w.free(x + i, y) && w.free(x + i, y - 1) && w.free(x + i, y - 2));
    let o = freeSpot(w, { x: MAP / 2, y: MAP / 2 })!;
    for (let r = 0; !ok(o.x, o.y); r++) o = { x: MAP / 2 - 6 + (r % 12), y: MAP / 2 - 6 + Math.floor(r / 12) };
    g.laying = "belt";
    g.beltDir = 1;
    const lay = (dx: number, dy: number) => g.layAt({ x: o.x + dx, y: o.y + dy }, 0);
    const dirAt = (dx: number, dy: number) => w.machines[w.machineAt(o.x + dx, o.y + dy)]!.dir;
    // Right, right, then the tile above: the second turns up to meet it, and laying goes on up.
    lay(0, 0);
    // The first is free; the items for the rest lie further off.
    for (const c of machineCost(w, belt).items) {
      for (let i = 0; i < c.count * 8; i++) {
        const spot = freeSpot(w, { x: o.x + 6, y: o.y + 6 })!;
        w.setItem(spot.x, spot.y, c.item);
      }
    }
    lay(1, 0);
    lay(1, -1);
    expect([dirAt(0, 0), dirAt(1, 0), dirAt(1, -1)]).toEqual([1, 3, 3]);
    expect(beltJoins(w, w.machineAt(o.x + 1, o.y))).toBe(JOIN_BEND | JOIN_LEFT);
    // Turning a belt by tapping it: the next one laid beside it leaves it as turned.
    lay(1, -1);
    expect(dirAt(1, -1)).toBe(1);
    lay(1, -2);
    expect([dirAt(1, -1), dirAt(1, -2)]).toEqual([1, 1]);
    // Laid behind the last one, it faces on into it, and turns nothing.
    lay(0, -2);
    expect([dirAt(1, -2), dirAt(0, -2)]).toEqual([1, 1]);
    expect(w.machines.filter((m) => m.kind === belt)).toHaveLength(5);
  });

  it("lays poles that link up, leaving a belt tapped as it is, and shows how far a pole's energy goes", () => {
    const { scene, world: w } = ironSetup();
    const cat = w.cat;
    const pole = cat.machineId("powerpole")!;
    w.era = cat.eras.findIndex((e) => e.id === "electric");
    w.currencies[w.era] = 100;
    w.discover(cat.itemId("wire:2")!);
    const g = scene as unknown as { laying: string | null; buy(e: { type: "machine"; kind: number }): void; layAt(at: { x: number; y: number }, held: number): void };
    const spot = () => freeSpot(w, { x: MAP / 2, y: MAP / 2 })!;
    const b = spot();
    const belt = w.machines[w.addMachine(cat.machineId("belt")!, b.x, b.y)]!;
    g.buy({ type: "machine", kind: pole });
    expect(g.laying).toBe("belt");
    g.layAt(b, 0);
    expect(belt.dir).toBe(0);
    const first = spot();
    g.layAt(first, 0);
    // The first is free of items; the next costs a spike and a lump.
    for (const c of machineCost(w, pole).items) {
      const s = spot();
      w.setItem(s.x, s.y, c.item);
    }
    const second = spot();
    g.layAt(second, 0);
    const poles = w.machines.flatMap((m, i) => (m.kind === pole ? [i] : []));
    expect(poles).toHaveLength(2);
    expect(w.grid.wires.some(([x, y]) => poles.includes(x) && poles.includes(y))).toBe(true);
    // A square two tiles round it, less its own tile.
    expect(reachTiles(w, first)).toHaveLength(24);
    expect(reachTiles(w, b)).toHaveLength(4);
  });

  it("lays an air tube's two ends facing each other, wherever in line the second is tapped, and the next as a new pair", () => {
    const { scene, world: w } = ironSetup();
    const cat = w.cat;
    const tube = cat.machineId("airtube")!;
    w.era = cat.eras.findIndex((e) => e.id === "industrial");
    w.plots.fill(1);
    w.currencies[w.era] = 1000;
    w.discover(cat.itemId("plastic:2")!);
    const g = scene as unknown as { buy(e: { type: "machine"; kind: number }): void; layAt(at: { x: number; y: number }, held: number): void };
    g.buy({ type: "machine", kind: tube });
    const o = { x: 4, y: 4 };
    const lay = (dx: number, dy: number) => {
      // Each but the first costs a push button.
      w.setItem(o.x, o.y + 12, cat.itemId("switch:0")!);
      g.layAt({ x: o.x + dx, y: o.y + dy }, 0);
      return w.machines[w.machineAt(o.x + dx, o.y + dy)]!;
    };
    const a = lay(4, 0);
    const b = lay(4, 3);
    expect([a.dir, b.dir]).toEqual([0, 0]);
    expect(w.machines[tubeTo(w, a)]).toBe(b);
    // A third starts anew, off to the side; its other end is laid to its left.
    const c = lay(8, 6);
    const d = lay(5, 6);
    expect([c.dir, d.dir]).toEqual([2, 2]);
    expect(w.machines[tubeTo(w, c)]).toBe(d);
    expect([a.dir, b.dir]).toEqual([0, 0]);
  });

  it("asks where an arm puts things once an item is dropped on it, and takes the next tap in its reach", () => {
    const { scene, world: w, draw, tile } = setup();
    const cat = w.cat;
    w.addMachine(cat.machineId("robotarm")!, 30, 28);
    const arm = w.machines.at(-1)!;
    const g = scene as unknown as { laying: string | null; selected: unknown; apply(e: ReturnType<typeof drag>): void; back(): boolean };
    w.setItem(31, 28, cat.itemId("clay:0")!);
    g.apply(drag(w, { x: 31, y: 28 }, { x: 30, y: 28 }));
    expect(g.laying).toBe("place");
    draw();
    const press = (x: number, y: number) => {
      const p = tile(x, y);
      scene.pointerDown(p);
      scene.pointerUp(p);
    };
    press(34, 28);
    expect([g.laying, arm.to]).toEqual(["place", null]);
    press(32, 29);
    expect([g.laying, arm.to]).toEqual([null, { dx: 2, dy: 1 }]);
    expect(g.selected).toMatchObject({ x: 30, y: 28 });
    draw();
    // Another item changes what it carries, not where to.
    w.setItem(31, 28, cat.itemId("clay:1")!);
    g.apply(drag(w, { x: 31, y: 28 }, { x: 30, y: 28 }));
    expect([g.laying, arm.pick, arm.to]).toEqual([null, cat.itemId("clay:1"), { dx: 2, dy: 1 }]);
  });

  it("takes one item out of a tapped container, without selecting it, like a spawner", () => {
    const { scene, world, draw, tile } = setup();
    const jar = world.addContainer(0, 30, 28);
    world.containers[jar]!.held = [{ item: world.cat.itemId("clay:2")!, count: 3 }];
    draw();
    const p = tile(30, 28);
    scene.pointerDown(p);
    scene.pointerUp(p);
    expect(boxCount(world.containers[jar]!)).toBe(2);
    expect((scene as unknown as { selected: unknown }).selected).toBeNull();
  });
});

describe("copying a section", () => {
  beforeAll(() => installFakeCanvas());

  type Inner = {
    laying: string | null;
    section: unknown;
    stampAt: { x: number; y: number } | null;
    outline: { x: number; y: number } | null;
    drawer: { open: boolean };
    buy(e: { type: "copy" }): void;
    back(): boolean;
    buttons: { x: number; y: number; w: number; h: number; run(): void }[];
    panelSubject(): { kind: string } | null;
  };

  /** A belt, then a camp, right of each other from (28, 32), in the Digital Age with Copy chosen. */
  function digital() {
    const s = setup();
    const { world: w, scene } = s;
    const cat = w.cat;
    w.era = cat.eras.findIndex((e) => e.id === "digital");
    w.currencies.fill(500);
    for (let y = 28; y < 36; y++) for (let x = 28; x < 36; x++) if (w.structure(x, y)) w.removeStructure(w.structure(x, y)!);
    for (let i = 0; i < 6; i++) w.setItem(28 + i, 35, cat.itemId("timber:1")!);
    w.machines[w.addMachine(cat.machineId("belt")!, 28, 32)]!.dir = 1;
    w.addMachine(cat.machineId("camp")!, 29, 32);
    w.discover(cat.itemId("cutstone:2")!);
    w.ground[32 * MAP + 29] = cat.eras.findIndex((e) => e.id === "iron") + 1;
    const inner = scene as unknown as Inner;
    s.draw();
    inner.buy({ type: "copy" });
    s.draw();
    return { ...s, w, inner };
  }

  function press(s: ReturnType<typeof digital>, x: number, y: number): void {
    s.scene.pointerDown(s.tile(x, y));
    s.scene.pointerUp(s.tile(x, y));
    s.draw();
  }

  it("marks by a drag, shows the copy where tapped, and builds only once placed", () => {
    const s = digital();
    const { scene, w, inner } = s;
    expect(inner.laying).toBe("mark");
    scene.pointerDown(s.tile(28, 32));
    scene.pointerMove(s.tile(29, 33));
    s.draw();
    scene.pointerUp(s.tile(29, 33));
    s.draw();
    expect(inner.laying).toBe("stamp");
    const machines = w.machines.length;
    press(s, 32, 31);
    expect(inner.stampAt).toEqual({ x: 31, y: 30 });
    expect([w.machines.length, inner.panelSubject()]).toEqual([machines, { kind: "stamp" }]);
    const panel = scene as unknown as { panelSpec(g: Gfx, style: unknown, about: unknown): { actions: { run(): void; dim?: boolean }[] } };
    const spec = panel.panelSpec(new Gfx(new FakeCanvas(10, 10).getContext("2d") as unknown as Draw2D), {}, { kind: "stamp" });
    expect(spec.actions[0]!.dim).toBe(false);
    spec.actions[0]!.run();
    expect(w.machines[w.machineAt(31, 30)]).toMatchObject({ dir: 1 });
    expect(w.outlineAt(32, 30)).not.toBeNull();
    expect([w.groundAt(31, 30), w.groundAt(32, 30)]).toEqual([-1, w.groundAt(29, 32)]);
    s.draw();
    // Another copy can go down at once; back ends it.
    expect([inner.laying, inner.stampAt]).toEqual(["stamp", null]);
    expect(inner.back()).toBe(true);
    expect(inner.laying).toBeNull();
    // Tapped, the outline has a panel; tapped again, none.
    press(s, 32, 30);
    expect(inner.panelSubject()).toEqual({ kind: "outline", x: 32, y: 30 });
    press(s, 32, 30);
    expect(inner.panelSubject()).toBeNull();
  });

  it("marks by two taps as well, and says when nothing stands there", () => {
    const s = digital();
    press(s, 32, 32);
    press(s, 33, 33);
    expect([s.inner.laying, s.inner.section]).toEqual(["mark", null]);
    press(s, 28, 32);
    press(s, 29, 32);
    expect(s.inner.laying).toBe("stamp");
  });
});

describe("laying a foundation", () => {
  beforeAll(() => installFakeCanvas());

  it("starts from the drawer's card; taps then lay and remove it, without lifting items, until Done", () => {
    const { scene, world, f, draw, at, tile } = setup();
    world.era = 3;
    const mid = MAP / 2;
    world.discover(world.cat.itemId("cutstone:2")!);
    const price = world.cat.foundation[3]!.price;
    world.currencies[3] = price;
    world.setItem(mid + 2, mid + 2, world.cat.itemId("ore:0")!);
    const inner = scene as unknown as { buy(e: { type: "foundation"; era: number }): void; laying: boolean; buttons: { x: number; y: number; w: number; h: number }[] };
    inner.buy({ type: "foundation", era: 3 });
    expect(inner.laying).toBe("foundation");
    draw();
    const tap = (p: PointerAt) => {
      scene.pointerDown(p);
      scene.pointerUp(p);
    };
    // Laid under an item, which is neither lifted nor selected.
    tap(tile(mid + 2, mid + 2));
    expect(world.groundAt(mid + 2, mid + 2)).toBe(3);
    expect(world.currencies[3]).toBe(0);
    expect(world.itemAt(mid + 2, mid + 2)).toBe(world.cat.itemId("ore:0"));
    expect((scene as unknown as { selected: unknown }).selected).toBe(null);
    // Again: it comes off, giving back half its price.
    tap(tile(mid + 2, mid + 2));
    expect(world.groundAt(mid + 2, mid + 2)).toBe(-1);
    expect(world.currencies[3]).toBe(Math.floor(price / 2));
    draw();
    // Done is the last button drawn in the bar.
    const done = inner.buttons.find((b) => b.y > 20 && b.y < 40 && b.x > f.width / 2)!;
    tap(at(done.x + done.w / 2, done.y + done.h / 2));
    expect(inner.laying).toBe(null);
  });
});

describe("the info panel", () => {
  beforeAll(() => installFakeCanvas());

  it("keeps a press on its background off the map under it", () => {
    const { scene, world, f, draw, at, tile } = setup();
    world.setItem(30, 28, world.cat.itemId("clay:2")!);
    draw();
    scene.pointerDown(tile(30, 28));
    scene.pointerUp(tile(30, 28));
    draw();
    // Below the panel's buttons, in the middle.
    const p = at(Math.floor(f.width / 2), f.height - 3);
    scene.pointerDown(p);
    scene.pointerUp(p);
    expect((scene as unknown as { selected: unknown }).selected).toEqual({ x: 30, y: 28 });
  });

  describe("on a wide screen", () => {
    type Button = { x: number; y: number; w: number; h: number };
    const buttons = (scene: GameScene) => (scene as unknown as { buttons: Button[] }).buttons;
    const cam = (scene: GameScene) => (scene as unknown as { cam: { toScreenX(x: number): number } }).cam;

    it("is a column down the left edge, with selling at the bottom", () => {
      const s = setup(() => 0, true);
      s.world.setItem(30, 28, s.world.cat.itemId("clay:1")!);
      s.draw();
      s.scene.pointerDown(s.tile(30, 28));
      s.scene.pointerUp(s.tile(30, 28));
      s.draw();
      // In the column (below the top bar), the one button is sell, in its bottom half.
      const sell = buttons(s.scene).filter((b) => b.x < 100 && b.y >= 20 && b.h === BUTTON_H);
      expect(sell).toHaveLength(1);
      expect(sell[0]!.x + sell[0]!.w).toBeLessThanOrEqual(100);
      expect(sell[0]!.y).toBeGreaterThan(s.f.height / 2);
      const before = s.world.currencies[1]!;
      const b = s.at(sell[0]!.x + 2, sell[0]!.y + 2);
      s.scene.pointerDown(b);
      s.scene.pointerUp(b);
      expect(s.world.itemAt(30, 28)).toBe(-1);
      expect(s.world.currencies[1]).toBeGreaterThan(before);
    });

    it("slides the camera to bring a selection out from under it", () => {
      const s = setup(() => 0, true);
      // The start spawner's pulse would keep the loop awake.
      for (const sp of s.world.spawners) sp.untapped = false;
      // All the land open, as in the last era, so the camera may slide anywhere on the map.
      const era = s.world.era;
      s.world.era = 99;
      (s.scene as unknown as { openLand(): void }).openLand();
      s.world.era = era;
      // The leftmost whole tile on screen: the column will cover it.
      let tx = 0;
      while (cam(s.scene).toScreenX(tx * 16) < 0) tx++;
      s.world.setItem(tx, 30, s.world.cat.itemId("clay:1")!);
      s.draw();
      s.scene.pointerDown(s.tile(tx, 30));
      s.scene.pointerUp(s.tile(tx, 30));
      expect((s.scene as unknown as { selected: unknown }).selected).toEqual({ x: tx, y: 30 });
      for (let i = 0; i < 60; i++) s.scene.update(1 / 60);
      expect(cam(s.scene).toScreenX(tx * 16)).toBeGreaterThanOrEqual(100 * s.f.scale);
      expect(s.scene.animating()).toBe(false);
    });

    it("leaves the camera alone for a selection already in view", () => {
      const s = setup(() => 0, true);
      s.world.setItem(30, 28, s.world.cat.itemId("clay:1")!);
      s.draw();
      const x = cam(s.scene).toScreenX(30 * 16);
      s.scene.pointerDown(s.tile(30, 28));
      s.scene.pointerUp(s.tile(30, 28));
      s.scene.update(0.5);
      expect(cam(s.scene).toScreenX(30 * 16)).toBe(x);
    });
  });
});

describe("the currency counter", () => {
  beforeAll(() => installFakeCanvas());

  it("opens the list of every reached era's currency when tapped", () => {
    const { scene, world, draw, at } = setup();
    world.currencies[0] = 42;
    draw();
    const counter = at(8, 10);
    scene.pointerDown(counter);
    scene.pointerUp(counter);
    const menu = (scene as unknown as { menu: { open: boolean; page: string; resources: () => { name: string; amount: number }[] } }).menu;
    expect(menu.open).toBe(true);
    expect(menu.page).toBe("resources");
    expect(menu.resources().map((r) => [r.name, r.amount])).toEqual([
      ["shells", 42],
      ["tokens", 500],
    ]);
  });

  it("gets coins in the currency a sale paid, and lights up only for its own", () => {
    const { scene, world, draw } = setup();
    const inner = scene as unknown as { coins: { era: number }[]; counterFlash: number; apply(e: GameEvent): void };
    draw();
    // A Stone Age item sold in Fire & Clay pays shells, not the tokens the counter shows.
    const stone = world.cat.itemId("stone:2")!;
    world.setItem(30, 28, stone);
    inner.apply(sell(world, { x: 30, y: 28 }));
    expect(inner.coins.length).toBeGreaterThan(0);
    expect(inner.coins.every((c) => c.era === 0)).toBe(true);
    for (let i = 0; i < 60; i++) scene.update(1 / 60);
    expect(inner.counterFlash).toBe(0);
    // A Fire & Clay item pays tokens: the counter lights up.
    world.setItem(30, 28, world.cat.itemId("clay:2")!);
    inner.apply(sell(world, { x: 30, y: 28 }));
    expect(inner.coins.every((c) => c.era === 1)).toBe(true);
    let lit = false;
    for (let i = 0; i < 60; i++) {
      scene.update(1 / 60);
      lit ||= inner.counterFlash > 0;
    }
    expect(lit).toBe(true);
  });
});

describe("declutter", () => {
  beforeAll(() => installFakeCanvas());

  type DeclutterMenu = { open: boolean; page: string; level: number; keep: boolean; buttons: { x: number; y: number; w: number; h: number; run(): void }[] };

  it("opens from the broom in the top bar and sells loose items up to the chosen level", () => {
    const { scene, world, f, draw, at } = setup();
    const cat = world.cat;
    // Loose level-1 and level-2 items of the current era's chains, on the start land.
    const one = cat.chains.find((c) => c.era === 1 && !cat.material[c.first + 1])!.first + 1;
    const spots: [number, number][] = [];
    for (let i = 0; i < world.cells.length && spots.length < 3; i++) if (world.free(i % MAP, Math.floor(i / MAP))) spots.push([i % MAP, Math.floor(i / MAP)]);
    for (const [x, y] of spots.slice(0, 2)) world.setItem(x, y, one);
    world.setItem(spots[2]![0], spots[2]![1], one + 1);
    const before = world.currencies[1]!;
    draw();
    const broom = at(f.width - 19 - 38 + 8, 10);
    scene.pointerDown(broom);
    scene.pointerUp(broom);
    const menu = (scene as unknown as { menu: DeclutterMenu }).menu;
    expect(menu.open).toBe(true);
    expect(menu.page).toBe("declutter");
    expect(menu.level).toBe(1);
    // Buttons: level, keep materials, sell, close.
    draw();
    menu.buttons[2]!.run();
    expect(menu.open).toBe(false);
    expect(world.itemAt(spots[0]![0], spots[0]![1])).toBe(-1);
    expect(world.itemAt(spots[2]![0], spots[2]![1])).toBe(one + 1);
    expect(world.currencies[1]).toBe(before + 2 * cat.price[one]!);
  });
});

describe("the sell spot", () => {
  beforeAll(() => installFakeCanvas());

  /** Lifts what is on a tile and drops it on the sell spot, which shows once something is lifted. */
  function dropOnSellSpot(s: ReturnType<typeof setup>, tx: number, ty: number): void {
    s.draw();
    s.scene.pointerDown(s.tile(tx, ty));
    s.scene.pointerMove(s.tile(tx, ty, 20));
    s.draw();
    const spot = (s.scene as unknown as { sellSpot: { x: number; y: number; w: number; h: number } | null }).sellSpot;
    expect(spot).not.toBeNull();
    const p = s.at(spot!.x + spot!.w / 2, spot!.y + spot!.h / 2);
    s.scene.pointerMove(p);
    s.draw();
    s.scene.pointerUp(p);
  }

  it("takes a spawner made by merging apart: a Quarry into its Scree slope and plan, paying nothing", () => {
    const s = setup();
    const cat = s.world.cat;
    s.world.addSpawner(cat.spawnerId("quarry")!, 30, 28, 1, 0);
    const money = [...s.world.currencies];
    dropOnSellSpot(s, 30, 28);
    expect(s.world.spawners[s.world.spawnerAt(30, 28)]!.kind).toBe(cat.spawnerId("scree"));
    expect(looseCount(s.world, cat.itemId("plan:quarry")!)).toBe(1);
    expect(s.world.currencies).toEqual(money);
  });

  it("keeps a given spawner dropped on it: it is neither sold nor taken apart", () => {
    const s = setup();
    const start = s.world.spawners[0]!;
    const count = s.world.spawners.length;
    const money = [...s.world.currencies];
    dropOnSellSpot(s, start.x, start.y);
    expect(s.world.spawners).toHaveLength(count);
    expect(s.world.currencies).toEqual(money);
  });
});

describe("a plan dropped on the last spawner of a kind", () => {
  beforeAll(() => installFakeCanvas());

  it("says which drops stop, and how to get them back", () => {
    const s = setup();
    const w = s.world;
    const scree = w.spawners.find((sp) => sp.kind === w.cat.spawnerId("scree"))!;
    const on = { x: scree.x, y: scree.y };
    const spot = freeSpot(w, { x: on.x + 2, y: on.y + 2 })!;
    w.setItem(spot.x, spot.y, w.cat.itemId("plan:quarry")!);
    s.draw();
    s.scene.pointerDown(s.tile(spot.x, spot.y));
    s.scene.pointerMove(s.tile(on.x, on.y));
    s.scene.pointerUp(s.tile(on.x, on.y));
    expect(w.spawners[w.spawnerAt(on.x, on.y)]!.kind).toBe(w.cat.spawnerId("quarry"));
    // The Scree slope dropped pebbles and flint chips; the Quarry drops flint only.
    expect((s.scene as unknown as { toast: { text: string } | null }).toast?.text).toBe("No spawner drops pebble now. Take the Quarry apart to get the Scree slope back.");
  });
});

describe("a long press on a spawner", () => {
  beforeAll(() => installFakeCanvas());

  function withQuarry() {
    let now = 0;
    const s = setup(() => now);
    const quarry = s.world.addSpawner(s.world.cat.spawnerId("quarry")!, 30, 28, 3, 0);
    s.draw();
    return { ...s, quarry, wait: (secs: number) => ((now += secs), s.scene.update(secs)) };
  }
  const selected = (scene: GameScene) => (scene as unknown as { selected: unknown }).selected;

  it("opens its panel instead of dropping an item, and the panel takes it apart", () => {
    const s = withQuarry();
    const p = s.tile(30, 28);
    s.scene.pointerDown(p);
    s.wait(0.5);
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
    s.scene.pointerUp(p);
    expect(s.world.spawners[s.quarry]!.stock).toBe(3); // no tap
    s.draw();
    // The panel's button right of the picture (the lock): take it apart.
    const hits = (s.scene as unknown as { buttons: { x: number; y: number; w: number; h: number }[] }).buttons;
    const sell = hits.filter((b) => b.y >= s.f.height - 48 && b.x > 40 && b.h === BUTTON_H);
    expect(sell).toHaveLength(1);
    const before = s.world.currencies[0]!;
    const b = s.at(sell[0]!.x + 2, sell[0]!.y + 2);
    s.scene.pointerDown(b);
    s.scene.pointerUp(b);
    // Taken apart: the Scree slope it grew out of stays, selected, and its plan lands beside it.
    expect(s.world.spawners[s.world.spawnerAt(30, 28)]!.kind).toBe(s.world.cat.spawnerId("scree"));
    expect(s.world.currencies[0]).toBe(before);
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
  });

  it("shows a given spawner with nothing to sell or take apart", () => {
    const s = withQuarry();
    const start = s.world.spawners[0]!;
    const p = s.tile(start.x, start.y);
    s.scene.pointerDown(p);
    s.wait(0.5);
    s.scene.pointerUp(p);
    s.draw();
    const hits = (s.scene as unknown as { buttons: { x: number; y: number; h: number }[] }).buttons;
    expect(selected(s.scene)).toEqual({ x: start.x, y: start.y });
    expect(hits.filter((b) => b.y >= s.f.height - 48 && b.x > 40 && b.h === BUTTON_H)).toHaveLength(0);
  });

  it("is still a tap when short", () => {
    const s = withQuarry();
    const p = s.tile(30, 28);
    s.scene.pointerDown(p);
    s.wait(0.1);
    s.scene.pointerUp(p);
    expect(s.world.spawners[s.quarry]!.stock).toBe(2);
    expect(selected(s.scene)).toBeNull();
  });
});

describe("a long press on a jar or machine", () => {
  beforeAll(() => installFakeCanvas());

  function longPress(place: (s: ReturnType<typeof setup>) => void) {
    let now = 0;
    const s = setup(() => now);
    place(s);
    s.draw();
    const p = s.tile(30, 28);
    const press = () => {
      s.scene.pointerDown(p);
      now += 0.5;
      s.scene.update(0.5);
      s.scene.pointerUp(p);
    };
    return { ...s, press };
  }
  const selected = (scene: GameScene) => (scene as unknown as { selected: unknown }).selected;

  it("opens a jar's panel without taking an item out", () => {
    let jar = -1;
    const s = longPress((s) => {
      jar = s.world.addContainer(0, 30, 28);
      s.world.containers[jar]!.held = [{ item: s.world.cat.itemId("clay:2")!, count: 3 }];
    });
    s.press();
    expect(boxCount(s.world.containers[jar]!)).toBe(3);
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
  });

  it("opens a machine's panel, and keeps it open when pressed again", () => {
    const s = longPress((s) => s.world.addMachine(0, 30, 28));
    s.press();
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
    s.press();
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
  });
});

describe("locking a structure", () => {
  beforeAll(() => installFakeCanvas());

  type Button = { x: number; y: number; w: number; h: number };

  /** A quarry with its panel open (by a long press). */
  function withQuarryPanel() {
    let now = 0;
    const s = setup(() => now);
    s.world.addSpawner(s.world.cat.spawnerId("quarry")!, 30, 28, 3, 0);
    s.draw();
    const p = s.tile(30, 28);
    s.scene.pointerDown(p);
    now += 0.5;
    s.scene.update(0.5);
    s.scene.pointerUp(p);
    s.draw();
    const buttons = () => (s.scene as unknown as { buttons: Button[] }).buttons.filter((b) => b.y >= s.f.height - 48);
    const press = (b: Button) => {
      const q = s.at(b.x + 2, b.y + 2);
      s.scene.pointerDown(q);
      s.scene.pointerUp(q);
      s.draw();
    };
    return { ...s, buttons, press };
  }

  it("turns with the panel's picture, and then the structure pans the map instead of moving or selling", () => {
    const s = withQuarryPanel();
    const lock = s.buttons().find((b) => b.x === 4)!;
    expect(lock).toBeDefined();
    s.press(lock);
    expect(s.world.lockedAt(30, 28)).toBe(true);
    // The sell button refuses while it is locked.
    const before = s.world.currencies[0]!;
    s.press(s.buttons().find((b) => b.x > 40)!);
    expect(s.world.spawnerAt(30, 28)).toBe(s.world.spawners.length - 1);
    expect(s.world.currencies[0]).toBe(before);
    // Made by merging, it is taken apart, not sold: the refusal says so.
    expect((s.scene as unknown as { toast: { text: string } }).toast.text).toBe("Unlock it to take it apart");
    // A finger dragging it does nothing (two fingers pan); a mouse dragging it pans. The quarry stays.
    const cam = (s.scene as unknown as { cam: { x: number } }).cam;
    const camX = cam.x;
    for (const mouse of [false, true]) {
      const from = { ...s.tile(30, 28), mouse };
      s.scene.pointerDown(from);
      const to = { ...from, x: from.x - 40, dx: from.dx - 40 * s.f.scale };
      s.scene.pointerMove(to);
      s.scene.pointerUp(to);
      if (mouse) expect(cam.x).toBeGreaterThan(camX);
      else expect(cam.x).toBe(camX);
    }
    expect(s.world.spawnerAt(30, 28)).toBeGreaterThanOrEqual(0);
    // Unlocked again, it moves.
    s.press(s.buttons().find((b) => b.x === 4)!);
    expect(s.world.lockedAt(30, 28)).toBe(false);
    s.draw();
    s.scene.pointerDown(s.tile(30, 28));
    s.scene.pointerMove(s.tile(32, 28));
    s.scene.pointerUp(s.tile(32, 28));
    expect(s.world.spawnerAt(32, 28)).toBeGreaterThanOrEqual(0);
  });
});

describe("wild land", () => {
  beforeAll(() => installFakeCanvas());

  it("is offered on a tap and closed by tapping it again", () => {
    const s = setup();
    s.draw();
    const plot = () => (s.scene as unknown as { plot: { px: number; py: number } | null }).plot;
    const tap = (x: number, y: number) => {
      const p = s.tile(x, y);
      s.scene.pointerDown(p);
      s.scene.pointerUp(p);
    };
    // The start land is tiles 26–33; the plot right of it is tiles 34–35.
    tap(35, 27);
    expect(plot()).toEqual({ px: 17, py: 13 });
    tap(34, 26); // another tile of the same plot
    expect(plot()).toBeNull();
    tap(35, 27);
    expect(plot()).toEqual({ px: 17, py: 13 });
    tap(35, 28); // the plot below it: moves the offer
    expect(plot()).toEqual({ px: 17, py: 14 });
  });

  it("says when land beyond the open rings opens", () => {
    const s = setup();
    s.world.era = 0;
    s.world.currencies[0] = 1000;
    s.draw();
    const inner = s.scene as unknown as { plot: unknown; toast: { text: string } | null };
    const tap = (x: number, y: number) => {
      const p = s.tile(x, y);
      s.scene.pointerDown(p);
      s.scene.pointerUp(p);
    };
    // Own ring 1's plot right of the start land, then tap the ring 2 plot beyond it.
    s.world.plots[13 * 30 + 17] = 1;
    tap(36, 26);
    expect(inner.plot).toBeNull();
    expect(inner.toast?.text).toBe("This land opens in the next era");
  });
});

describe("a back press", () => {
  beforeAll(() => installFakeCanvas());

  type Inner = {
    menu: { open: boolean; page: string; show(page?: string): void };
    journal: { open: boolean };
    drawer: { open: boolean };
    selected: unknown;
    toast: { text: string } | null;
  };

  it("shuts what is open, topmost first, a menu page at a time", () => {
    const { scene, world } = setup();
    const s = scene as unknown as Inner;
    world.setItem(30, 28, 0);
    s.selected = { x: 30, y: 28 };
    s.drawer.open = true;
    s.journal.open = true;
    s.menu.show("reset");
    expect(scene.back()).toBe(true);
    expect(s.menu.page).toBe("saves");
    expect(scene.back()).toBe(true);
    expect(s.menu.page).toBe("main");
    s.menu.show("settings");
    expect(scene.back()).toBe(true);
    expect(s.menu.page).toBe("main");
    expect(scene.back()).toBe(true);
    expect(s.menu.open).toBe(false);
    expect(s.journal.open).toBe(true);
    expect(scene.back()).toBe(true);
    expect(s.journal.open).toBe(false);
    expect(scene.back()).toBe(true);
    expect(s.drawer.open).toBe(false);
    expect(scene.back()).toBe(true);
    expect(s.selected).toBeNull();
    expect(s.toast).toBeNull();
  });

  it("with nothing open, says one more leaves and lets it", () => {
    const { scene } = setup();
    expect(scene.back()).toBe(false);
    expect((scene as unknown as Inner).toast?.text).toBe("Back again to leave");
  });
});

describe("a drag that starts just beside something", () => {
  beforeAll(() => installFakeCanvas());

  /** Three free tiles in a row on owned land, with an item put on the first. */
  function withItem() {
    const s = setup();
    const w = s.world;
    let x = 0;
    let y = 0;
    search: for (y = 0; y < 128; y++) for (x = 0; x < 126; x++) if (w.free(x, y) && w.free(x + 1, y) && w.free(x + 2, y)) break search;
    w.setItem(x, y, 0);
    s.draw();
    const cam = (s.scene as unknown as { cam: { x: number; toScreenX(x: number): number; toScreenY(y: number): number } }).cam;
    /** A pointer on world pixel (wx, wy). */
    const point = (wx: number, wy: number): PointerAt => {
      const dx = cam.toScreenX(wx);
      const dy = cam.toScreenY(wy);
      return { x: dx / s.f.scale, y: dy / s.f.scale, dx, dy };
    };
    return { ...s, x, y, cam, point };
  }

  it("lifts the item when the press lands on the empty tile just past its edge", () => {
    const s = withItem();
    // 2 world pixels into the empty tile right of the item.
    s.scene.pointerDown(s.point((s.x + 1) * 16 + 2, s.y * 16 + 8));
    s.scene.pointerMove(s.tile(s.x + 2, s.y));
    s.scene.pointerUp(s.tile(s.x + 2, s.y));
    expect(s.world.itemAt(s.x, s.y)).toBe(-1);
    expect(s.world.itemAt(s.x + 2, s.y)).toBe(0);
  });

  it("leaves the item when the press lands in the middle of the empty tile: a finger doesn't pan, a mouse does", () => {
    const s = withItem();
    const camX = s.cam.x;
    for (const mouse of [false, true]) {
      const from = { ...s.tile(s.x + 1, s.y), mouse };
      s.scene.pointerDown(from);
      const to = { ...from, x: from.x - 40, dx: from.dx - 40 * s.f.scale };
      s.scene.pointerMove(to);
      s.scene.pointerUp(to);
      if (mouse) expect(s.cam.x).toBeGreaterThan(camX);
      else expect(s.cam.x).toBe(camX);
      expect(s.world.itemAt(s.x, s.y)).toBe(0);
    }
  });

  it("stays a tap on the empty tile when it doesn't move", () => {
    const s = withItem();
    const p = s.point((s.x + 1) * 16 + 2, s.y * 16 + 8);
    s.scene.pointerDown(p);
    s.scene.pointerUp(p);
    expect((s.scene as unknown as { selected: unknown }).selected).toBeNull();
    expect(s.world.itemAt(s.x, s.y)).toBe(0);
  });
});

/** Paves a row of five tiles and the row below, for Iron Age machines. */
function pave(w: World, x: number, y: number): void {
  for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 5; dx++) w.ground[(y + dy) * MAP + x + dx] = w.cat.eras.length;
}

describe("a lifted machine", () => {
  beforeAll(() => installFakeCanvas());

  it("is drawn where it would land", () => {
    const s = setup();
    const w = s.world;
    const forge = w.cat.machineId("forge")!;
    // Two spots on owned land with a free tile between them, paved for an Iron Age machine.
    let x = 0;
    let y = 0;
    search: for (y = 0; y < 126; y++) for (x = 0; x < 123; x++) if (w.fits(x, y) && w.fits(x + 2, y)) break search;
    pave(w, x, y);
    w.addMachine(forge, x, y);
    s.draw();
    const drawn: { tx: number; ty: number }[] = [];
    const scene = s.scene as unknown as { drawMachine(p: unknown, index: number, tx: number, ty: number, scale: number): void };
    const own = scene.drawMachine.bind(scene);
    scene.drawMachine = (p, index, tx, ty, scale) => {
      if (scale !== 1) drawn.push({ tx, ty });
      own(p, index, tx, ty, scale);
    };
    // Dropped two tiles to the right.
    s.scene.pointerDown(s.tile(x, y));
    s.scene.pointerMove(s.tile(x + 2, y));
    s.draw();
    s.scene.pointerUp(s.tile(x + 2, y));
    const m = w.machines[w.machineAt(x + 2, y)]!;
    expect([m.x, m.y]).toEqual([x + 2, y]);
    expect(drawn.length).toBeGreaterThan(0);
    const last = drawn[drawn.length - 1]!;
    expect([Math.round(last.tx), Math.round(last.ty)]).toEqual([m.x, m.y]);
  });
});

describe("a selection", () => {
  beforeAll(() => installFakeCanvas());

  const selected = (scene: GameScene) => (scene as unknown as { selected: unknown }).selected;

  it("stays on a machine dragged away", () => {
    let now = 0;
    const s = setup(() => now);
    const w = s.world;
    let x = 0;
    let y = 0;
    search: for (y = 0; y < 126; y++) for (x = 0; x < 123; x++) if (w.fits(x, y) && w.fits(x + 2, y)) break search;
    pave(w, x, y);
    const forge = w.addMachine(w.cat.machineId("forge")!, x, y);
    s.draw();
    // Selected with a long press, then dragged two tiles to the right.
    s.scene.pointerDown(s.tile(x, y));
    now += 0.5;
    s.scene.update(0.5);
    s.scene.pointerUp(s.tile(x, y));
    expect(selected(s.scene)).toEqual({ x, y });
    s.scene.pointerDown(s.tile(x, y));
    s.scene.pointerMove(s.tile(x + 2, y));
    s.scene.pointerUp(s.tile(x + 2, y));
    expect(w.machines[forge]!.x).toBe(x + 2);
    expect(selected(s.scene)).toEqual({ x: x + 2, y });
  });

  it("stays when two other items are merged", () => {
    const s = setup();
    const w = s.world;
    w.setItem(30, 28, w.cat.itemId("clay:2")!);
    w.setItem(26, 32, 0);
    w.setItem(27, 32, 0);
    s.draw();
    s.scene.pointerDown(s.tile(30, 28));
    s.scene.pointerUp(s.tile(30, 28));
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
    s.scene.pointerDown(s.tile(26, 32));
    s.scene.pointerMove(s.tile(27, 32));
    s.scene.pointerUp(s.tile(27, 32));
    expect(w.itemAt(27, 32)).toBe(1);
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
  });

  it("ends when its item is gone, even if another lands on its tile", () => {
    const s = setup();
    const w = s.world;
    w.setItem(30, 28, w.cat.itemId("clay:2")!);
    s.draw();
    s.scene.pointerDown(s.tile(30, 28));
    s.scene.pointerUp(s.tile(30, 28));
    w.setItem(30, 28, w.cat.itemId("clay:1")!);
    expect(selected(s.scene)).toBeNull();
  });
});

describe("a tap and a long press", () => {
  beforeAll(() => installFakeCanvas());

  const selected = (scene: GameScene) => (scene as unknown as { selected: unknown }).selected;

  it("select an item or machine and unselect it again; a long press selects an item too", () => {
    let now = 0;
    const s = setup(() => now);
    const w = s.world;
    w.setItem(26, 32, w.cat.itemId("clay:2")!);
    w.addMachine(w.cat.machineId("bloomery")!, 30, 28);
    s.draw();
    const tap = (x: number, y: number) => {
      s.scene.pointerDown(s.tile(x, y));
      s.scene.pointerUp(s.tile(x, y));
    };
    tap(30, 28);
    expect(selected(s.scene)).toEqual({ x: 30, y: 28 });
    tap(30, 28);
    expect(selected(s.scene)).toBeNull();
    tap(26, 32);
    expect(selected(s.scene)).toEqual({ x: 26, y: 32 });
    tap(26, 32);
    expect(selected(s.scene)).toBeNull();
    // A long press selects it while the finger is still down, and letting go keeps it selected.
    s.scene.pointerDown(s.tile(26, 32));
    now += 0.5;
    s.scene.update(0.5);
    expect(selected(s.scene)).toEqual({ x: 26, y: 32 });
    s.scene.pointerUp(s.tile(26, 32));
    expect(selected(s.scene)).toEqual({ x: 26, y: 32 });
  });
});

describe("every structure's panel", () => {
  beforeAll(() => installFakeCanvas());

  type Button = { x: number; y: number; w: number; h: number };

  it("takes it apart with its lowest button, a machine and a warehouse alike", () => {
    const cases = [
      { place: (w: World) => w.addMachine(w.cat.machineId("forge")!, 30, 28), left: "furnace" },
      { place: (w: World) => w.addContainer(w.cat.containerId("warehouse")!, 30, 28), left: "storehouse" },
    ];
    for (const { place, left } of cases) {
      let now = 0;
      const s = setup(() => now);
      place(s.world);
      s.world.currencies[1] = 500;
      s.draw();
      s.scene.pointerDown(s.tile(30, 28));
      now += 0.5;
      s.scene.update(0.5);
      s.scene.pointerUp(s.tile(30, 28));
      s.draw();
      const panel = (s.scene as unknown as { buttons: Button[]; panelBox: Button }).panelBox;
      const buttons = (s.scene as unknown as { buttons: Button[] }).buttons.filter((b) => b.y >= panel.y && b.x > 40);
      const lowest = buttons.reduce((a, b) => (b.y > a.y ? b : a));
      const p = s.at(lowest.x + 2, lowest.y + 2);
      s.scene.pointerDown(p);
      s.scene.pointerUp(p);
      // What it grew out of stays on its tile.
      expect(s.world.structure(30, 28)?.key).toBe(left);
    }
  });
});

describe("a button", () => {
  beforeAll(() => installFakeCanvas());

  type Button = { x: number; y: number; w: number; h: number };

  it("fires on letting go, and not at all when the finger slides off first", () => {
    const s = setup();
    const w = s.world;
    w.setItem(30, 28, w.cat.itemId("clay:2")!);
    s.draw();
    s.scene.pointerDown(s.tile(30, 28));
    s.scene.pointerUp(s.tile(30, 28));
    s.draw();
    const sell = (s.scene as unknown as { buttons: Button[] }).buttons.filter((b) => b.y >= s.f.height - 48 && b.x > 40 && b.h === BUTTON_H).at(-1)!;
    const on = s.at(sell.x + 2, sell.y + 2);
    s.scene.pointerDown(on);
    expect(w.itemAt(30, 28)).toBeGreaterThanOrEqual(0); // not yet
    s.scene.pointerMove(s.at(sell.x - 30, sell.y - 30));
    s.scene.pointerUp(s.at(sell.x - 30, sell.y - 30));
    expect(w.itemAt(30, 28)).toBeGreaterThanOrEqual(0); // slid off: kept
    s.scene.pointerDown(on);
    s.scene.pointerUp(on);
    expect(w.itemAt(30, 28)).toBe(-1);
  });

  it("in a menu fires on letting go too", () => {
    const { scene, f, draw, at } = setup();
    const menu = (scene as unknown as { menu: { open: boolean; show(): void; buttons: Button[] } }).menu;
    menu.show();
    draw();
    const close = menu.buttons.at(-1)!;
    const p = at(close.x + 2, close.y + 2);
    scene.pointerDown(p);
    expect(menu.open).toBe(true);
    scene.pointerUp(p);
    expect(menu.open).toBe(false);
    expect(f.width).toBeGreaterThan(0);
  });
});

describe("an item dropped into something", () => {
  beforeAll(() => installFakeCanvas());

  type Flights = { fx: { flights: { fx: number; fy: number; to: { x: number; y: number }; into?: boolean }[] } };

  it("goes into a jar from where it was let go, not from where it was picked up", () => {
    const s = setup();
    const w = s.world;
    const clay = w.cat.itemId("clay:2")!;
    w.setItem(26, 32, clay);
    w.addContainer(0, 30, 28);
    s.draw();
    s.scene.pointerDown(s.tile(26, 32));
    s.scene.pointerMove(s.tile(30, 28));
    s.scene.pointerUp(s.tile(30, 28));
    expect(boxCount(w.containers[0]!)).toBe(1);
    const f = (s.scene as unknown as Flights).fx.flights;
    expect(f).toHaveLength(1);
    expect(Math.abs(f[0]!.fx - 30 * 16)).toBeLessThan(2);
    expect(Math.abs(f[0]!.fy - 28 * 16)).toBeLessThan(2);
  });

  it("flies into the middle of a machine it feeds", () => {
    const s = setup();
    const w = s.world;
    const bloomery = w.cat.machineId("bloomery")!;
    const m = w.addMachine(bloomery, 30, 28);
    const input = w.machines[m]!.inputs[0]!;
    w.setItem(26, 32, input);
    s.draw();
    s.scene.pointerDown(s.tile(26, 32));
    s.scene.pointerMove(s.tile(30, 28));
    s.scene.pointerUp(s.tile(30, 28));
    expect(w.machines[m]!.buffer[0]).toBe(1);
    const f = (s.scene as unknown as Flights).fx.flights;
    expect(f).toHaveLength(1);
    expect(f[0]!.into).toBe(true);
    expect(f[0]!.to).toEqual({ x: 30, y: 28 });
    expect(Math.abs(f[0]!.fx - 30 * 16)).toBeLessThan(2);
  });
});

describe("a new find", () => {
  beforeAll(() => installFakeCanvas());

  type Labels = { fx: { labels: { text: string; x: number; y: number }[] }; apply(e: GameEvent): void };

  it("floats its name up wherever it went, however it came", () => {
    const s = setup();
    const inner = s.scene as unknown as Labels;
    const item = s.world.cat.itemId("clay:3")!;
    const at = { x: 30, y: 28 };
    const events: GameEvent[] = [
      { kind: "spawn", from: at, to: at, item, found: true },
      { kind: "pulled", from: at, to: at, item, machine: 0, found: true },
      { kind: "made", from: at, to: at, item, machine: 0, into: -1, container: 0, found: true },
      { kind: "made", from: at, to: at, item, machine: 0, into: 1, container: -1, found: true },
    ];
    s.world.addMachine(s.world.cat.machineId("camp")!, 30, 29);
    s.world.addMachine(s.world.cat.machineId("camp")!, 31, 28);
    for (const e of events) {
      inner.fx.labels.length = 0;
      inner.apply(e);
      expect(inner.fx.labels.map((l) => l.text)).toEqual(["New: clay coil"]);
    }
  });
});

describe("the info panel and toasts", () => {
  beforeAll(() => installFakeCanvas());

  type Inner = {
    selected: { x: number; y: number } | null;
    panelBox: unknown;
    panelReveal: { visible: boolean; busy: boolean };
    toast: { text: string } | null;
    menu: { open: boolean; show(page?: string): void };
    say(text: string): void;
  };
  const drawNow = (scene: GameScene, f: Fit) => {
    const ctx = new FakeCanvas(f.deviceW, f.deviceH).getContext("2d") as unknown as Draw2D;
    scene.draw({ ctx, gfx: new Gfx(ctx), fit: f });
  };

  it("slides the panel away showing what it was about, taking no presses on the way", () => {
    const { scene, world, f, draw } = setup();
    const s = scene as unknown as Inner;
    world.setItem(30, 28, 0);
    s.selected = { x: 30, y: 28 };
    draw();
    expect(s.panelBox).not.toBeNull();
    expect(scene.back()).toBe(true);
    scene.update(0.02);
    expect(scene.animating()).toBe(true);
    drawNow(scene, f);
    expect(s.panelReveal.visible).toBe(true);
    expect(s.panelBox).toBeNull();
    for (let i = 0; i < 30; i++) scene.update(1 / 60);
    expect(s.panelReveal.busy).toBe(false);
    expect(s.panelReveal.visible).toBe(false);
  });

  it("drops the panel at once when what it was about is gone", () => {
    const { scene, world, f, draw } = setup();
    const s = scene as unknown as Inner;
    world.setItem(30, 28, 0);
    s.selected = { x: 30, y: 28 };
    draw();
    world.setItem(30, 28, -1);
    scene.update(0.02);
    drawNow(scene, f);
    expect(s.panelReveal.visible).toBe(false);
  });

  it("shows a toast over a modal menu, keeping the loop awake until it has gone", () => {
    const { scene } = setup();
    const s = scene as unknown as Inner;
    s.menu.show("saves");
    scene.update(1);
    s.say("Saved to your downloads");
    scene.update(0.02);
    expect(scene.animating()).toBe(true);
    for (let i = 0; i < 120; i++) scene.update(1 / 60);
    expect(s.toast).toBeNull();
    expect(scene.animating()).toBe(false);
  });
});

describe("a drop that can't be", () => {
  beforeAll(() => installFakeCanvas());

  type Slides = { fx: { slides: { item: number | null; from: { x: number; y: number }; to: { x: number; y: number }; size: number }[] } };
  const slides = (scene: GameScene) => (scene as unknown as Slides).fx.slides;

  it("slides the item back home from where it was let go", () => {
    const s = setup();
    const w = s.world;
    const clay = w.cat.itemId("clay:2")!;
    w.setItem(26, 32, clay);
    // Off the owned land: it can't go there.
    const far = { x: 26, y: 18 };
    expect(w.owned(far.x, far.y)).toBe(false);
    s.draw();
    s.scene.pointerDown(s.tile(26, 32));
    s.scene.pointerMove(s.tile(far.x, far.y));
    s.scene.pointerUp(s.tile(far.x, far.y));
    expect(w.itemAt(26, 32)).toBe(clay);
    expect(slides(s.scene)).toHaveLength(1);
    const sl = slides(s.scene)[0]!;
    expect(sl).toMatchObject({ item: clay, to: { x: 26, y: 32 } });
    expect(Math.abs(sl.from.x - far.x)).toBeLessThan(0.2);
    expect(Math.abs(sl.from.y - far.y)).toBeLessThan(0.2);
  });

  it("slides a structure back home", () => {
    const s = setup();
    const w = s.world;
    const m = w.addMachine(w.cat.machineId("bloomery")!, 30, 28);
    s.draw();
    s.scene.pointerDown(s.tile(30, 28));
    s.scene.pointerMove(s.tile(30, 18));
    s.scene.pointerUp(s.tile(30, 18));
    expect(w.machineAt(30, 28)).toBe(m);
    expect(slides(s.scene)).toEqual([expect.objectContaining({ item: null, to: { x: 30, y: 28 } })]);
  });

  it("doesn't slide anything when let go over its own place", () => {
    const s = setup();
    const w = s.world;
    w.setItem(26, 32, w.cat.itemId("clay:2")!);
    s.draw();
    s.scene.pointerDown(s.tile(26, 32));
    s.scene.pointerMove(s.tile(28, 32));
    s.scene.pointerMove(s.tile(26, 32));
    s.scene.pointerUp(s.tile(26, 32));
    expect(slides(s.scene)).toHaveLength(0);
  });
});

describe("the world while the loop sleeps", () => {
  beforeAll(() => installFakeCanvas());

  /** A game with a Bronze furnace in the middle of a run (it needs no camp or inputs to finish it), and an empty start spawner. */
  function running(clock?: () => number): { scene: GameScene; world: World } {
    const { scene, world } = setup(clock);
    world.addMachine(world.cat.machineId("furnace")!, MAP / 2 + 2, MAP / 2 + 2);
    world.machines[0]!.progress = 0;
    for (const sp of world.spawners) sp.stock = 0;
    return { scene, world };
  }

  it("lets the loop sleep while machines run and spawners refill, and wakes it for their next change", () => {
    const { scene } = running();
    scene.update(1 / 60);
    expect(scene.animating()).toBe(false);
    // Not every frame: the furnace's bar grows a pixel every few ticks, a spawner refills every so often.
    expect(scene.wakeIn()).toBeGreaterThan(0.1);
    expect(scene.wakeIn()).toBeLessThan(5);
  });

  it("says whether a drawn frame showed a pan", () => {
    const { scene, draw } = setup();
    draw();
    draw();
    expect(scene.paintKind()).toBe("other");
    const cam = (scene as unknown as { cam: { pan(dx: number, dy: number): void } }).cam;
    cam.pan(10, 0);
    draw();
    expect(scene.paintKind()).toBe("pan");
    draw();
    expect(scene.paintKind()).toBe("other");
  });

  it("fades the drag grid in and out in a few steps, each frame of them told apart", () => {
    const { scene, world, draw, tile } = setup();
    world.setItem(26, 32, world.cat.itemId("clay:2")!);
    draw();
    draw();
    /** Kinds of the next frames, at 60 a second. */
    const frames = () =>
      Array.from({ length: 15 }, () => {
        scene.update(1 / 60);
        draw();
        return scene.paintKind();
      });
    scene.pointerDown(tile(26, 32));
    scene.pointerMove(tile(26, 32, 20));
    const lifting = frames();
    expect(lifting.filter((k) => k === "grid")).toHaveLength(3);
    expect(lifting.at(-1)).toBe("drag");
    scene.pointerUp(tile(26, 32));
    const dropped = frames();
    expect(dropped.filter((k) => k === "grid")).toHaveLength(3);
    expect(dropped.at(-1)).toBe("other");
  });

  it("wakes for the world's changes on the clock's whole beats, so machines share their wakes", () => {
    for (const later of [100, 100.03, 100.2, 107.77]) {
      let now = 0;
      const { scene, world } = running(() => now);
      // Long after the last touch, with no spawner glowing: nothing but the world wakes the loop.
      for (const sp of world.spawners) sp.untapped = false;
      now = later;
      scene.update(1 / 60);
      const at = now + scene.wakeIn();
      expect(scene.wakeSource()).toBe("bar");
      expect(at).toBeGreaterThan(now);
      expect((at / SIM_BEAT) % 1).toBeLessThan(0.01);
    }
  });

  it("runs the factory's effects as ambient motion, the player's at full speed, and sleeps through those out of sight", () => {
    let now = 0;
    const { scene, world } = setup(() => now);
    for (const sp of world.spawners) sp.untapped = false;
    now = 100;
    scene.update(1 / 60);
    expect(scene.busyReason()).toBeNull();
    const inner = scene as unknown as { fx: Effects; cam: Camera };
    const fx = inner.fx;
    const v = inner.cam.visible();
    const mid = { x: Math.floor((v.x + v.w / 2) / 16), y: Math.floor((v.y + v.h / 2) / 16) };
    fx.byWorld = true;
    fx.feed(3, mid, { x: mid.x + 1, y: mid.y });
    fx.byWorld = false;
    expect(scene.busyReason()).toBe("factory");
    expect(AMBIENT_ONLY.has("factory")).toBe(true);
    fx.pop(mid);
    expect(scene.busyReason()).toBe("effects");
    scene.update(1);
    expect(scene.busyReason()).toBeNull();
    // A merge out of sight, say by a machine's spill: the loop may sleep, and the effects play on meanwhile.
    const far = { x: Math.floor((v.x + v.w) / 16) + 8, y: mid.y };
    fx.pop(far);
    fx.sparkle(far, "A", 6);
    expect(fx.busy).toBe(true);
    expect(scene.busyReason()).toBeNull();
    scene.resumed(1);
    expect(fx.busy).toBe(false);
  });

  it("says what its wake timer is for", () => {
    const { scene } = running();
    scene.update(1 / 60);
    scene.wakeIn();
    // The running furnace's bar grows sooner than an empty spawner refills.
    expect(scene.wakeSource()).toBe("bar");
  });

  it("lets a top item on screen twinkle while the game is in use, and sleep once it settles", () => {
    let now = 1;
    const { scene, world, draw } = setup(() => now);
    world.setItem(MAP / 2, MAP / 2, world.cat.itemId("clay:6")!);
    const twinkles = () => (scene as unknown as { twinkleState(now: number): { next: number } }).twinkleState(now).next;
    draw();
    expect(twinkles()).toBeLessThan(5);
    now = 60;
    draw();
    expect(twinkles()).toBe(Infinity);
    expect(scene.wakeIn()).toBe(Infinity);
  });

  it("pulses a spawner not tapped yet while the game is in use, sleeps once it settles, and stops after its first item", () => {
    let now = 1;
    const { scene, world, draw } = setup(() => now);
    const glow = () => (scene as unknown as { glowState(now: number): { busy: boolean; next: number } }).glowState(now);
    expect(world.spawners.every((sp) => sp.untapped)).toBe(true);
    draw();
    expect(glow().next).toBeLessThan(3);
    now = 60;
    draw();
    expect(glow().next).toBe(Infinity);
    expect(scene.wakeIn()).toBe(Infinity);
    now = 1;
    for (const sp of world.spawners) sp.untapped = false;
    draw();
    expect(glow().next).toBe(Infinity);
  });

  it.each([
    ["a light item rises two pixels", "clay:1", [0, 1, 2, 1, 0]],
    ["a heavy item rises one pixel", "clay:5", [0, 1, 0]],
  ])("wakes the loop only when a bobbing item rises or sinks a pixel, and lets it sleep once they settle: %s", (_, item, hop) => {
    let now = 1;
    const { scene, world, draw } = setup(() => now);
    // The start spawner's pulse would wake the loop too.
    for (const sp of world.spawners) sp.untapped = false;
    for (let y = MAP / 2 - 3; y <= MAP / 2 + 3; y++) for (let x = MAP / 2 - 3; x <= MAP / 2 + 3; x++) if (world.cell(x, y) === 0) world.setItem(x, y, world.cat.itemId(item)!);
    // Close in, where items bob (far out a pixel's hop wouldn't show).
    const cam = (scene as unknown as { cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number } }).cam;
    cam.zoomTo(6, cam.viewW / 2, cam.viewH / 2);
    const inner = scene as unknown as { bobbers: { x: number; y: number }[]; bobNext(now: number): number; bobLift(x: number, y: number, now: number): number; bobMotion(x: number, y: number): string };
    draw();
    draw();
    const at = inner.bobbers.find((b) => inner.bobMotion(b.x, b.y) === "hop")!;
    // Through its next whole hop: it rises and sinks back, and each wake lands on a new pixel.
    while (inner.bobLift(at.x, at.y, now) === 0 && inner.bobLift(at.x, at.y, now + inner.bobNext(now)) === 0) {
      now += inner.bobNext(now);
      draw();
    }
    const lifts = [inner.bobLift(at.x, at.y, now)];
    for (let i = 1; i < hop.length; i++) {
      now += inner.bobNext(now);
      draw();
      expect(scene.animating()).toBe(false);
      lifts.push(inner.bobLift(at.x, at.y, now));
    }
    expect(lifts).toEqual(hop);
    now = 60;
    draw();
    expect(inner.bobNext(now)).toBe(Infinity);
    expect(scene.wakeIn()).toBe(Infinity);
  });

  it.each([
    ["breathes", "clay:1", "breath", [0, 1, 2, 1, 0]],
    ["breathes", "clay:5", "breath", [0, 1, 0]],
    ["wobbles", "clay:1", "wobble", [0, 1, 2, 1, 0, -1, -2, -1, 0]],
    ["wobbles", "clay:5", "wobble", [0, 1, 0, -1, 0]],
  ])("lets some bobbing items move otherwise, a heavier one less, waking the loop only for a new pixel: %s (%s)", (_, item, motion, path) => {
    let now = 1;
    const { scene, world, draw } = setup(() => now);
    // The start spawner's pulse would wake the loop too.
    for (const sp of world.spawners) sp.untapped = false;
    for (let y = MAP / 2 - 3; y <= MAP / 2 + 3; y++) for (let x = MAP / 2 - 3; x <= MAP / 2 + 3; x++) if (world.cell(x, y) === 0) world.setItem(x, y, world.cat.itemId(item)!);
    const cam = (scene as unknown as { cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number } }).cam;
    cam.zoomTo(6, cam.viewW / 2, cam.viewH / 2);
    const inner = scene as unknown as {
      bobbers: { x: number; y: number }[];
      bobNext(now: number): number;
      bobStep(x: number, y: number, now: number): number;
      bobLift(x: number, y: number, now: number): number;
      bobMotion(x: number, y: number): string;
    };
    draw();
    draw();
    // Every motion is dealt out.
    expect(new Set(inner.bobbers.map((b) => inner.bobMotion(b.x, b.y)))).toEqual(new Set(["hop", "breath", "wobble"]));
    const at = inner.bobbers.find((b) => inner.bobMotion(b.x, b.y) === motion)!;
    while (inner.bobStep(at.x, at.y, now) === 0 && inner.bobStep(at.x, at.y, now + inner.bobNext(now)) === 0) {
      now += inner.bobNext(now);
      draw();
    }
    // Other items' motions wake the loop too: keep the changes only.
    const steps = [inner.bobStep(at.x, at.y, now)];
    while (steps.length < path.length) {
      now += inner.bobNext(now);
      draw();
      expect(scene.animating()).toBe(false);
      const step = inner.bobStep(at.x, at.y, now);
      if (step !== steps.at(-1)) {
        // A pixel at a time.
        expect(Math.abs(step - steps.at(-1)!)).toBe(1);
        steps.push(step);
      }
      // Only a hop lifts.
      expect(inner.bobLift(at.x, at.y, now)).toBe(0);
    }
    expect(steps).toEqual(path);
  });

  it("with animations off, no item hops or glints, and nothing wakes the loop for them", () => {
    const now = 1;
    const { scene, world, draw } = setup(() => now);
    // The start spawner's pulse would wake the loop too.
    for (const sp of world.spawners) sp.untapped = false;
    for (let y = MAP / 2 - 3; y <= MAP / 2 + 3; y++) for (let x = MAP / 2 - 3; x <= MAP / 2 + 3; x++) if (world.cell(x, y) === 0) world.setItem(x, y, world.cat.itemId("clay:1")!);
    world.setItem(MAP / 2, MAP / 2, world.cat.itemId("clay:6")!);
    const cam = (scene as unknown as { cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number } }).cam;
    cam.zoomTo(6, cam.viewW / 2, cam.viewH / 2);
    const inner = scene as unknown as { bobbers: unknown[]; bobNext(now: number): number; twinkleState(now: number): { next: number } };
    animationSetting.set(false);
    try {
      draw();
      draw();
      expect(inner.bobbers).toEqual([]);
      expect(inner.bobNext(now)).toBe(Infinity);
      expect(inner.twinkleState(now).next).toBe(Infinity);
    } finally {
      animationSetting.set(true);
    }
    draw();
    expect(inner.bobbers.length).toBeGreaterThan(0);
    expect(inner.twinkleState(now).next).toBeLessThan(Infinity);
  });

  it("picks other bobbing items when an item changes, and none starts mid-hop", () => {
    let now = 1;
    const { scene, world, draw } = setup(() => now);
    for (let y = MAP / 2 - 8; y <= MAP / 2 + 8; y++) for (let x = MAP / 2 - 6; x <= MAP / 2 + 6; x++) if (world.cell(x, y) === 0) world.setItem(x, y, world.cat.itemId("clay:1")!);
    const cam = (scene as unknown as { cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number } }).cam;
    cam.zoomTo(6, cam.viewW / 2, cam.viewH / 2);
    const inner = scene as unknown as { bobRound: number; bobSince: number; bobbers: { x: number; y: number }[]; bobStep(x: number, y: number, now: number): number; itemsLayer: { stats: { builds: number } } };
    draw();
    draw();
    const round = inner.bobRound;
    const builds = inner.itemsLayer.stats.builds;
    // Time alone changes nothing within a round.
    for (let i = 0; i < 16; i++) {
      now += 0.25;
      draw();
    }
    expect(inner.bobRound).toBe(round);
    expect(inner.itemsLayer.stats.builds).toBe(builds);
    // A quarter way into a beat, so some items are mid-hop.
    now += 0.125;
    draw();
    // An item changes: the layer repaints, and with it come other bobbing tiles, all at rest.
    const before = inner.bobbers.map((b) => `${b.x},${b.y}`).join(" ");
    world.setItem(MAP / 2, MAP / 2, world.cat.itemId("clay:2")!);
    draw();
    expect(inner.itemsLayer.stats.builds).toBe(builds + 1);
    expect(inner.bobRound).toBe(round + 1);
    expect(inner.bobbers.map((b) => `${b.x},${b.y}`).join(" ")).not.toBe(before);
    for (const b of inner.bobbers) expect(inner.bobStep(b.x, b.y, now)).toBe(0);
    // Not by luck: some of them were due mid-hop and wait for their next.
    const since = inner.bobSince;
    inner.bobSince = -Infinity;
    expect(inner.bobbers.some((b) => inner.bobStep(b.x, b.y, now) > 0)).toBe(true);
    inner.bobSince = since;
  });

  it("picks other bobbing items at least every few seconds while the game is in use, with all of them at rest", () => {
    let now = 1;
    const { scene, world, draw } = setup(() => now);
    // The start spawner's pulse would wake the loop too.
    for (const sp of world.spawners) sp.untapped = false;
    for (let y = MAP / 2 - 3; y <= MAP / 2 + 3; y++) for (let x = MAP / 2 - 3; x <= MAP / 2 + 3; x++) if (world.cell(x, y) === 0) world.setItem(x, y, world.cat.itemId("clay:1")!);
    const cam = (scene as unknown as { cam: { zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number } }).cam;
    cam.zoomTo(6, cam.viewW / 2, cam.viewH / 2);
    const inner = scene as unknown as { bobRound: number; bobSince: number; bobbers: { x: number; y: number }[]; bobNext(now: number): number; bobStep(x: number, y: number, now: number): number; itemsLayer: { stats: { builds: number } } };
    draw();
    draw();
    const start = inner.bobSince;
    const round = inner.bobRound;
    const builds = inner.itemsLayer.stats.builds;
    // Woken only by the bobbing items, as the loop would be.
    while (inner.bobRound === round) {
      now += inner.bobNext(now);
      const lifted = inner.bobbers.filter((b) => inner.bobStep(b.x, b.y, now) > 0).length;
      expect(now - start).toBeLessThan(10);
      draw();
      if (inner.bobRound !== round) expect(lifted).toBe(0);
    }
    expect(now - start).toBeGreaterThanOrEqual(5);
    expect(inner.itemsLayer.stats.builds).toBe(builds + 1);
    for (const b of inner.bobbers) expect(inner.bobStep(b.x, b.y, now)).toBe(0);
    expect(scene.perfGauges().bob_reshuffles).toBe(1);
    // Once the game sits unused, the items rest and stay as they are.
    now += 60;
    draw();
    const resting = inner.bobRound;
    for (let i = 0; i < 40; i++) {
      now += 0.25;
      draw();
    }
    expect(inner.bobRound).toBe(resting);
    expect(scene.perfGauges().bob_reshuffles).toBe(1);
  });

  it("catches up on the time asleep exactly as if it had stepped every tick", () => {
    const a = running();
    const b = running();
    const start = a.world.tick;
    a.scene.resumed(30);
    for (let i = 0; i < 10 && (i === 0 || a.scene.animating()); i++) a.scene.update(1 / 60);
    const ticks = a.world.tick - start;
    expect(ticks).toBeGreaterThanOrEqual(30 * 20);
    // Plus the few frames run after it.
    expect(ticks).toBeLessThanOrEqual(30 * 20 + 4);
    const made: GameEvent[] = [];
    for (let i = 0; i < ticks; i++) made.push(...step(b.world));
    expect(made.some((e) => e.kind === "made")).toBe(true);
    expect(a.world.toSave()).toEqual(b.world.toSave());
  });

  it("fills a machine's bar on the map in whole world pixels", () => {
    const { scene, world, draw } = { ...setup() };
    world.addMachine(world.cat.machineId("furnace")!, MAP / 2 + 2, MAP / 2 + 2);
    const rects: number[] = [];
    const painter = { rect: (_x: number, _y: number, w: number) => void rects.push(w) };
    world.machines[0]!.progress = 25;
    (scene as unknown as { drawMachine(p: unknown, i: number, tx: number, ty: number, s: number): void }).drawMachine({ ...painter, sprite: () => {} }, 0, 0, 0, 1);
    draw();
    expect(rects.every((w) => Number.isInteger(w))).toBe(true);
    expect(rects).toContain(Math.floor((12 * 25) / world.cat.machines[world.machines[0]!.kind]!.workTicks));
  });
});

describe("the info card", () => {
  beforeAll(() => installFakeCanvas());

  type Hit = { x: number; y: number; w: number; h: number; label?: string; subject?: { type: string; kind: number } | null };
  type Inner = {
    journal: { show(): void; showTab(tab: string): void; entries: Hit[]; head: Hit[] };
    info: { open: boolean; subject: { type: string; kind: number } | null };
  };
  const press = (s: ReturnType<typeof setup>, b: Hit) => {
    const p = s.at(b.x + b.w / 2, b.y + b.h / 2);
    s.scene.pointerDown(p);
    s.scene.pointerUp(p);
  };

  it("opens from the journal's footer for a tapped item, over the journal, and a back press shuts it first", () => {
    const s = setup();
    const inner = s.scene as unknown as Inner;
    const item = 0;
    s.world.discover(item);
    inner.journal.show();
    s.draw();
    press(s, inner.journal.entries.find((e) => e.subject?.type === "item" && e.subject.kind === item)!);
    s.draw();
    // The badge is the last thing in the head: drawn in the footer after the close button and tabs.
    press(s, inner.journal.head[inner.journal.head.length - 1]!);
    expect(inner.info.subject).toEqual({ type: "item", kind: item });
    expect(s.scene.back()).toBe(true);
    expect(inner.info.open).toBe(false);
    expect((s.scene as unknown as { journal: { open: boolean } }).journal.open).toBe(true);
  });

  it("opens from the journal's Structures tab for a structure on your land", () => {
    const s = setup();
    const inner = s.scene as unknown as Inner;
    inner.journal.show();
    inner.journal.showTab("structures");
    s.draw();
    const kind = s.world.spawners[0]!.kind;
    const entry = inner.journal.entries.find((e) => e.subject?.type === "spawner" && e.subject.kind === kind)!;
    expect(entry.label).toContain("levels up to");
    press(s, entry);
    s.draw();
    press(s, inner.journal.head[inner.journal.head.length - 1]!);
    expect(inner.info.subject).toEqual({ type: "spawner", kind });
  });

  it("opens from tapping the selection panel's text, in the bar and in the column", () => {
    for (const wide of [false, true]) {
      const s = setup(() => 0, wide);
      s.world.setItem(30, 28, 0);
      (s.scene as unknown as { selected: unknown }).selected = { x: 30, y: 28 };
      s.draw();
      // Just right of the picture in the bar, just under it in the column.
      press(s, wide ? { x: 10, y: 20 + 5 + 36 + 4, w: 80, h: 8 } : { x: 46, y: s.f.height - 30, w: 20, h: 8 });
      expect((s.scene as unknown as Inner).info.subject).toEqual({ type: "item", kind: 0 });
    }
  });
});

describe("zoom", () => {
  beforeAll(() => installFakeCanvas());

  type Cam = { zoom: number; x: number; viewW: number };

  it("keeps at most a quarter of the screen past the open land when panning", () => {
    const { scene, world } = setup();
    const cam = (scene as unknown as { cam: Camera }).cam;
    cam.zoomTo(11, cam.viewW / 2, cam.viewH / 2);
    // The start land (tiles 26 to 33) and a 2-tile ring per era open so far.
    const rings = world.era + 1;
    const open = { from: (26 - 2 * rings) * 16, to: (34 + 2 * rings) * 16 };
    cam.pan(1e6, 1e6);
    const v = cam.visible();
    expect(v.x).toBeCloseTo(open.from - v.w / 4);
    expect(v.y).toBeCloseTo(open.from - v.h / 4);
    cam.pan(-1e6, -1e6);
    const u = cam.visible();
    expect(u.x + u.w).toBeCloseTo(open.to + u.w / 4);
    // Zoomed out past half a screen of open land, it stays in the middle.
    cam.zoomTo(1, cam.viewW / 2, cam.viewH / 2);
    cam.pan(500, 500);
    expect(cam.x).toBe(30 * 16);
    expect(cam.y).toBe(30 * 16);
  });

  it("starts at a whole-number level that fits the start land clear of the screen's edges", () => {
    const { scene, f } = setup();
    const cam = (scene as unknown as { cam: Cam }).cam;
    expect(Number.isInteger(cam.zoom)).toBe(true);
    // 8 tiles of 16 px fit with room left on both sides.
    expect(8 * 16 * cam.zoom).toBeLessThanOrEqual(f.deviceW - 2 * 24 * f.scale);
  });

  it("steps one level with the + and - buttons in the top right corner", () => {
    const { scene, f, draw, at } = setup();
    const cam = (scene as unknown as { cam: Cam }).cam;
    const start = cam.zoom;
    draw();
    const plus = at(f.width - 4 - 12, 20 + 4 + 12);
    const minus = at(f.width - 4 - 12, 20 + 4 + 24 + 4 + 12);
    scene.pointerDown(plus);
    scene.pointerUp(plus);
    const closer = cam.zoom;
    expect(closer).toBeGreaterThan(start);
    expect(Number.isInteger(closer)).toBe(true);
    draw();
    scene.pointerDown(minus);
    scene.pointerUp(minus);
    draw();
    scene.pointerDown(minus);
    scene.pointerUp(minus);
    expect(cam.zoom).toBeLessThan(start);
  });

  it("steps one level per pinch past the threshold, and pans with the fingers", () => {
    const { scene } = setup();
    const cam = (scene as unknown as { cam: Cam }).cam;
    const start = cam.zoom;
    const x = cam.x;
    scene.pinchStart();
    scene.pinch(500, 500, 1.1, 0, 0);
    expect(cam.zoom).toBe(start);
    scene.pinch(500, 500, 1.1, 0, 0);
    expect(cam.zoom).toBeGreaterThan(start);
    expect(Number.isInteger(cam.zoom)).toBe(true);
    const z = cam.zoom;
    scene.pinch(500, 500, 1, -30, 0);
    expect(cam.zoom).toBe(z);
    expect(cam.x).toBeGreaterThan(x);
  });

  it("with pinch to zoom off, two fingers only move your land", () => {
    const { scene } = setup();
    const cam = (scene as unknown as { cam: Cam }).cam;
    const start = cam.zoom;
    const x = cam.x;
    pinchZoomSetting.set(false);
    try {
      scene.pinchStart();
      for (let i = 0; i < 5; i++) scene.pinch(500, 500, 1.2, -10, 0);
      expect(cam.zoom).toBe(start);
      expect(cam.x).toBeGreaterThan(x);
    } finally {
      pinchZoomSetting.set(true);
    }
  });
});

describe("an era change", () => {
  beforeAll(() => installFakeCanvas());

  it("draws every frame when the era's goal is a structure", () => {
    const s = setup();
    const cat = s.world.cat;
    s.world.era = 0;
    // Stone Age's goal is the Hearth, made by merging two items.
    const goal = cat.goalBuild[0]!;
    const b = cat.builds.find((x) => x.out.type === goal.type && x.out.kind === goal.kind)!;
    const sp = s.world.spawners[0]!;
    const from = freeSpot(s.world, { x: sp.x + 2, y: sp.y + 2 })!;
    s.world.setItem(from.x, from.y, b.a);
    const to = freeSpot(s.world, { x: sp.x + 3, y: sp.y + 2 })!;
    s.world.setItem(to.x, to.y, b.b);
    const e = drag(s.world, from, to);
    expect(e.kind === "assembled" && e.newEra).toBe(true);
    (s.scene as unknown as { apply(e: GameEvent): void }).apply(e);
    // Before, during and after the flash.
    for (let i = 0; i < 90; i++) {
      s.scene.update(1 / 60);
      if (i % 10 === 0) s.draw();
    }
    expect(s.world.era).toBe(1);
  });

  it("glides the camera to a new spawner off screen after the flash, and it pops in once there", () => {
    // Portrait, where the Bronze Age's Oak wood lies past the right edge of the start land's view.
    const s = setup();
    const w = s.world;
    const cat = w.cat;
    const mid = MAP / 2;
    w.addMachine(cat.machineId("camp")!, mid + 2, mid);
    w.setItem(mid + 1, mid, cat.itemId("bronze:6")!);
    const e = drag(w, { x: mid + 1, y: mid }, { x: mid + 2, y: mid });
    if (e.kind !== "assembled" || !e.newEra) throw new Error();
    const oak = e.spawners[0]!;
    const cam = (s.scene as unknown as { cam: { x: number; y: number; toScreenX(x: number): number; viewW: number } }).cam;
    s.draw();
    expect(cam.toScreenX((oak.x + 1) * 16)).toBeGreaterThan(cam.viewW);
    (s.scene as unknown as { apply(e: GameEvent): void }).apply(e);
    const ec = () => (s.scene as unknown as { eraChange: { shown: number } | null }).eraChange;
    let shownAt = -1;
    for (let i = 0; i < 400 && ec(); i++) {
      s.scene.update(1 / 60);
      if (shownAt < 0 && ec() && ec()!.shown > 0) shownAt = i;
    }
    expect(ec()).toBeNull();
    expect(cam.toScreenX((oak.x + 1) * 16)).toBeLessThan(cam.viewW);
    // It popped in after the glide, not under the flash.
    expect(shownAt / 60).toBeGreaterThan(1.8);
  });

  it("leaves the camera alone when the new spawners show already", () => {
    const s = setup(() => 0, true);
    const w = s.world;
    const cat = w.cat;
    const mid = MAP / 2;
    w.addMachine(cat.machineId("camp")!, mid + 2, mid);
    w.setItem(mid + 1, mid, cat.itemId("bronze:6")!);
    const cam = (s.scene as unknown as { cam: { x: number; y: number; zoomTo(z: number, x: number, y: number): void; viewW: number; viewH: number } }).cam;
    // Far out, the whole of the land shows.
    cam.zoomTo(0.5, cam.viewW / 2, cam.viewH / 2);
    s.draw();
    const e = drag(w, { x: mid + 1, y: mid }, { x: mid + 2, y: mid });
    (s.scene as unknown as { apply(e: GameEvent): void }).apply(e);
    const before = { x: cam.x, y: cam.y };
    for (let i = 0; i < 300; i++) s.scene.update(1 / 60);
    expect({ x: cam.x, y: cam.y }).toEqual(before);
  });
});

describe("the guide", () => {
  beforeAll(() => installFakeCanvas());

  type Card = { lesson: { type: string } | null; points: boolean; hits: { x: number; y: number; w: number; h: number }[] };
  type Guided = { lessonCard: Card; pointer: { menu: string | null; tiles: unknown[] } | null; drawer: { open: boolean; point: unknown }; cam: Camera; glide: unknown };
  const inner = (scene: GameScene) => scene as unknown as Guided;

  /** An Iron Age game that has made a sett, with only the paving lesson left to show. */
  function pavingSetup() {
    const s = setup();
    const w = s.world;
    const cat = w.cat;
    w.era = cat.eras.findIndex((e) => e.id === "iron");
    w.currencies[w.era] = 500;
    w.discover(cat.itemId("cutstone:2")!);
    w.guide.delete("foundation:iron");
    return s;
  }

  const press = (s: ReturnType<typeof setup>, b: { x: number; y: number; w: number; h: number }) => {
    const p = s.at(b.x + b.w / 2, b.y + b.h / 2);
    s.scene.pointerDown(p);
    s.scene.pointerUp(p);
  };

  it("shows a new game's first card once, and nothing behind it", () => {
    const s = setup();
    s.world.era = 0;
    s.world.guide.clear();
    s.scene.update(0.02);
    const card = inner(s.scene).lessonCard;
    expect(card.lesson).toEqual({ type: "era", era: 0 });
    expect(card.points).toBe(false);
    expect(s.world.guide.has("era:stone")).toBe(true);
    s.draw();
    // OK is the only button.
    expect(card.hits).toHaveLength(1);
    press(s, card.hits[0]!);
    expect(card.lesson).toBeNull();
    for (let i = 0; i < 60; i++) s.scene.update(0.02);
    expect(card.lesson).toBeNull();
  });

  it("waits while a finger is down or a menu is open", () => {
    const s = pavingSetup();
    const g = inner(s.scene);
    s.draw();
    s.scene.pointerDown(s.at(100, 300));
    s.scene.update(0.02);
    expect(g.lessonCard.lesson).toBeNull();
    s.scene.pointerUp(s.at(100, 300));
    g.drawer.open = true;
    s.scene.update(0.6);
    expect(g.lessonCard.lesson).toBeNull();
    g.drawer.open = false;
    s.scene.update(0.6);
    expect(g.lessonCard.lesson).toEqual({ type: "foundation", era: s.world.era });
  });

  it("points a foundation's way through the build menu until a tile is laid", () => {
    const s = pavingSetup();
    const g = inner(s.scene);
    s.scene.update(0.02);
    expect(g.lessonCard.points).toBe(true);
    s.draw();
    // Show me stands left of OK.
    press(s, g.lessonCard.hits[1]!);
    expect(g.lessonCard.lesson).toBeNull();
    expect(g.pointer).toMatchObject({ menu: "build" });
    s.draw();
    expect(g.drawer.point).toEqual({ type: "foundation", era: s.world.era });
    // Buy on its card starts laying; a tap on the land lays a tile, and the pointer goes.
    const hammer = s.at(s.f.width - 4 - 12, s.f.height - 4 - 12);
    s.scene.pointerDown(hammer);
    s.scene.pointerUp(hammer);
    (s.scene as unknown as { buy(e: unknown): void }).buy({ type: "foundation", era: s.world.era });
    const spot = freeSpot(s.world, { x: MAP / 2, y: MAP / 2 })!;
    const p = s.tile(spot.x, spot.y);
    s.scene.pointerDown(p);
    s.scene.pointerUp(p);
    expect(s.world.groundAt(spot.x, spot.y)).toBe(s.world.era);
    expect(g.pointer).toBeNull();
  });

  it("glides the camera to what it points at when none of it shows", () => {
    const s = setup();
    const w = s.world;
    const g = inner(s.scene);
    w.guide.delete("structure:jar");
    w.guide.delete("container:jar");
    const spot = freeSpot(w, { x: MAP / 2, y: MAP / 2 })!;
    w.addContainer(w.cat.containerId("jar")!, spot.x, spot.y);
    g.cam.x = 0;
    g.cam.y = 0;
    s.scene.update(0.02);
    expect(g.lessonCard.lesson).toMatchObject({ type: "structure" });
    s.draw();
    press(s, g.lessonCard.hits[1]!);
    expect(g.glide).not.toBeNull();
    expect(s.scene.animating()).toBe(true);
    for (let i = 0; i < 60; i++) s.scene.update(0.02);
    expect(g.glide).toBeNull();
    expect(Math.round(g.cam.x)).toBe((spot.x + 0.5) * 16);
  });

  it("lets the loop sleep while a card is open", () => {
    const s = pavingSetup();
    s.scene.update(0.02);
    s.scene.settle();
    expect(inner(s.scene).lessonCard.lesson).not.toBeNull();
    expect(s.scene.busyReason()).toBeNull();
  });
});
