// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The game: the map with its items and spawners, and the bars around it.
// One finger taps spawners, drags items to merge or move them, drags
// spawners to move them and drags the ground to pan; two fingers zoom.
// The lock button in the top bar freezes the view (no pan or zoom) so
// presses can't slip into moving the map.
// A lifted item floats above the finger and lands where it is drawn; while
// it is held, a faint grid shows the tiles and the tile it would land on
// lights up, brighter when the drop would merge.
// Tapping an item selects it (to sell it); tapping wild land next to yours
// offers it for sale. Around the land lies the wild (ground.ts), with
// animals roaming it (ambient.ts). The simulation runs in fixed ticks while the game is
// open; the scene only turns input into rule calls and draws the world.
// Each action is also reported to the play stats (core/stats.ts) with how
// long the finger was down and how far the drag went.

import { itemSprite, machineSprite, platformSprite, spawnerSprite } from "../art/index.ts";
import type { StatInput } from "../core/stats.ts";
import { audio } from "../engine/audio.ts";
import { Camera } from "../engine/camera.ts";
import { ChunkLayer, scaleFor } from "../engine/chunks.ts";
import type { Fit } from "../engine/display.ts";
import { SMALL } from "../engine/font.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import type { Frame, Scene } from "../engine/scene.ts";
import { mark, measure } from "../engine/debug.ts";
import { viewLockSetting } from "../engine/setting.ts";
import { WorldPainter } from "../engine/world.ts";
import { TICKS_PER_SECOND } from "../game/catalog.ts";
import {
  build,
  buyHint,
  buyPlot,
  canBuild,
  canBuyPlot,
  drag,
  dropKind,
  machinePrice,
  machineStatus,
  plotPrice,
  sell,
  setBench,
  step,
  tap,
  type At,
  type GameEvent,
} from "../game/rules.ts";
import { MAP, PLOT, type World } from "../game/world.ts";
import { CHUNK, MAX_CHUNK_SCALE, SHADOW, TILE, Terrain, paintGroundChunk } from "./ground.ts";
import { Ambient } from "./ambient.ts";
import { BIRD, BUTTERFLY, RABBIT_HOP, RABBIT_SIT } from "../art/nature.ts";
import { Journal } from "../menu/journal.ts";
import { Menu, type MenuActions } from "../menu/menu.ts";
import { BenchPicker } from "./bench.ts";
import { EraChange } from "./era.ts";
import { BuildBar } from "./build.ts";
import { Effects } from "./fx.ts";
import { eraTheme } from "./music.ts";
import { buttonPanel, eraStyle, framePanel } from "./style.ts";

/** Seconds a sold item's currency icon takes to reach the counter. */
const COIN_TIME = 0.45;
/** Device pixels a press may move and still count as a tap. */
const TAP_SLOP = 12;
/** World pixels the centre of a lifted item floats above the finger. */
const LIFT = 10;
/** Size of a lifted item. */
const HELD_SCALE = 1.15;
/** Seconds the drag grid takes to fade in or out. */
const GRID_FADE = 0.15;
const TICK = 1 / TICKS_PER_SECOND;

/** What the game asks of its host: the menu's actions, and where to report play stats. */
export type GameActions = Omit<MenuActions, "click"> & { record?(input: StatInput): void };

/** `since` is the clock time the finger went down. */
type Hold =
  | { kind: "item"; from: At; start: PointerAt; at: PointerAt; moved: boolean; since: number }
  | { kind: "structure"; from: At; start: PointerAt; at: PointerAt; moved: boolean; since: number }
  | { kind: "pan"; start: PointerAt; at: PointerAt; moved: boolean; since: number }
  /** A press on the build bar: scrolls it, or drags machine kind `machine` out to place it. */
  | { kind: "build"; machine: number; start: PointerAt; at: PointerAt; moved: boolean; since: number; placing: boolean };

interface Button {
  x: number;
  y: number;
  w: number;
  h: number;
  run: () => void;
}

export class GameScene implements Scene {
  private readonly world: World;
  private readonly changed: () => void;
  private readonly cam = new Camera();
  private readonly ground: ChunkLayer;
  private readonly terrain: Terrain;
  private readonly ambient: Ambient;
  /** Seconds on a clock that keeps running while the loop sleeps. */
  private readonly clock: () => number;
  private painter: WorldPainter | null = null;
  private acc = 0;
  private hold: Hold | null = null;
  private selected: At | null = null;
  private plot: { px: number; py: number } | null = null;
  private buttons: Button[] = [];
  private toast: { text: string; time: number } | null = null;
  private readonly fx = new Effects();
  /** Currency icons flying from a sold item to the counter, in logical pixels. */
  private coins: { x: number; y: number; t: number }[] = [];
  /** Seconds the currency counter stays highlighted after a gain. */
  private counterFlash = 0;
  private sinceSave = 0;
  private lastScale = 1;
  /** Drag grid opacity, 0 to 1. */
  private gridFade = 0;

  private readonly menu: Menu;
  private readonly record: (input: StatInput) => void;
  private readonly journal = new Journal(
    () => audio.play("button"),
    (era) => {
      const e = buyHint(this.world, era);
      if (e.kind === "none") audio.play("error");
      else this.apply(e);
      return e.kind !== "none";
    },
  );
  private readonly bar = new BuildBar();
  /** A new era opening, while its animation runs. */
  private eraChange: EraChange | null = null;
  /** Whether the build bar was drawn last frame (a selection panel hides it in portrait). */
  private barShown = false;
  private readonly picker = new BenchPicker(
    (machine, a, b) => this.apply(setBench(this.world, machine, a, b)),
    () => audio.play("button"),
  );

  constructor(world: World, changed: () => void, actions: GameActions, clock: () => number = () => performance.now() / 1000) {
    this.world = world;
    this.record = actions.record ?? (() => {});
    this.changed = changed;
    this.clock = clock;
    this.terrain = new Terrain(world, eraStyle(world.cat.eras[world.era]!.id).fog);
    this.ambient = new Ambient(this.terrain, world.tick ^ 0x5eed, clock());
    this.menu = new Menu({ ...actions, click: () => audio.play("button") });
    this.ground = new ChunkLayer({
      size: CHUNK * TILE,
      cols: MAP / CHUNK,
      rows: MAP / CHUNK,
      paint: (ctx, cx, cy, k) => paintGroundChunk(this.terrain, ctx, cx, cy, k),
    });
    this.cam.setBounds({ x: 0, y: 0, w: MAP * TILE, h: MAP * TILE });
    this.cam.x = (MAP / 2) * TILE;
    this.cam.y = (MAP / 2) * TILE;
    this.cam.minZoom = 0.5;
  }

  enter(fit: Fit): void {
    audio.setTheme(eraTheme(this.world.cat.eras[this.world.era]!.id));
    this.cam.setView(fit.deviceW, fit.deviceH);
    // Fit the start area with a margin.
    this.cam.zoom = Math.min(fit.deviceW, fit.deviceH) / (9.5 * TILE);
  }

  resize(fit: Fit): void {
    this.cam.setView(fit.deviceW, fit.deviceH);
  }

  update(dt: number): void {
    this.acc += dt;
    let ticked = false;
    const sim = mark();
    while (this.acc >= TICK) {
      this.acc -= TICK;
      for (const e of step(this.world)) this.apply(e);
      ticked = true;
    }
    if (ticked) measure("sim", sim);
    if (ticked) {
      this.sinceSave += dt;
      if (this.sinceSave > 2) {
        this.sinceSave = 0;
        this.changed();
      }
    }
    if (this.eraChange) this.updateEraChange(dt);
    if (this.toast && (this.toast.time -= dt) <= 0) this.toast = null;
    this.fx.update(dt);
    const animals = mark();
    this.ambient.view = this.cam.visible();
    this.ambient.update(this.clock());
    measure("animals", animals);
    for (const c of this.coins) c.t += dt;
    const landed = this.coins.filter((c) => c.t >= COIN_TIME).length;
    if (landed > 0) this.counterFlash = 0.35;
    this.coins = this.coins.filter((c) => c.t < COIN_TIME);
    this.counterFlash = Math.max(0, this.counterFlash - dt);
    const fade = dt / GRID_FADE;
    this.gridFade = this.lifted() ? Math.min(1, this.gridFade + fade) : Math.max(0, this.gridFade - fade);
  }

  animating(): boolean {
    if (this.menu.open || this.journal.open || this.picker.open) return false;
    const chunked = scaleFor(this.cam.zoom) <= MAX_CHUNK_SCALE;
    if (this.ambient.busy(this.clock()) || this.eraChange) return true;
    if (this.hold || this.gridFade > 0 || this.toast || this.fx.busy || this.coins.length > 0 || this.counterFlash > 0 || (chunked && this.ground.busy())) return true;
    const cat = this.world.cat;
    if (this.world.machines.some((m) => m.progress >= 0 && m.progress < cat.machines[m.kind]!.workTicks)) return true;
    return this.world.spawners.some((s) => s.stock < cat.spawners[s.kind]!.stock);
  }

  /** Runs the era change: sparks while the light builds, the switch at the flash, then the new spawners one by one. */
  private updateEraChange(dt: number): void {
    const ec = this.eraChange!;
    const before = ec.t;
    ec.update(dt);
    // Sparks every tenth of a second while the light gathers.
    if (ec.styleEra === ec.from && Math.floor(ec.t * 10) !== Math.floor(before * 10)) this.fx.sparkle(ec.at, "zAB*", 3);
    if (!ec.switched && ec.styleEra === ec.to) {
      ec.switched = true;
      const id = this.world.cat.eras[ec.to]!.id;
      this.terrain.fogKey = eraStyle(id).fog;
      this.terrain.update();
      this.ground.invalidateAll();
      audio.setTheme(eraTheme(id));
      audio.play("spawner");
    }
    while (ec.shown < ec.spawners.length && !ec.hidden(ec.shown)) {
      const at = ec.spawners[ec.shown++]!;
      this.fx.pop(at, 0.3);
      this.fx.sparkle(at, "AB*6zO", 12);
      audio.play("spawn");
    }
    if (ec.done) this.eraChange = null;
  }

  /** Whether a tile holds a spawner the era change hasn't shown yet. */
  private eraHides(x: number, y: number): boolean {
    const ec = this.eraChange;
    if (!ec) return false;
    for (let i = ec.shown; i < ec.spawners.length; i++) if (ec.spawners[i]!.x === x && ec.spawners[i]!.y === y) return true;
    return false;
  }

  /** Seconds until something moves on its own again, so a sleeping loop can wake for it. */
  wakeIn(): number {
    if (this.menu.open || this.journal.open || this.picker.open) return Infinity;
    return this.ambient.nextIn(this.clock());
  }

  // ---- input ----

  private tileAt(p: PointerAt): At {
    return { x: Math.floor(this.cam.toWorldX(p.dx) / TILE), y: Math.floor(this.cam.toWorldY(p.dy) / TILE) };
  }

  /** World point at the centre of a lifted item: above the finger, so it stays visible. */
  private heldCentre(p: PointerAt): { x: number; y: number } {
    return { x: this.cam.toWorldX(p.dx), y: this.cam.toWorldY(p.dy) - LIFT };
  }

  /** The tile a lifted item would land on: the one under its centre. */
  private dropAt(p: PointerAt): At {
    const c = this.heldCentre(p);
    return { x: Math.floor(c.x / TILE), y: Math.floor(c.y / TILE) };
  }

  /** The item or spawner being dragged, if any. */
  private lifted(): (Hold & { kind: "item" | "structure" }) | null {
    const h = this.hold;
    return h && (h.kind === "item" || h.kind === "structure") && h.moved ? h : null;
  }

  pointerDown(p: PointerAt): boolean {
    if (this.menu.pointerDown(p)) return true;
    if (this.journal.pointerDown(p)) return true;
    if (this.picker.pointerDown(p)) return true;
    for (const b of this.buttons) {
      if (p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h) {
        audio.play("button");
        b.run();
        return true;
      }
    }
    if (this.barShown && this.bar.contains(p)) {
      this.hold = { kind: "build", machine: this.bar.kindAt(p), start: p, at: p, moved: false, since: this.clock(), placing: false };
      return true;
    }
    const at = this.tileAt(p);
    const w = this.world;
    this.ambient.touch(this.clock());
    this.ambient.startle(this.cam.toWorldX(p.dx), this.cam.toWorldY(p.dy), this.clock());
    const since = this.clock();
    if (w.itemAt(at.x, at.y) >= 0) this.hold = { kind: "item", from: at, start: p, at: p, moved: false, since };
    else if (w.cell(at.x, at.y) < 0) this.hold = { kind: "structure", from: at, start: p, at: p, moved: false, since };
    else this.hold = { kind: "pan", start: p, at: p, moved: false, since };
    return true;
  }

  pointerMove(p: PointerAt): void {
    if (this.journal.open) return this.journal.pointerMove(p);
    if (this.picker.open) return this.picker.pointerMove(p);
    const h = this.hold;
    if (!h) return;
    if (h.kind === "build") {
      if (!h.moved && Math.hypot(p.dx - h.start.dx, p.dy - h.start.dy) > TAP_SLOP) h.moved = true;
      if (!h.placing && h.moved) {
        // Out of the bar with a machine: start placing it; inside: scroll.
        if (!this.bar.contains(p) && h.machine >= 0) {
          h.placing = true;
          audio.play("pick");
        } else this.bar.scrollBy(this.bar.vertical ? h.at.y - p.y : h.at.x - p.x);
      }
      h.at = p;
      return;
    }
    if (!h.moved && Math.hypot(p.dx - h.start.dx, p.dy - h.start.dy) > TAP_SLOP) {
      h.moved = true;
      if (h.kind !== "pan") audio.play("pick");
    }
    if (h.kind === "pan" && h.moved && !viewLockSetting.get()) this.cam.pan(p.dx - h.at.dx, p.dy - h.at.dy);
    h.at = p;
  }

  pointerUp(p: PointerAt): void {
    if (this.journal.open) return this.journal.pointerUp(p);
    if (this.picker.open) return this.picker.pointerUp(p);
    const h = this.hold;
    this.hold = null;
    if (!h) return;
    const w = this.world;
    if (h.kind === "build") {
      if (h.placing) return this.place(h.machine, p);
      if (!h.moved && h.machine >= 0) {
        audio.play("button");
        this.say(t("{name}: drag it onto your land", { name: tr(w.cat.machines[h.machine]!.name) }));
      }
      return;
    }
    const held = Math.round((this.clock() - h.since) * 1000);
    if (!h.moved) {
      // A tap.
      const at = this.tileAt(p);
      if (h.kind === "structure") {
        if (w.machineAt(h.from.x, h.from.y) < 0) return this.apply(tap(w, h.from), held);
        // A machine: show what it does.
        this.plot = null;
        this.selected = this.same(this.selected, h.from) ? null : h.from;
        audio.play("button");
        return;
      }
      this.plot = null;
      if (h.kind === "item") {
        this.selected = this.same(this.selected, at) ? null : at;
        return;
      }
      this.selected = null;
      const px = Math.floor(at.x / PLOT);
      const py = Math.floor(at.y / PLOT);
      if (!w.owned(at.x, at.y) && canBuyPlot(w, px, py)) this.plot = { px, py };
      return;
    }
    if (h.kind === "pan") return;
    this.apply(drag(w, h.from, this.dropAt(p)), held);
  }

  pointerCancel(): void {
    this.hold = null;
    this.journal.pointerCancel();
    this.picker.pointerCancel();
  }

  /** Top-left tile of a machine being placed: its footprint centred under the lifted point. */
  private placeAt(kind: number, p: PointerAt): At {
    const size = this.world.cat.machines[kind]!.size;
    const c = this.heldCentre(p);
    return { x: Math.round(c.x / TILE - size / 2), y: Math.round(c.y / TILE - size / 2) };
  }

  /** Buys and places a machine dragged out of the build bar. */
  private place(kind: number, p: PointerAt): void {
    const w = this.world;
    if (this.bar.contains(p)) return; // dropped back on the bar
    const at = this.placeAt(kind, p);
    const e = build(w, kind, at);
    if (e.kind !== "none") return this.apply(e);
    audio.play("error");
    const k = w.cat.machines[kind]!;
    if (!canBuild(w, kind, at)) this.say(t("It needs free land of its size"));
    else this.say(t("Not enough {currency}", { currency: tr(w.cat.eras[k.era]!.currency) }));
  }

  pinch(cx: number, cy: number, ratio: number, panX: number, panY: number): void {
    this.ambient.touch(this.clock());
    if (!this.menu.open && !this.journal.open && !this.picker.open && !viewLockSetting.get()) this.cam.pinch(cx, cy, ratio, panX, panY);
  }

  wheel(cx: number, cy: number, steps: number): void {
    this.ambient.touch(this.clock());
    if (this.picker.open) this.picker.wheel(steps);
    else if (this.journal.open) this.journal.wheel(steps);
    else if (!this.menu.open && !viewLockSetting.get()) this.cam.wheel(cx, cy, steps);
  }

  private same(a: At | null, b: At): boolean {
    return !!a && a.x === b.x && a.y === b.y;
  }

  /** Reports an action to the play stats. */
  private note(e: GameEvent, hold: number): void {
    const w = this.world;
    const cat = w.cat;
    const dist = "from" in e && "to" in e ? Math.round(Math.hypot(e.to.x - e.from.x, e.to.y - e.from.y) * 10) / 10 : 0;
    const base = { dist, hold, tick: w.tick };
    const item = (id: number) => ({ item: cat.key[id]!, level: cat.level[id]! });
    const structureAt = (at: At) => {
      const s = w.spawnerAt(at.x, at.y);
      const m = w.machineAt(at.x, at.y);
      const key = s >= 0 ? cat.spawners[w.spawners[s]!.kind]!.key : m >= 0 ? cat.machines[w.machines[m]!.kind]!.key : "";
      return { item: key, level: -1 };
    };
    switch (e.kind) {
      case "none":
        return;
      case "merge":
        this.record({ kind: e.recipe ? "recipe" : "merge", ...item(e.item), ...base });
        if (e.newEra) this.record({ kind: "era", item: cat.eras[w.era]!.id, level: -1, ...base });
        return;
      case "spawner-made":
        return this.record({ kind: "spawner", item: cat.spawners[e.spawner]!.key, level: -1, ...base });
      case "spawn":
        return this.record({ kind: "spawn", ...item(e.item), ...base });
      case "empty":
      case "full":
        return this.record({ kind: e.kind, ...structureAt(e.at), ...base });
      case "move":
      case "swap": {
        // After the action the dragged thing sits on `to`.
        const id = w.itemAt(e.to.x, e.to.y);
        return this.record({ kind: e.kind, ...(id >= 0 ? item(id) : structureAt(e.to)), ...base });
      }
      case "sold":
        return this.record({ kind: "sell", ...item(e.item), ...base });
      case "plot":
        return this.record({ kind: "plot", item: `${e.px},${e.py}`, level: -1, ...base });
      case "fed":
        return this.record({ kind: "feed", ...item(e.item), ...base });
      case "built":
        return this.record({ kind: "build", item: cat.machines[w.machines[e.machine]!.kind]!.key, level: -1, ...base });
      case "hint":
        return this.record({ kind: "hint", item: e.recipe, level: -1, ...base });
      case "pulled":
      case "made":
        return; // the machine's doing, not the player's
    }
  }

  private apply(e: GameEvent, hold = 0): void {
    this.note(e, hold);
    if ("found" in e && e.found) this.journal.unseen = true;
    switch (e.kind) {
      case "none":
        return;
      case "merge":
      case "spawner-made":
        this.fx.pop(e.to, e.kind === "merge" ? 0.18 : 0.3);
        this.fx.sparkle(e.to, e.kind === "merge" ? "AB*6" : "AB*6zO", e.kind === "merge" ? 8 : 16);
        if (e.kind === "merge") {
          // Higher levels ring higher, up the pentatonic.
          audio.play("merge", [0, 2, 4, 7, 9, 12, 14][this.world.cat.level[e.item]! - 1] ?? 0);
          if (e.newEra) this.eraChange = new EraChange(this.world.era - 1, this.world.era, e.to, e.spawners);
        } else audio.play("spawner");
        this.selected = null;
        break;
      case "move":
      case "swap":
        audio.play(e.kind === "move" ? "drop" : "swap");
        if (e.kind === "swap") {
          this.fx.slide(this.world.itemAt(e.from.x, e.from.y), e.to, e.from);
        } else this.fx.pop(e.to, 0.12);
        if (this.selected && this.same(this.selected, e.from)) this.selected = e.to;
        break;
      case "spawn":
        audio.play("spawn");
        this.fx.tapSpawner(e.from);
        this.fx.fly(e.item, e.from, e.to);
        break;
      case "empty":
        audio.play("error");
        this.say(t("Empty: it refills over time"));
        return;
      case "full":
        audio.play("error");
        this.say(t("No free space nearby"));
        return;
      case "sold": {
        audio.play("sell");
        this.selected = null;
        const scale = this.lastScale;
        this.coins.push({ x: this.cam.toScreenX(e.at.x * TILE + 8) / scale, y: this.cam.toScreenY(e.at.y * TILE + 8) / scale, t: 0 });
        break;
      }
      case "hint":
        audio.play("buy");
        break;
      case "plot":
        audio.play("buy");
        this.plot = null;
        this.landChanged(e.px, e.py);
        break;
      case "fed":
        audio.play("drop");
        this.fx.pop(e.to, 0.12);
        if (this.selected && this.same(this.selected, e.from)) this.selected = null;
        break;
      case "pulled": {
        // Quiet, like "made". From a spawner it squashes as if tapped.
        if (this.world.spawnerAt(e.from.x, e.from.y) >= 0) this.fx.tapSpawner(e.from);
        if (e.machine < 0) {
          this.fx.fly(e.item, e.from, e.to);
          break;
        }
        const m = this.world.machines[e.machine]!;
        const half = (this.world.cat.machines[m.kind]!.size - 1) / 2;
        this.fx.feed(e.item, e.from, { x: m.x + half, y: m.y + half });
        if (this.selected && this.same(this.selected, e.from)) this.selected = null;
        break;
      }
      case "made":
        // Quiet: many machines would drown out the player's own merges.
        this.fx.fly(e.item, e.from, e.to);
        break;
      case "built":
        audio.play("buy");
        this.fx.pop(e.at, 0.3);
        this.selected = e.at;
        break;
      case "bench":
        this.selected = { x: this.world.machines[e.machine]!.x, y: this.world.machines[e.machine]!.y };
        break;
    }
    this.changed();
  }

  /** Repaints the ground around a bought plot: mist and edges change beyond it too. */
  private landChanged(px: number, py: number): void {
    this.terrain.update();
    const r = Terrain.REACH;
    const last = MAP / CHUNK - 1;
    const c0x = Math.max(0, Math.floor((px * PLOT - r) / CHUNK));
    const c1x = Math.min(last, Math.floor(((px + 1) * PLOT + r) / CHUNK));
    const c0y = Math.max(0, Math.floor((py * PLOT - r) / CHUNK));
    const c1y = Math.min(last, Math.floor(((py + 1) * PLOT + r) / CHUNK));
    for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) this.ground.invalidate(cx, cy);
    this.ambient.populate(this.clock());
  }

  private say(text: string): void {
    this.toast = { text, time: 1.6 };
  }

  // ---- drawing ----

  draw(frame: Frame): void {
    const { ctx, gfx, fit } = frame;
    const p = (this.painter ??= new WorldPainter(ctx));
    const w = this.world;
    const cat = w.cat;
    p.begin(this.cam);
    p.clear("0");
    const v = this.cam.visible();
    const x0 = Math.max(0, Math.floor(v.x / TILE) - 1);
    const y0 = Math.max(0, Math.floor(v.y / TILE) - 1);
    const x1 = Math.min(MAP - 1, Math.ceil((v.x + v.w) / TILE));
    const y1 = Math.min(MAP - 1, Math.ceil((v.y + v.h) / TILE));
    // Far out, the ground comes from cached chunks; close in, tile by tile.
    let since = mark();
    if (scaleFor(this.cam.zoom) <= MAX_CHUNK_SCALE) this.ground.draw(ctx, this.cam, (x, y, ww, hh) => p.edges(x, y, ww, hh));
    else this.drawGroundLive(p, x0, y0, x1, y1);
    measure("ground", since);
    since = mark();
    const now = this.clock();
    for (const r of this.ambient.rabbits) {
      const q = this.ambient.rabbitPos(r, now);
      p.shadow(SHADOW, q.x, q.y + 6, 9, 3, 0.25);
      const s = q.lift > 0 ? RABBIT_HOP : RABBIT_SIT;
      p.sprite(s, q.x, q.y - q.lift * 5 + (s === RABBIT_HOP ? 2 : 0), "normal", 1, 1, !r.right);
    }
    const held = this.lifted();
    const lifted = held ? held.from : null;
    // A lifted machine leaves its whole footprint.
    const liftedMachine = lifted ? w.machineAt(lifted.x, lifted.y) : -1;
    const isLifted = (x: number, y: number) => !!lifted && ((lifted.x === x && lifted.y === y) || (liftedMachine >= 0 && w.machineAt(x, y) === liftedMachine));

    // Land for sale: outline the offered plot.
    if (this.plot) {
      const px = this.plot.px * PLOT * TILE;
      const py = this.plot.py * PLOT * TILE;
      p.rect(px, py, PLOT * TILE, PLOT * TILE, "B", 0.18);
    }
    if (this.selected) {
      // A selected machine lights its whole footprint.
      const m = w.machineAt(this.selected.x, this.selected.y);
      const mm = m >= 0 ? w.machines[m]! : null;
      const size = mm ? cat.machines[mm.kind]!.size : 1;
      const sx = mm ? mm.x : this.selected.x;
      const sy = mm ? mm.y : this.selected.y;
      p.rect(sx * TILE, sy * TILE, size * TILE, size * TILE, "B", 0.25);
    }
    if (this.gridFade > 0) this.drawGrid(p, x0, y0, x1, y1);
    if (held) this.drawTarget(p, held.from, this.dropAt(held.at));
    if (this.eraChange) this.drawEraGlow(p, this.eraChange);

    // "under": rabbits and the marks beneath the items (plot, selection, grid, drop target).
    measure("under", since);
    since = mark();
    // Shadows first, so no shadow falls over a neighbour.
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (w.cell(x, y) === 0 || isLifted(x, y) || this.fx.hides(x, y) || this.eraHides(x, y)) continue;
        // A machine casts its shadow from the bottom row of its footprint only.
        const m = w.machineAt(x, y);
        if (m >= 0 && y !== w.machines[m]!.y + w.cat.machines[w.machines[m]!.kind]!.size - 1) continue;
        p.shadow(SHADOW, x * TILE + 2, y * TILE + 12, 12, 5, 0.28);
      }
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = w.cell(x, y);
        if (c === 0 || isLifted(x, y) || this.fx.hides(x, y) || this.eraHides(x, y)) continue;
        const scale = this.fx.scaleAt(x, y);
        if (c > 0) p.sprite(itemSprite(cat, c - 1), x * TILE, y * TILE, "normal", 1, scale);
        else if (w.spawnerAt(x, y) >= 0) this.drawSpawner(p, w.spawnerAt(x, y), x, y, scale);
        else {
          // Drawn once, from its top-left tile.
          const m = w.machines[w.machineAt(x, y)]!;
          if (m.x === x && m.y === y) this.drawMachine(p, w.machineAt(x, y), x, y, scale);
        }
      }
    }

    measure("tiles", since);
    since = mark();
    // Items on the move: sliding after a swap, flying out of spawners and into machines.
    for (const sl of this.fx.slides) {
      if (sl.item < 0) continue;
      const q = this.fx.slidePos(sl);
      p.shadow(SHADOW, q.x + 2, q.y + 12, 12, 5, 0.28);
      p.sprite(itemSprite(cat, sl.item), q.x, q.y);
    }
    for (const f of this.fx.flights) {
      const q = this.fx.flightPos(f);
      const k = Math.min(1, f.t / f.duration);
      if (!f.into) p.shadow(SHADOW, f.to.x * TILE + 2, f.to.y * TILE + 12, 12, 5, 0.28 * k);
      p.sprite(itemSprite(cat, f.item), q.x, q.y, "normal", 1, q.scale);
    }
    for (const b of this.ambient.butterflies) {
      const q = this.ambient.butterflyPos(b, now);
      const s = BUTTERFLY[q.open ? 0 : 1]!;
      if (!q.resting) p.shadow(SHADOW, q.x - 2, q.y + 8, 4, 2, 0.15);
      p.sprite(s, q.x - 2.5, q.y - 1.5);
    }
    for (const b of this.ambient.birds) {
      const q = this.ambient.birdPos(b, now);
      p.shadow(BIRD[0]!, q.x + 10, q.y + 26, 9, 5, 0.18);
      p.sprite(BIRD[q.frame]!, q.x, q.y, "normal", 1, 1, b.vx < 0);
    }
    // Until the flash, the goal item still sits where the era's first spawner will appear.
    const ec = this.eraChange;
    if (ec && !ec.switched && ec.spawners.length > 0) {
      const goal = cat.goal[ec.from]!;
      const lift = Math.sin(ec.t * 18) * ec.glow;
      p.sprite(itemSprite(cat, goal), ec.at.x * TILE, ec.at.y * TILE - lift, "normal", 1, 1 + 0.15 * ec.glow);
    }
    for (const sp of this.fx.sparks) p.rect(sp.x - 0.75, sp.y - 0.75, 1.5, 1.5, sp.key, Math.min(1, sp.life * 4));

    // A machine dragged out of the build bar: its footprint, green where it fits, and the machine over it.
    const h = this.hold;
    if (h && h.kind === "build" && h.placing) this.drawGhost(p, h.machine, h.at);

    // The held item follows the finger, lifted.
    if (held) {
      const centre = this.heldCentre(held.at);
      const wx = centre.x - TILE / 2;
      // Sprites grow about their bottom centre; put the grown middle on the centre.
      const wy = centre.y + (TILE * HELD_SCALE) / 2 - TILE;
      p.shadow(SHADOW, wx + 1, wy + 19, 14, 6, 0.22);
      const c = w.cell(held.from.x, held.from.y);
      if (c > 0) p.sprite(itemSprite(cat, c - 1), wx, wy, "normal", 1, HELD_SCALE);
      else if (w.spawnerAt(held.from.x, held.from.y) >= 0) this.drawSpawner(p, w.spawnerAt(held.from.x, held.from.y), wx / TILE, wy / TILE, 1.1);
      else if (w.machineAt(held.from.x, held.from.y) >= 0) this.drawMachine(p, w.machineAt(held.from.x, held.from.y), wx / TILE, wy / TILE, 1.1);
    }

    measure("moving", since);
    since = mark();
    this.drawBars(gfx, fit);
    measure("ui", since);
  }

  perfGauges(): Record<string, number> {
    const w = this.world;
    let items = 0;
    for (const c of w.cells) if (c > 0) items++;
    const fx = this.fx;
    return {
      zoom: this.cam.zoom,
      items,
      spawners: w.spawners.length,
      machines: w.machines.length,
      draws: this.painter?.draws ?? 0,
      chunks: this.ground.count,
      chunk_mb: this.ground.heldBytes / 1048576,
      effects: fx.flights.length + fx.slides.length + fx.sparks.length + fx.pops.length + fx.squash.length,
      animals: this.ambient.rabbits.length + this.ambient.butterflies.length + this.ambient.birds.length,
    };
  }

  /** Light gathering on the goal: stepped rings growing and brightening, pixel-art style. */
  private drawEraGlow(p: WorldPainter, ec: EraChange): void {
    const g = ec.glow;
    if (g <= 0) return;
    const cx = ec.at.x * TILE + TILE / 2;
    const cy = ec.at.y * TILE + TILE / 2;
    const rings: [number, string, number][] = [
      [40, "z", 0.12],
      [28, "A", 0.18],
      [18, "B", 0.25],
      [10, "*", 0.35],
    ];
    for (const [r0, key, a] of rings) {
      const r = Math.round(r0 * (0.4 + 0.6 * g));
      p.rect(cx - r, cy - r / 2, r * 2, r, key, a * g);
      p.rect(cx - r / 2, cy - r, r, r * 2, key, a * g);
    }
  }

  /** The ground tile by tile, for zooms too close to cache it in chunks. */
  private drawGroundLive(p: WorldPainter, x0: number, y0: number, x1: number, y1: number): void {
    this.terrain.paint(
      {
        sprite: (s, x, y) => p.sprite(s, x, y),
        rect: (x, y, w, h, key, a) => p.rect(x, y, w, h, key, a),
        shadow: (x, y, w, h, a) => p.shadow(SHADOW, x, y, w, h, a),
      },
      x0,
      y0,
      x1,
      y1,
    );
    // The mist keeps its pixel steps: no smoothing when stretching it.
    const ctx = p.ctx;
    const smoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) {
      for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
        const fog = this.terrain.fogImage(cx, cy);
        if (!fog) continue;
        const [fx, fy, fw, fh] = p.edges(cx * CHUNK * TILE, cy * CHUNK * TILE, CHUNK * TILE, CHUNK * TILE);
        ctx.drawImage(fog, fx, fy, fw, fh);
      }
    }
    ctx.imageSmoothingEnabled = smoothing;
  }

  /**
   * Faint tile lines over owned land, drawn plot by plot so each line is
   * drawn once. Fades out when tiles get too small to aim at anyway.
   */
  private drawGrid(p: WorldPainter, x0: number, y0: number, x1: number, y1: number): void {
    const w = this.world;
    const tilePx = TILE * this.cam.zoom;
    const alpha = 0.16 * this.gridFade * Math.max(0, Math.min(1, (tilePx - 10) / 14));
    if (alpha <= 0) return;
    const px = Math.max(1, Math.round(this.cam.zoom / 4));
    const span = PLOT * TILE;
    for (let py = Math.floor(y0 / PLOT); py <= Math.floor(y1 / PLOT); py++) {
      for (let qx = Math.floor(x0 / PLOT); qx <= Math.floor(x1 / PLOT); qx++) {
        const tx = qx * PLOT;
        const ty = py * PLOT;
        if (!w.owned(tx, ty)) continue;
        // The far edges belong to the neighbour when it is owned too.
        const right = w.owned(tx + PLOT, ty) ? PLOT - 1 : PLOT;
        const bottom = w.owned(tx, ty + PLOT) ? PLOT - 1 : PLOT;
        for (let i = 0; i <= right; i++) p.line((tx + i) * TILE, ty * TILE, 0, span, "0", alpha, px);
        for (let i = 0; i <= bottom; i++) p.line(tx * TILE, (ty + i) * TILE, span, 0, "0", alpha, px);
      }
    }
  }

  /** Lights up the tile a lifted item would land on: gold for a merge, pale for a move or swap. */
  private drawTarget(p: WorldPainter, from: At, to: At): void {
    const kind = dropKind(this.world, from, to);
    if (kind === "none") return;
    const merge = kind === "merge";
    const x = to.x * TILE;
    const y = to.y * TILE;
    p.rect(x, y, TILE, TILE, merge ? "z" : "6", merge ? 0.45 : 0.18);
    const px = Math.max(1, Math.round(this.cam.zoom / 2));
    const key = merge ? "A" : "6";
    const a = merge ? 1 : 0.5;
    p.line(x, y, TILE, 0, key, a, px);
    p.line(x, y + TILE, TILE, 0, key, a, px);
    p.line(x, y, 0, TILE, key, a, px);
    p.line(x + TILE, y, 0, TILE, key, a, px);
  }

  /**
   * A machine with its top-left at tile (tx, ty): its own sprite (or, for
   * one without art, a platform with its output on it), and a bar for the
   * run in progress.
   */
  private drawMachine(p: WorldPainter, index: number, tx: number, ty: number, scale: number): void {
    const w = this.world;
    const m = w.machines[index]!;
    const kind = w.cat.machines[m.kind]!;
    const span = kind.size * TILE;
    const x = tx * TILE;
    const y = ty * TILE;
    const own = machineSprite(w.cat, m.kind);
    if (own) {
      p.sprite(own, x, y, "normal", 1, scale);
      // A workbench shows what it is set to make.
      if (kind.workbench && m.output >= 0) p.sprite(itemSprite(w.cat, m.output), x + 4, y - 6, "normal", 1, scale * 0.6);
    } else {
      p.rect(x + 1, y + 1, span - 2, span - 2, "0", 0.35);
      p.sprite(platformSprite(), x + (span - TILE) / 2, y + span - TILE, "normal", 1, scale * kind.size);
      if (m.output >= 0) p.sprite(itemSprite(w.cat, m.output), x + (span - TILE) / 2, y + span - TILE - 4 * kind.size, "normal", 1, scale * 0.7 * kind.size);
    }
    const fill = m.progress < 0 ? 0 : m.progress / kind.workTicks;
    p.rect(x + 2, y + span - 1, span - 4, 2, "0", 0.8);
    if (fill > 0) p.rect(x + 2, y + span - 1, (span - 4) * fill, 2, fill >= 1 ? "6" : "z");
  }

  private drawSpawner(p: WorldPainter, index: number, tx: number, ty: number, scale: number): void {
    const w = this.world;
    const s = w.spawners[index]!;
    const kind = w.cat.spawners[s.kind]!;
    const own = spawnerSprite(w.cat, s.kind);
    const x = tx * TILE;
    const y = ty * TILE;
    if (own) p.sprite(own, x, y, "normal", 1, scale);
    else {
      p.sprite(platformSprite(), x, y, "normal", 1, scale);
      p.sprite(itemSprite(w.cat, kind.items[0]!), x, y - 4, "normal", 1, scale * 0.8);
    }
    // Stock: a small bar under the spawner.
    const fill = s.stock / kind.stock;
    p.rect(x + 2, y + 15, 12, 2, "0", 0.8);
    if (fill > 0) p.rect(x + 2, y + 15, 12 * fill, 2, fill >= 1 ? "A" : "z");
  }

  private drawBars(gfx: Frame["gfx"], fit: Fit): void {
    const w = this.world;
    const cat = w.cat;
    // During an era change the bars keep the old look until the flash.
    const shownEra = this.eraChange ? this.eraChange.styleEra : w.era;
    const era = cat.eras[shownEra]!;
    const style = eraStyle(era.id);
    gfx.begin(fit.scale, fit.width, fit.height);
    this.lastScale = fit.scale;
    this.buttons = [];
    const text = { key: style.text, shadow: style.shadow };

    // Top bar: currency of the current era.
    framePanel(gfx, style, -1, -1, gfx.width + 2, 15);
    gfx.sprite(itemSprite(cat, cat.itemId(style.coin) ?? 0), 1, -3);
    gfx.text(`${w.currencies[shownEra]} ${tr(era.currency)}`, 17, 3, { ...text, key: this.counterFlash > 0 ? style.accent : style.text });
    // Menu button: three bars, at the right of the top bar.
    const mx = gfx.width - 17;
    for (let i = 0; i < 3; i++) gfx.rect(mx + 3, 3 + i * 3, 10, 2, style.text);
    this.buttons.push({ x: mx - 2, y: 0, w: 19, h: 14, run: () => this.menu.show() });
    // Journal button: a closed book, with a dot when something new was found.
    const jx = mx - 18;
    gfx.rect(jx + 3, 2, 11, 10, style.shadow);
    gfx.rect(jx + 4, 3, 9, 8, style.accent);
    gfx.rect(jx + 5, 3, 1, 8, style.shadow);
    gfx.rect(jx + 8, 5, 3, 1, style.text);
    if (this.journal.unseen) gfx.rect(jx + 12, 1, 3, 3, "A");
    this.buttons.push({ x: jx, y: 0, w: 17, h: 14, run: () => this.journal.show() });
    // View lock button: a padlock, closed and in the accent colour while the view is locked.
    const lx = jx - 15;
    const locked = viewLockSetting.get();
    const lock = locked ? style.accent : style.text;
    gfx.rect(lx + 4, 8, 8, 6, style.shadow);
    gfx.rect(lx + 4, 7, 8, 6, lock);
    gfx.rect(lx + 7, 9, 2, 2, style.shadow);
    // The shackle: down in the body when closed; raised with its left leg free when open.
    const sy = locked ? 3 : 1;
    gfx.rect(lx + 6, sy, 4, 1, lock);
    gfx.rect(lx + 5, sy + 1, 1, locked ? 3 : 2, lock);
    gfx.rect(lx + 10, sy + 1, 1, 6 - sy, lock);
    this.buttons.push({
      x: lx,
      y: 0,
      w: 15,
      h: 14,
      run: () => this.say(viewLockSetting.toggle() ? t("View locked") : t("View unlocked")),
    });
    gfx.text(tr(era.name), lx - 2, 3, { ...text, align: "right" });

    // Bottom panel for a selection: taller for a machine, which shows its inputs.
    const panelH = this.selected && w.machineAt(this.selected.x, this.selected.y) >= 0 ? 34 : 30;
    const py = gfx.height - panelH;
    const machine = this.selected ? w.machineAt(this.selected.x, this.selected.y) : -1;
    if (machine >= 0) this.drawMachinePanel(gfx, style, machine, py, panelH);
    else if (this.selected) {
      const item = w.itemAt(this.selected.x, this.selected.y);
      if (item < 0) this.selected = null;
      else {
        framePanel(gfx, style, -1, py, gfx.width + 2, panelH + 1);
        gfx.text(tr(cat.name[item]!), 6, py + 5, text);
        gfx.text(t("Level {n}", { n: cat.level[item]! }), 6, py + 17, { ...text, key: style.accent });
        const price = cat.price[item]!;
        const at = this.selected;
        this.button(gfx, t("Sell {n}", { n: price }), gfx.width - 6, py + 7, style, () => this.apply(sell(w, at)));
      }
    } else if (this.plot) {
      const cost = plotPrice(w);
      framePanel(gfx, style, -1, py, gfx.width + 2, panelH + 1);
      gfx.text(t("Wild land"), 6, py + 5, text);
      gfx.text(t("{n} {currency}", { n: cost, currency: tr(era.currency) }), 6, py + 17, { ...text, key: style.accent });
      const plot = this.plot;
      this.button(gfx, t("Buy"), gfx.width - 6, py + 7, style, () => {
        const e = buyPlot(w, plot.px, plot.py);
        if (e.kind === "none") {
          audio.play("error");
          this.say(t("Not enough {currency}", { currency: tr(era.currency) }));
        }
        else this.apply(e);
      });
    }

    for (const c of this.coins) {
      const k = Math.min(1, c.t / COIN_TIME);
      const e = k * k;
      gfx.sprite(itemSprite(cat, cat.itemId(style.coin) ?? 0), c.x + (7 - c.x) * e - 8, c.y + (6 - c.y) * e - 8 - Math.sin(k * Math.PI) * 12);
    }

    // The build bar, unless a selection panel is up (or a new era hasn't been revealed yet).
    this.barShown = false;
    if (!this.selected && !this.plot && !(this.eraChange && !this.eraChange.switched)) {
      this.bar.layout(w, gfx.width, gfx.height, 14);
      if (this.bar.visible) {
        this.bar.draw(gfx, style, w);
        this.barShown = true;
      }
    }

    if (this.eraChange) this.drawEraChange(gfx, style, this.eraChange);

    this.journal.draw(gfx, style, w);
    this.picker.draw(gfx, style, w);
    this.menu.draw(gfx, style);
    if (this.menu.open || this.journal.open || this.picker.open) return;

    if (this.toast) {
      const tw = gfx.measureText(this.toast.text) + 12;
      const bottom = this.selected || this.plot ? py : this.barShown && !this.bar.vertical ? this.bar.y : gfx.height;
      const ty = bottom - 22;
      framePanel(gfx, style, Math.floor((gfx.width - tw) / 2), ty, tw, 15);
      gfx.text(this.toast.text, Math.floor(gfx.width / 2), ty + 4, { ...text, align: "center" });
    }
  }

  /** The interface side of an era change: the gleam over the new bars, the flash and the title card. */
  private drawEraChange(gfx: Frame["gfx"], style: ReturnType<typeof eraStyle>, ec: EraChange): void {
    const k = ec.sweep;
    if (k >= 0) {
      // A slanted band of light crossing the top bar and the build bar.
      const x = Math.round(-30 + k * (gfx.width + 60));
      for (let i = 0; i < 6; i++) {
        gfx.rect(x + i * 2, 0, 3, 14, "*", 0.35 - i * 0.05);
        if (this.barShown) gfx.rect(x + i * 2 - (this.bar.vertical ? 0 : 6), this.bar.y, 3, this.bar.h, "*", 0.3 - i * 0.045);
      }
    }
    if (ec.flash > 0) gfx.rect(0, 0, gfx.width, gfx.height, "B", ec.flash * 0.85);
    const a = ec.title;
    if (a > 0) {
      const name = tr(this.world.cat.eras[ec.to]!.name);
      const tw = Math.max(gfx.measureText(name), gfx.measureText(t("A new era begins"))) + 24;
      const x = Math.floor((gfx.width - tw) / 2);
      const y = Math.floor(gfx.height * 0.3);
      framePanel(gfx, style, x, y, tw, 32, a);
      gfx.text(t("A new era begins"), gfx.width / 2, y + 5, { key: style.accent, shadow: style.shadow, align: "center", alpha: a });
      gfx.text(name, gfx.width / 2, y + 18, { key: style.text, shadow: style.shadow, align: "center", alpha: a });
    }
  }

  /** What a selected machine uses and makes, how full it is and what it is doing; a workbench can be set here. */
  private drawMachinePanel(gfx: Frame["gfx"], style: ReturnType<typeof eraStyle>, index: number, py: number, panelH: number): void {
    const w = this.world;
    const cat = w.cat;
    const m = w.machines[index]!;
    const kind = cat.machines[m.kind]!;
    const text = { key: style.text, shadow: style.shadow };
    framePanel(gfx, style, -1, py, gfx.width + 2, panelH + 1);
    gfx.text(tr(kind.name), 6, py + 4, text);
    let x = 5;
    const iy = py + 14;
    m.inputs.forEach((item, i) => {
      gfx.sprite(itemSprite(cat, item), x, iy);
      const n = `${m.buffer[i]}/${m.counts[i]! * m.runs}`;
      gfx.text(n, x + 16, iy + 8, { ...text, key: style.accent, font: SMALL });
      x += 18 + gfx.measureText(n, SMALL);
    });
    if (m.inputs.length > 0) {
      gfx.text("=", x + 2, iy + 4, text);
      x += 10;
    }
    if (m.output >= 0) {
      gfx.sprite(itemSprite(cat, m.output), x, iy);
      x += 19;
    }
    const status = machineStatus(w, index);
    const label =
      status === "unset" ? t("Not set") : status === "waiting" ? t("Needs inputs") : status === "working" ? t("Working") : t("No room");
    gfx.text(label, x, iy + 4, { ...text, key: status === "working" ? style.text : style.accent });
    if (kind.workbench) this.button(gfx, t("Set"), gfx.width - 6, py + 7, style, () => this.picker.show(index));
  }

  /** A machine being placed: footprint tiles lit green where it fits, red where not, and the machine over them. */
  private drawGhost(p: WorldPainter, kind: number, at: PointerAt): void {
    const w = this.world;
    const k = w.cat.machines[kind]!;
    const o = this.placeAt(kind, at);
    const ok = canBuild(w, kind, o) && w.currencies[k.era]! >= machinePrice(w, kind);
    for (let dy = 0; dy < k.size; dy++) {
      for (let dx = 0; dx < k.size; dx++) {
        const free = w.free(o.x + dx, o.y + dy);
        p.rect((o.x + dx) * TILE, (o.y + dy) * TILE, TILE, TILE, ok ? "G" : free ? "z" : "r", 0.4);
      }
    }
    const own = machineSprite(w.cat, kind);
    if (own) p.sprite(own, o.x * TILE, o.y * TILE - 3, "normal", 0.85, 1);
  }

  /** A button right-aligned at `right`. */
  private button(gfx: Frame["gfx"], label: string, right: number, y: number, style: ReturnType<typeof eraStyle>, run: () => void): void {
    const bw = gfx.measureText(label) + 14;
    const x = right - bw;
    buttonPanel(gfx, style, x, y, bw, 16);
    gfx.text(label, x + Math.floor(bw / 2), y + 5, { key: style.text, shadow: style.shadow, align: "center" });
    this.buttons.push({ x, y, w: bw, h: 16, run });
  }
}
