// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The game: the map with its items and spawners, and the bars around it.
// One finger taps spawners, drags items to merge or move them, drags
// spawners to move them and drags the ground to pan; two fingers zoom.
// The view button in the bottom left switches between pan mode (arrows:
// dragging the ground moves the map) and locked mode (padlock: one finger
// never moves the map, so presses can't slip into panning). Two fingers
// and the mouse wheel zoom (and pan) in both modes.
// A lifted item floats above the finger and lands where it is drawn; while
// it is held, a faint grid shows the tiles and the tile it would land on
// lights up, brighter when the drop would merge.
// Dragging anything (an item, spawner, machine or container) onto the sell
// spot, which stands in for the hammer button while something is lifted,
// sells it. A structure the player locked in place (with the padlock in its
// panel's picture) can't be lifted: dragging it pans the map instead.
// A drag that starts on an empty tile just beside an item or structure
// lifts that instead of panning, so a finger that lands a little off its
// target still gets it; a tap there stays a tap on the empty tile. Tapping an item selects it (to sell it); tapping wild land next to yours
// offers it for sale. Around the land lies the wild (ground.ts), with
// animals roaming it (ambient.ts). The simulation runs in fixed ticks while the game is
// open; the scene only turns input into rule calls and draws the world.
// Each action is also reported to the play stats (core/stats.ts) with how
// long the finger was down and how far the drag went.

import { ARROW, BOOK, BROOM, HAMMER, LOCK_OPEN, LOCK_SHUT, MENU, PADLOCK, PAN, UP, coinIcon } from "../art/icons.ts";
import { containerSprite, itemFoot, itemSprite, machineSprite, platformSprite, spawnerSprite } from "../art/index.ts";
import type { StatInput } from "../core/stats.ts";
import { audio } from "../engine/audio.ts";
import { Camera } from "../engine/camera.ts";
import { ChunkLayer, scaleFor } from "../engine/chunks.ts";
import type { Fit } from "../engine/display.ts";
import { REGULAR, SMALL } from "../engine/font.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import type { Frame, Scene } from "../engine/scene.ts";
import { mark, measure } from "../engine/debug.ts";
import { viewLockSetting } from "../engine/setting.ts";
import { WorldPainter } from "../engine/world.ts";
import { TICKS_PER_SECOND, type ItemCost } from "../game/catalog.ts";
import {
  build,
  buildContainer,
  buyHint,
  buyPlot,
  canBuyPlot,
  containerPrice,
  drag,
  containerItems,
  dropKind,
  freeSpot,
  knownPartners,
  edgeTiles,
  footprint,
  machineItems,
  missingItem,
  plotItems,
  upgradeItems,
  machinePrice,
  machineStatus,
  plotPrice,
  research,
  researchable,
  salePrice,
  refund,
  sell,
  sellAt,
  sellAllLike,
  looseCount,
  declutter,
  declutterPlan,
  DECLUTTER_MAX,
  sellContainer,
  setBench,
  setLocked,
  quietTicks,
  skip,
  step,
  tap,
  upgradeContainer,
  upgradePrice,
  type At,
  type GameEvent,
} from "../game/rules.ts";
import { MAP, PLOT, perkBonus, type Container, type Machine, type Spawner, type World } from "../game/world.ts";
import { CHUNK, MAX_CHUNK_SCALE, SHADOW, TILE, Terrain, paintGroundChunk } from "./ground.ts";
import { Ambient } from "./ambient.ts";
import { BIRD, BUTTERFLY, RABBIT_HOP, RABBIT_SIT } from "../art/nature.ts";
import { Journal } from "../menu/journal.ts";
import { Menu, type MenuActions, type Resource } from "../menu/menu.ts";
import { BenchPicker } from "./bench.ts";
import { EraChange } from "./era.ts";
import { BuildDrawer, costItems, type BuildEntry } from "./build.ts";
import { Effects } from "./fx.ts";
import { eraTheme } from "./music.ts";
import { buttonPanel, eraStyle, framePanel, type EraStyle } from "./style.ts";
import { BUTTON_H, Stack, gauge, barPixels, clip, fitSprite, iconButton, itemCost, itemCostWidth, labelButton, meter, nextBarStep, price, slot, wrap, type Hit } from "./widgets.ts";

/** Seconds a sold item's currency icon takes to reach the counter. */
const COIN_TIME = 0.45;
/** Seconds a finger rests on a spawner before it opens the spawner's panel instead of tapping it. */
const LONG_PRESS = 0.4;
/** Device pixels a press may move and still count as a tap. */
const TAP_SLOP = 12;
/** Device pixels a drag may start beside an item or structure and still lift it (about a fingertip's miss). */
const GRAB_SLOP = 28;
/** The most world pixels a drag may start beside its target, so the middle of an empty tile always pans. */
const GRAB_MAX = 4;
/** World pixels the centre of a lifted item floats above the finger. */
const LIFT = 10;
/** Size of a lifted item. */
const HELD_SCALE = 1.15;

/**
 * How far up to draw an item scaled by `scale` so it grows about the middle
 * of its tile, where its art stands, not about its bottom edge.
 */
function midPivot(scale: number): number {
  return (TILE / 2) * (1 - scale);
}
/** Seconds the drag grid takes to fade in or out. */
const GRID_FADE = 0.15;
const TICK = 1 / TICKS_PER_SECOND;
/** Most ticks one frame steps through one by one when catching up; the rest wait for the next frame. */
const CATCH_UP = 200;

/** What the game asks of its host: the menu's actions, and where to report play stats. */
export type GameActions = Omit<MenuActions, "click"> & { record?(input: StatInput): void };

/** `since` is the clock time the finger went down. */
type Hold =
  | { kind: "item"; from: At; start: PointerAt; at: PointerAt; moved: boolean; since: number }
  /** `long`: a long press opened the structure's panel, so letting go doesn't tap it. */
  | { kind: "structure"; from: At; start: PointerAt; at: PointerAt; moved: boolean; since: number; long?: boolean }
  /** `near`: an item or structure just beside the press, which a drag lifts instead of panning. */
  | { kind: "pan"; start: PointerAt; at: PointerAt; moved: boolean; since: number; near?: At }
  /** A press in the build drawer: a drag scrolls it, a tap presses a button there. */
  | { kind: "build"; start: PointerAt; at: PointerAt; moved: boolean; since: number };

/**
 * A selection is a thing, not a tile: a structure (wherever it is moved),
 * or an item on a tile for as long as that item lies there.
 */
type Selection = { readonly kind: "item"; at: At; readonly item: number } | { readonly kind: "structure"; readonly thing: Spawner | Machine | Container };

/** Height of the top bar, in logical pixels. */
const TOP = 20;
/** Height of the info panel for a selection. */
const PANEL_H = 48;
/** Width of the info panel on a wide screen, where it is a column down the left edge. */
const COLUMN_W = 100;
/** Room kept between the column and a selection the camera slides out from under it, in logical pixels. */
const NUDGE_MARGIN = 6;
/** Side of the round buttons in the bottom corners: the hammer that opens the build drawer, and the view lock. */
const FAB = 24;

/** Width of the bar under a machine of `size` tiles on the map, in world pixels. */
function machineBar(size: number): number {
  return size * TILE - 4;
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
  /** What the player selected: a structure itself, or the item on a tile; see `selected`. */
  private sel: Selection | null = null;
  private plot: { px: number; py: number } | null = null;
  private buttons: Hit[] = [];
  private toast: { text: string; time: number } | null = null;
  private readonly fx = new Effects();
  /** Currency icons flying from a sale to the counter, in logical pixels, each in the currency (era index) it brings. */
  private coins: { x: number; y: number; t: number; era: number }[] = [];
  /** Seconds the currency counter stays highlighted after a gain. */
  private counterFlash = 0;
  private sinceSave = 0;
  private lastScale = 1;
  /** Drag grid opacity, 0 to 1. */
  private gridFade = 0;
  /** Where a lifted thing is dropped to sell it, in logical pixels; null while nothing is lifted. */
  private sellSpot: { x: number; y: number; w: number; h: number } | null = null;
  /** Where the info panel is on screen while it shows (logical pixels): presses there stay off the map. */
  private panelBox: { x: number; y: number; w: number; h: number } | null = null;
  /** The screen, as last entered or resized. */
  private fit: Fit | null = null;
  /** While a drop is applied: world pixels of the top-left of the item where the player let go of it. */
  private released: { x: number; y: number } | undefined;
  /** How far the camera still slides to bring a selection out from under the column, in device pixels; and the selection it was worked out for. */
  private nudge = 0;
  private nudgedFor: At | null = null;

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
  private readonly drawer = new BuildDrawer();
  /** A new era opening, while its animation runs. */
  private eraChange: EraChange | null = null;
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
    const money = (amounts: readonly number[], all: boolean): Resource[] =>
      this.world.cat.eras
        .map((e, i) => ({ coin: coinIcon(e.id), name: tr(e.currency), amount: amounts[i]!, reached: i <= this.world.era }))
        .filter((r) => r.reached && (all || r.amount > 0))
        .map(({ coin, name, amount }) => ({ coin, name, amount }));
    this.menu = new Menu({ ...actions, click: () => audio.play("button") }, () => money(this.world.currencies, true), {
      max: DECLUTTER_MAX,
      preview: (level, keep) => {
        const p = declutterPlan(this.world, level, keep);
        return { count: p.tiles.length, kept: p.kept, money: money(p.money, false) };
      },
      run: (level, keep) => this.apply(declutter(this.world, level, keep)),
    });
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

  /**
   * The tile of what is selected: the item's tile, or the structure's
   * top-left; null when nothing is, or what was selected has gone (sold,
   * merged, taken by a machine), which also ends the selection.
   */
  private get selected(): At | null {
    const s = this.sel;
    if (!s) return null;
    const w = this.world;
    if (s.kind === "item" ? w.itemAt(s.at.x, s.at.y) === s.item : w.structureAt(s.thing.x, s.thing.y) === s.thing) {
      return s.kind === "item" ? s.at : { x: s.thing.x, y: s.thing.y };
    }
    this.sel = null;
    return null;
  }

  /** Selects what is on a tile (nothing for an empty one), or clears the selection with null. */
  private set selected(at: At | null) {
    const w = this.world;
    const thing = at ? w.structureAt(at.x, at.y) : null;
    const item = at ? w.itemAt(at.x, at.y) : -1;
    this.sel = thing ? { kind: "structure", thing } : item >= 0 ? { kind: "item", at: at!, item } : null;
  }

  /** Whether what is on a tile is the selection (any tile of a selected machine). */
  private isSelected(at: At): boolean {
    const s = this.sel;
    if (!s || !this.selected) return false;
    return s.kind === "item" ? this.same(s.at, at) : this.world.structureAt(at.x, at.y) === s.thing;
  }

  enter(fit: Fit): void {
    this.fit = fit;
    audio.setTheme(eraTheme(this.world.cat.eras[this.world.era]!.id));
    this.cam.setView(fit.deviceW, fit.deviceH);
    // Fit the start area with a margin.
    this.cam.zoom = Math.min(fit.deviceW, fit.deviceH) / (9.5 * TILE);
  }

  resize(fit: Fit): void {
    this.fit = fit;
    this.cam.setView(fit.deviceW, fit.deviceH);
  }

  update(dt: number): void {
    this.acc += dt;
    const sim = mark();
    const ticked = this.simulate();
    if (ticked) measure("sim", sim);
    if (ticked) {
      this.sinceSave += dt;
      if (this.sinceSave > 2) {
        this.sinceSave = 0;
        this.changed();
      }
    }
    if (this.eraChange) this.updateEraChange(dt);
    this.checkLongPress();
    this.updateNudge(dt);
    if (this.toast && (this.toast.time -= dt) <= 0) this.toast = null;
    this.fx.update(dt);
    this.journal.update(dt);
    this.picker.update(dt);
    this.drawer.update(dt);
    this.menu.update(dt);
    const animals = mark();
    this.ambient.view = this.cam.visible();
    this.ambient.update(this.clock());
    measure("animals", animals);
    for (const c of this.coins) c.t += dt;
    // The counter lights up only for coins of the currency it shows.
    const shown = this.shownEra();
    if (this.coins.some((c) => c.t >= COIN_TIME && c.era === shown)) this.counterFlash = 0.35;
    this.coins = this.coins.filter((c) => c.t < COIN_TIME);
    this.counterFlash = Math.max(0, this.counterFlash - dt);
    const fade = dt / GRID_FADE;
    this.gridFade = this.lifted() ? Math.min(1, this.gridFade + fade) : Math.max(0, this.gridFade - fade);
  }

  /** The time the loop slept still has to be simulated: the world keeps going while the game is open. */
  resumed(seconds: number): void {
    this.acc += seconds;
  }

  /**
   * Runs the ticks that are due. Ticks that only count (see quietTicks)
   * are jumped over at once, the rest stepped one by one, at most
   * CATCH_UP per frame. True if any tick ran.
   */
  private simulate(): boolean {
    const w = this.world;
    let due = 0;
    while (this.acc >= TICK) {
      this.acc -= TICK;
      due++;
    }
    if (due === 0) return false;
    let steps = 0;
    while (due > 0 && steps < CATCH_UP) {
      if (due > 1) {
        const quiet = Math.min(quietTicks(w) - 1, due);
        if (quiet > 0) {
          skip(w, quiet);
          due -= quiet;
          continue;
        }
      }
      for (const e of step(w)) this.apply(e);
      due--;
      steps++;
    }
    this.acc += due * TICK;
    return true;
  }

  animating(): boolean {
    // Still catching up after a sleep.
    if (this.acc >= TICK) return true;
    // A list gliding after a flick, or a menu or the drawer coming in or going out.
    if (this.journal.busy || this.picker.busy || this.drawer.busy || this.menu.reveal.busy) return true;
    if (this.menu.open || this.journal.open || this.picker.open) return false;
    const chunked = scaleFor(this.cam.zoom) <= MAX_CHUNK_SCALE;
    if (this.ambient.busy(this.clock()) || this.eraChange) return true;
    // Machines and spawners don't keep the loop awake: wakeIn() wakes it when they next change something.
    return !!this.hold || this.nudge !== 0 || this.gridFade > 0 || !!this.toast || this.fx.busy || this.coins.length > 0 || this.counterFlash > 0 || (chunked && this.ground.busy());
  }

  /** Ends every menu's coming in or going out at once (for tests and screenshots, which draw without time passing). */
  settle(): void {
    this.menu.reveal.settle(this.menu.open);
    this.journal.reveal.settle(this.journal.open);
    this.picker.reveal.settle(this.picker.open);
    this.drawer.reveal.settle(this.drawer.open);
  }

  /** A finger resting on a structure (spawner, container or machine) long enough selects it, showing its panel. */
  private checkLongPress(): void {
    const h = this.hold;
    if (!h || h.kind !== "structure" || h.moved || h.long || this.clock() - h.since < LONG_PRESS) return;
    const w = this.world;
    const { x, y } = h.from;
    if (w.spawnerAt(x, y) < 0 && w.containerAt(x, y) < 0 && w.machineAt(x, y) < 0) return;
    h.long = true;
    this.drawer.open = false;
    this.plot = null;
    this.selected = h.from;
    audio.play("button");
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
    const sim = Math.max(0, this.simWake() * TICK - this.acc);
    if (this.menu.open || this.journal.open || this.picker.open) return sim;
    return Math.min(sim, this.ambient.nextIn(this.clock()));
  }

  /**
   * Ticks until the world changes (see quietTicks) or a running machine's
   * bar on the map grows by a pixel. The selected machine's panel shows a
   * finer bar, so while it runs that is every tick.
   */
  private simWake(): number {
    const w = this.world;
    let next = quietTicks(w);
    const selected = this.selected ? w.machineAt(this.selected.x, this.selected.y) : -1;
    for (let i = 0; i < w.machines.length && next > 1; i++) {
      const m = w.machines[i]!;
      const kind = w.cat.machines[m.kind]!;
      const ticks = w.workTicks[m.kind]!;
      if (kind.store > 0 || m.output < 0 || m.progress < 0 || m.progress >= ticks) continue;
      next = Math.min(next, i === selected ? 1 : nextBarStep(m.progress, ticks, machineBar(kind.size)) - m.progress);
    }
    return next;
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
    // A finger on the screen takes the camera over from a slide in progress.
    this.nudge = 0;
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
    const pb = this.panelBox;
    if (pb && p.x >= pb.x && p.x < pb.x + pb.w && p.y >= pb.y && p.y < pb.y + pb.h) return true;
    if (this.drawer.contains(p)) {
      // A press that stops a glide only stops it, like a drag.
      const stopped = this.drawer.scroller.grab(p.y);
      this.hold = { kind: "build", start: p, at: p, moved: stopped, since: this.clock() };
      return true;
    }
    const at = this.tileAt(p);
    const w = this.world;
    this.ambient.touch(this.clock());
    this.ambient.startle(this.cam.toWorldX(p.dx), this.cam.toWorldY(p.dy), this.clock());
    const since = this.clock();
    if (w.itemAt(at.x, at.y) >= 0) this.hold = { kind: "item", from: at, start: p, at: p, moved: false, since };
    else if (w.cell(at.x, at.y) < 0) this.hold = { kind: "structure", from: at, start: p, at: p, moved: false, since };
    else this.hold = { kind: "pan", start: p, at: p, moved: false, since, near: this.nearTarget(p) ?? undefined };
    return true;
  }

  /**
   * The item or structure on a tile next to the press, if the press is
   * within reach of that tile's edge: the nearest one, or null.
   */
  private nearTarget(p: PointerAt): At | null {
    const w = this.world;
    const wx = this.cam.toWorldX(p.dx);
    const wy = this.cam.toWorldY(p.dy);
    const reach = Math.min(GRAB_SLOP / this.cam.zoom, GRAB_MAX);
    const at = this.tileAt(p);
    let best: At | null = null;
    let bestD = reach;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const x = at.x + dx;
        const y = at.y + dy;
        if ((dx === 0 && dy === 0) || w.cell(x, y) === 0) continue;
        // Distance from the press to the tile's square.
        const ox = Math.max(x * TILE - wx, 0, wx - (x + 1) * TILE);
        const oy = Math.max(y * TILE - wy, 0, wy - (y + 1) * TILE);
        const d = Math.hypot(ox, oy);
        if (d <= bestD) {
          bestD = d;
          best = { x, y };
        }
      }
    }
    return best;
  }

  pointerMove(p: PointerAt): void {
    if (this.journal.open) return this.journal.pointerMove(p);
    if (this.picker.open) return this.picker.pointerMove(p);
    let h = this.hold;
    if (!h) return;
    if (h.kind === "build") {
      if (!h.moved && Math.hypot(p.dx - h.start.dx, p.dy - h.start.dy) > TAP_SLOP) h.moved = true;
      if (h.moved) this.drawer.scroller.drag(p.y);
      h.at = p;
      return;
    }
    if (!h.moved && Math.hypot(p.dx - h.start.dx, p.dy - h.start.dy) > TAP_SLOP) {
      h.moved = true;
      // A drag from just beside an item or structure lifts it.
      if (h.kind === "pan" && h.near) {
        // Looked at again: it may have changed since the press (merged by a machine, say).
        const from = h.near;
        const cell = this.world.cell(from.x, from.y);
        const rest = { from, start: h.start, at: h.at, moved: true, since: h.since };
        if (cell > 0) h = this.hold = { kind: "item", ...rest };
        else if (cell < 0) h = this.hold = { kind: "structure", ...rest };
      }
      // A structure locked in place stays put: the drag pans the map, as on the ground.
      if (h.kind === "structure" && this.world.lockedAt(h.from.x, h.from.y)) h = this.hold = { kind: "pan", start: h.start, at: h.at, moved: true, since: h.since };
      else if (h.kind !== "pan") audio.play("pick");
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
      this.drawer.scroller.release();
      // Pressed on letting go, so a scroll that starts on a button doesn't press it.
      if (!h.moved) this.drawer.press(p);
      return;
    }
    const held = Math.round((this.clock() - h.since) * 1000);
    if (!h.moved) {
      // A tap.
      const at = this.tileAt(p);
      if (h.kind === "structure") {
        this.drawer.open = false;
        // A long press already opened the structure's panel.
        if (h.long) return;
        // A container: take one out, and show it.
        if (w.containerAt(h.from.x, h.from.y) >= 0) {
          this.plot = null;
          this.selected = h.from;
          return this.apply(tap(w, h.from), held);
        }
        if (w.machineAt(h.from.x, h.from.y) < 0) return this.apply(tap(w, h.from), held);
        // A machine: show what it does.
        this.plot = null;
        this.selected = this.isSelected(h.from) ? null : h.from;
        audio.play("button");
        return;
      }
      this.drawer.open = false;
      const offered = this.plot;
      this.plot = null;
      if (h.kind === "item") {
        this.selected = this.isSelected(at) ? null : at;
        return;
      }
      this.selected = null;
      const px = Math.floor(at.x / PLOT);
      const py = Math.floor(at.y / PLOT);
      // Tapping the land on offer again closes the offer, like tapping a selected item.
      const again = !!offered && offered.px === px && offered.py === py;
      if (!again && !w.owned(at.x, at.y) && canBuyPlot(w, px, py)) this.plot = { px, py };
      return;
    }
    if (h.kind === "pan") return;
    if (this.overSell(p)) {
      const e = sellAt(w, h.from);
      if (e.kind !== "none") return this.apply(e, held);
      audio.play("error");
      return this.say(t("Start spawners can't be sold"));
    }
    // Where the lifted item was let go, so what it goes into takes it from there.
    this.released = this.heldCorner(p);
    this.apply(drag(w, h.from, this.dropAt(p)), held);
    this.released = undefined;
  }

  /** World pixels of the top-left of a tile-sized item whose middle is where a lifted item is drawn at pointer `p`. */
  private heldCorner(p: PointerAt): { x: number; y: number } {
    const c = this.heldCentre(p);
    return { x: c.x - TILE / 2, y: c.y - TILE / 2 };
  }

  /** The middle of a machine's footprint, in (fractional) tiles. */
  private machineMiddle(index: number): At {
    const m = this.world.machines[index]!;
    const half = (this.world.cat.machines[m.kind]!.size - 1) / 2;
    return { x: m.x + half, y: m.y + half };
  }

  pointerCancel(): void {
    this.hold = null;
    this.drawer.scroller.cancel();
    this.journal.pointerCancel();
    this.picker.pointerCancel();
  }

  /**
   * A back press (on Android also the edge swipe) shuts what is open, topmost
   * first: menu page, journal, picker, build drawer, then a selection or land
   * on offer. With nothing open it says that one more back leaves the game.
   */
  back(): boolean {
    this.hold = null;
    if (this.menu.back()) {
      // The menu shut or went up a page.
    } else if (this.journal.open) {
      this.journal.open = false;
      this.journal.pointerCancel();
    } else if (this.picker.open) this.picker.close();
    else if (this.drawer.open) this.drawer.open = false;
    else if (this.selected || this.plot) {
      this.selected = null;
      this.plot = null;
    } else {
      this.say(t("Back again to leave"));
      return false;
    }
    audio.play("button");
    return true;
  }

  private entrySize(e: BuildEntry): number {
    return e.type === "machine" ? this.world.cat.machines[e.kind]!.size : 1;
  }

  /**
   * Buys a structure from the build drawer: it goes on the free land
   * nearest the middle of the screen, the drawer shuts and the new
   * structure is selected, so the player can drag it where they want it.
   */
  private buy(entry: BuildEntry): void {
    const w = this.world;
    const machine = entry.type === "machine";
    const era = machine ? w.cat.machines[entry.kind]!.era : w.cat.containers[entry.kind]!.era;
    const cost = machine ? machinePrice(w, entry.kind) : containerPrice(w, entry.kind);
    const items = machine ? machineItems(w, entry.kind) : containerItems(w, entry.kind);
    if (w.currencies[era]! < cost || missingItem(w, items)) {
      audio.play("error");
      return this.cantPay(era, items);
    }
    const spot = freeSpot(w, this.entrySize(entry), { x: this.cam.x / TILE, y: this.cam.y / TILE });
    if (!spot) {
      audio.play("error");
      return this.say(machine ? t("No free land of its size") : t("No free tile left"));
    }
    this.drawer.open = false;
    this.apply(machine ? build(w, entry.kind, spot) : buildContainer(w, entry.kind, spot));
  }

  /** Says why a purchase failed: an item missing, else not enough of the era's currency. */
  private cantPay(era: number, items: readonly ItemCost[]): void {
    const w = this.world;
    const miss = missingItem(w, items);
    if (miss) {
      const name = tr(w.cat.name[miss.item]!);
      this.say(t("Needs {item}", { item: miss.count > 1 ? `${miss.count}x ${name}` : name }));
    } else this.say(t("Not enough {currency}", { currency: tr(w.cat.eras[era]!.currency) }));
  }

  pinch(cx: number, cy: number, ratio: number, panX: number, panY: number): void {
    this.ambient.touch(this.clock());
    if (!this.menu.open && !this.journal.open && !this.picker.open) this.cam.pinch(cx, cy, ratio, panX, panY);
  }

  wheel(cx: number, cy: number, steps: number): void {
    this.ambient.touch(this.clock());
    const s = this.lastScale;
    if (this.picker.open) this.picker.wheel(steps);
    else if (this.journal.open) this.journal.wheel(steps);
    else if (this.drawer.contains({ x: cx / s, y: cy / s, dx: cx, dy: cy })) this.drawer.scroller.wheel(steps);
    else if (!this.menu.open) this.cam.wheel(cx, cy, steps);
  }

  /** Whether a lifted thing at pointer `p` is over the sell spot: the finger or the lifted thing itself. */
  private overSell(p: PointerAt): boolean {
    const s = this.sellSpot;
    if (!s) return false;
    const c = this.heldCentre(p);
    const scale = this.lastScale;
    const inside = (x: number, y: number) => x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h;
    return inside(p.x, p.y) || inside(this.cam.toScreenX(c.x) / scale, this.cam.toScreenY(c.y) / scale);
  }

  /**
   * On a wide screen the info panel is a column down the left edge. When a
   * new selection would sit under it, the camera slides right just far
   * enough to show it, unless the player has locked the view.
   */
  private updateNudge(dt: number): void {
    const sel = this.selected;
    const f = this.fit;
    if (!sel || !f || f.width <= f.height || viewLockSetting.get()) {
      this.nudge = 0;
      this.nudgedFor = sel;
      return;
    }
    if (!this.same(this.nudgedFor, sel)) {
      this.nudgedFor = sel;
      const w = this.world;
      const m = w.machineAt(sel.x, sel.y);
      const left = m >= 0 ? w.machines[m]!.x : sel.x;
      const want = (COLUMN_W + NUDGE_MARGIN) * f.scale;
      this.nudge = Math.max(0, want - this.cam.toScreenX(left * TILE));
    }
    if (this.nudge === 0) return;
    // Eases out: quick at first, settling onto the spot.
    let step = this.nudge * (1 - Math.exp(-dt * 14));
    if (this.nudge - step < 0.5) step = this.nudge;
    this.cam.pan(step, 0);
    this.nudge -= step;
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
      const c = w.containerAt(at.x, at.y);
      const key = s >= 0 ? cat.spawners[w.spawners[s]!.kind]!.key : m >= 0 ? cat.machines[w.machines[m]!.kind]!.key : c >= 0 ? cat.containers[w.containers[c]!.kind]!.key : "";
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
      case "dismantled":
        return this.record({ kind: "sell", item: e.key, level: -1, ...base });
      case "cleared":
        // One action: named by its item when all were alike, else as a declutter.
        return this.record({ kind: "sell", ...(e.items.every((id) => id === e.items[0]) ? item(e.items[0]!) : { item: "declutter", level: -1 }), ...base });
      case "plot":
        return this.record({ kind: "plot", item: `${e.px},${e.py}`, level: -1, ...base });
      case "fed":
        return this.record({ kind: "feed", ...item(e.item), ...base });
      case "built":
        return this.record({ kind: "build", item: cat.machines[w.machines[e.machine]!.kind]!.key, level: -1, ...base });
      case "hint":
        return this.record({ kind: "hint", item: e.recipe, level: -1, ...base });
      case "researched":
        return this.record({ kind: "research", ...item(e.item), ...base });
      case "stored":
        return this.record({ kind: "store", ...item(e.item), ...base });
      case "taken":
        return this.record({ kind: "take", ...item(e.item), ...base });
      case "placed":
        return this.record({ kind: "build", item: cat.containers[w.containers[e.container]!.kind]!.key, level: -1, ...base });
      case "upgraded":
        return this.record({ kind: "upgrade", item: cat.containers[w.containers[e.container]!.kind]!.key, level: w.containers[e.container]!.level, ...base });
      case "pulled":
      case "made":
        return; // the machine's doing, not the player's
      case "locked":
        return; // changes nothing in play
    }
  }

  private apply(e: GameEvent, hold = 0): void {
    this.note(e, hold);
    if ("found" in e && e.found) this.journal.unseen = true;
    switch (e.kind) {
      case "none":
        return;
      case "locked":
        this.say(e.locked ? t("Locked in place") : t("Unlocked"));
        break;
      case "merge":
      case "spawner-made":
        this.fx.pop(e.to, e.kind === "merge" ? 0.18 : 0.3);
        this.fx.sparkle(e.to, e.kind === "merge" ? "AB*6" : "AB*6zO", e.kind === "merge" ? 8 : 16);
        if (e.kind === "merge") {
          // Higher levels ring higher, up the pentatonic.
          audio.play("merge", [0, 2, 4, 7, 9, 12, 14][this.world.cat.level[e.item]! - 1] ?? 0);
          if (e.newEra) this.eraChange = new EraChange(this.world.era - 1, this.world.era, e.to, e.spawners);
        } else audio.play("spawner");
        break;
      case "move":
      case "swap":
        audio.play(e.kind === "move" ? "drop" : "swap");
        if (e.kind === "swap") {
          this.fx.slide(this.world.itemAt(e.from.x, e.from.y), e.to, e.from);
        } else this.fx.pop(e.to, 0.12);
        this.followItem(e.from, e.to, e.kind === "swap");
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
      case "researched":
        audio.play("buy");
        this.fx.pop(e.at, 0.3);
        this.fx.sparkle(e.at, "AB*6zO", 16);
        this.say(t("{perk}: +{p} %", { perk: tr(this.world.cat.chains[e.chain]!.perk!.text), p: Math.round(perkBonus(this.world.cat.chains[e.chain]!.perk!.step, e.count) * 1000) / 10 }));
        break;
      case "sold": {
        audio.play("sell");
        const money = this.world.cat.eras.map(() => 0);
        money[this.world.cat.era[e.item]!] = e.amount;
        this.payout(money, [{ x: e.at.x * TILE + 8, y: e.at.y * TILE + 8 }], Math.min(e.count, 6));
        break;
      }
      case "cleared": {
        audio.play("sell");
        // Coins stream to the counter from a handful of the cleared tiles.
        this.payout(
          e.money,
          e.tiles.map((at) => ({ x: at.x * TILE + 8, y: at.y * TILE + 8 })),
          Math.min(e.tiles.length, 6),
        );
        this.say(e.tiles.length === 1 ? t("Sold 1 item") : t("Sold {n} items", { n: e.tiles.length }));
        break;
      }
      case "dismantled": {
        audio.play("sell");
        for (const to of e.items) this.fx.pop(to, 0.18);
        this.payout(e.money, [{ x: (e.at.x + e.size / 2) * TILE, y: (e.at.y + e.size / 2) * TILE }], 4);
        break;
      }
      case "stored":
        audio.play("drop");
        this.fx.feed(e.item, e.from, e.to, this.released);
        this.fx.pop(e.to, 0.12);
        break;
      case "taken":
        audio.play("spawn");
        this.fx.tapSpawner(e.from);
        this.fx.fly(e.item, e.from, e.to);
        break;
      case "placed":
        audio.play("buy");
        this.fx.pop(e.at, 0.3);
        this.selected = e.at;
        break;
      case "upgraded": {
        audio.play("buy");
        const c = this.world.containers[e.container]!;
        this.fx.pop({ x: c.x, y: c.y }, 0.3);
        this.fx.sparkle({ x: c.x, y: c.y }, "AB*6", 10);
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
        this.fx.feed(e.item, e.from, this.machineMiddle(e.machine), this.released);
        this.fx.pop(e.to, 0.12);
        break;
      case "pulled": {
        // Quiet, like "made". From a spawner it squashes as if tapped.
        if (this.world.spawnerAt(e.from.x, e.from.y) >= 0) this.fx.tapSpawner(e.from);
        if (e.machine < 0) {
          if (!this.same(e.from, e.to)) this.fx.fly(e.item, e.from, e.to); // else thrown away
          break;
        }
        this.fx.feed(e.item, e.from, this.machineMiddle(e.machine));
        break;
      }
      case "made": {
        // Quiet: many machines would drown out the player's own merges.
        if (e.into >= 0) this.fx.feed(e.item, e.from, this.machineMiddle(e.into));
        else if (e.container >= 0) this.fx.feed(e.item, e.from, e.to);
        else this.fx.fly(e.item, e.from, e.to);
        break;
      }
      case "built":
        audio.play("buy");
        this.fx.pop(e.at, 0.3);
        this.selected = e.at;
        break;
      case "bench": {
        const m = this.world.machines[e.machine]!;
        this.selected = { x: m.x, y: m.y };
        // What it held comes out onto the tiles beside it.
        e.items.forEach((item, i) => this.fx.fly(item, this.selected!, e.to[i]!));
        break;
      }
    }
    this.changed();
  }

  /**
   * Sends `n` coins streaming to the counter from the world points `spots`
   * (spread over them; from one spot, in a small cluster), shared among the
   * currencies paid (`money` per era index), each drawn as its own coin.
   * Nothing paid, no coins.
   */
  private payout(money: readonly number[], spots: readonly { x: number; y: number }[], n: number): void {
    const eras = money.flatMap((m, e) => (m > 0 ? [e] : []));
    if (eras.length === 0 || spots.length === 0) return;
    const scale = this.lastScale;
    const one = spots.length === 1;
    for (let i = 0; i < n; i++) {
      const p = spots[Math.floor((i * spots.length) / n)]!;
      const x = this.cam.toScreenX(p.x) / scale + (one ? (i % 3) * 3 - 3 : 0);
      const y = this.cam.toScreenY(p.y) / scale - (one ? i * 2 : 0);
      this.coins.push({ x, y, t: -i * 0.06, era: eras[i % eras.length]! });
    }
  }

  /** The era whose look and currency the bars show: during an era change, the old one until the flash. */
  private shownEra(): number {
    return this.eraChange ? this.eraChange.styleEra : this.world.era;
  }

  /** A selected item the player moved (or swapped) from `from` to `to` stays selected there; in a swap, so does one on `to`. */
  private followItem(from: At, to: At, swap: boolean): void {
    const s = this.sel;
    if (s?.kind !== "item") return;
    if (this.same(s.at, from)) s.at = to;
    else if (swap && this.same(s.at, to)) s.at = from;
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
    this.drawReaches(p, held);
    // The selected or lifted item lights up everything it is known to merge with.
    const partnerOf = lifted ?? this.selected;
    const own = partnerOf ? w.itemAt(partnerOf.x, partnerOf.y) : -1;
    if (own >= 0) this.drawPartners(p, partnerOf!, knownPartners(w, own), x0, y0, x1, y1);
    if (this.gridFade > 0) this.drawGrid(p, x0, y0, x1, y1);
    if (held && !this.overSell(held.at)) this.drawTarget(p, held.from, this.dropAt(held.at));
    if (this.eraChange) this.drawEraGlow(p, this.eraChange);

    // "under": rabbits and the marks beneath the items (plot, selection, grid, drop target).
    measure("under", since);
    since = mark();
    // Shadows first, so no shadow falls over a neighbour.
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = w.cell(x, y);
        if (c === 0 || isLifted(x, y) || this.fx.hides(x, y) || this.eraHides(x, y)) continue;
        // A machine casts its shadow from the bottom row of its footprint only.
        const m = w.machineAt(x, y);
        if (m >= 0 && y !== w.machines[m]!.y + w.cat.machines[w.machines[m]!.kind]!.size - 1) continue;
        p.shadow(SHADOW, x * TILE + 2, y * TILE + (c > 0 ? itemFoot(cat, c - 1) : TILE) - 4, 12, 5, 0.28);
      }
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = w.cell(x, y);
        if (c === 0 || isLifted(x, y) || this.fx.hides(x, y) || this.eraHides(x, y)) continue;
        const scale = this.fx.scaleAt(x, y);
        if (c > 0) p.sprite(itemSprite(cat, c - 1), x * TILE, y * TILE - midPivot(scale), "normal", 1, scale);
        else if (w.spawnerAt(x, y) >= 0) this.drawSpawner(p, w.spawnerAt(x, y), x, y, scale);
        else if (w.containerAt(x, y) >= 0) this.drawContainer(p, w.containerAt(x, y), x, y, scale);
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
      p.shadow(SHADOW, q.x + 2, q.y + itemFoot(cat, sl.item) - 4, 12, 5, 0.28);
      p.sprite(itemSprite(cat, sl.item), q.x, q.y);
    }
    for (const f of this.fx.flights) {
      const q = this.fx.flightPos(f);
      const k = Math.min(1, f.t / f.duration);
      if (!f.into) p.shadow(SHADOW, f.to.x * TILE + 2, f.to.y * TILE + itemFoot(cat, f.item) - 4, 12, 5, 0.28 * k);
      p.sprite(itemSprite(cat, f.item), q.x, q.y - midPivot(q.scale), "normal", 1, q.scale);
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

    // The held item follows the finger, lifted.
    if (held) {
      const centre = this.heldCentre(held.at);
      // A structure is held by the tile it was picked up at: draw its footprint from there, as it would land.
      const f = footprint(w, held.from);
      const size = f?.size ?? 1;
      const wx = centre.x - TILE / 2 + (f ? f.corner.x - held.from.x : 0) * TILE;
      // Sprites grow about their bottom centre; put the grown middle on the centre.
      const wy = centre.y + (TILE * HELD_SCALE) / 2 - TILE + (f ? f.corner.y - held.from.y : 0) * TILE;
      const c = w.cell(held.from.x, held.from.y);
      // An item's shadow falls under its drawn pixels, which stand in the middle of its cell.
      const foot = c > 0 ? TILE - (TILE - itemFoot(cat, c - 1)) * HELD_SCALE : TILE;
      for (let i = 0; i < size; i++) p.shadow(SHADOW, wx + i * TILE + 1, wy + (size - 1) * TILE + foot + 3, 14, 6, 0.22);
      if (c > 0) p.sprite(itemSprite(cat, c - 1), wx, wy, "normal", 1, HELD_SCALE);
      else if (w.spawnerAt(held.from.x, held.from.y) >= 0) this.drawSpawner(p, w.spawnerAt(held.from.x, held.from.y), wx / TILE, wy / TILE, 1.1);
      else if (w.machineAt(held.from.x, held.from.y) >= 0) this.drawMachine(p, w.machineAt(held.from.x, held.from.y), wx / TILE, wy / TILE, 1.1);
      else if (w.containerAt(held.from.x, held.from.y) >= 0) this.drawContainer(p, w.containerAt(held.from.x, held.from.y), wx / TILE, wy / TILE, 1.1);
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

  /**
   * Shows the tiles a structure works with (see edgeTiles), so the player
   * sees what "touching" means: around a structure being dragged (where it
   * would land, if it can), else around the selected one.
   */
  private drawReaches(p: WorldPainter, held: ReturnType<GameScene["lifted"]>): void {
    const w = this.world;
    const f = held ? footprint(w, held.from) : null;
    if (held && f) {
      // A structure being dragged: around where it would land, nothing while it can't.
      const to = this.dropAt(held.at);
      if (!this.overSell(held.at) && dropKind(w, held.from, to) === "move") {
        this.drawReach(p, { x: f.corner.x + to.x - held.from.x, y: f.corner.y + to.y - held.from.y }, f.size);
      }
      return;
    }
    const sel = this.selected ? footprint(w, this.selected) : null;
    if (sel) this.drawReach(p, sel.corner, sel.size);
  }

  /** A light tint over the tiles around a footprint, framed on every side that faces neither another of them nor the footprint. */
  private drawReach(p: WorldPainter, corner: At, size: number): void {
    const tiles = edgeTiles(corner, size);
    const ring = new Set(tiles.map((t) => t.y * MAP + t.x));
    const inside = (x: number, y: number) => x >= corner.x && x < corner.x + size && y >= corner.y && y < corner.y + size;
    const open = (x: number, y: number) => !ring.has(y * MAP + x) && !inside(x, y);
    const px = Math.max(1, Math.round(this.cam.zoom / 2));
    for (const t of tiles) {
      const tx = t.x * TILE;
      const ty = t.y * TILE;
      p.rect(tx, ty, TILE, TILE, "B", 0.12);
      if (open(t.x, t.y - 1)) p.line(tx, ty, TILE, 0, "B", 0.45, px);
      if (open(t.x, t.y + 1)) p.line(tx, ty + TILE, TILE, 0, "B", 0.45, px);
      if (open(t.x - 1, t.y)) p.line(tx, ty, 0, TILE, "B", 0.45, px);
      if (open(t.x + 1, t.y)) p.line(tx + TILE, ty, 0, TILE, "B", 0.45, px);
    }
  }

  /** Lights up the tile a lifted item would land on: gold for a merge, pale for a move or swap. */
  /** Marks the visible items in `partners` (see knownPartners), except the one at `from` itself. */
  private drawPartners(p: WorldPainter, from: At, partners: Uint8Array, x0: number, y0: number, x1: number, y1: number): void {
    const w = this.world;
    const px = Math.max(1, Math.round(this.cam.zoom / 2));
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const item = w.itemAt(x, y);
        if (item < 0 || partners[item] !== 1 || (x === from.x && y === from.y)) continue;
        const tx = x * TILE;
        const ty = y * TILE;
        p.rect(tx, ty, TILE, TILE, "z", 0.22);
        p.line(tx, ty, TILE, 0, "A", 0.55, px);
        p.line(tx, ty + TILE, TILE, 0, "A", 0.55, px);
        p.line(tx, ty, 0, TILE, "A", 0.55, px);
        p.line(tx + TILE, ty, 0, TILE, "A", 0.55, px);
      }
    }
  }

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
      if (kind.workbench && m.output >= 0) this.drawIcon(p, m.output, x + 4, y - 6, scale * 0.6);
    } else {
      p.rect(x + 1, y + 1, span - 2, span - 2, "0", 0.35);
      p.sprite(platformSprite(), x + (span - TILE) / 2, y + span - TILE, "normal", 1, scale * kind.size);
      if (m.output >= 0) this.drawIcon(p, m.output, x + (span - TILE) / 2, y + span - TILE - 4 * kind.size, scale * 0.7 * kind.size);
    }
    // An energy store's bar shows its energy; another machine's, the run in progress.
    // A run fills it in whole pixels, so it changes only a few times a run (see simWake).
    const bar = machineBar(kind.size);
    const filled = kind.store > 0 ? bar * Math.min(1, m.energy / kind.store) : m.progress < 0 ? 0 : barPixels(m.progress, w.workTicks[m.kind]!, bar);
    this.drawBar(p, x + 2, y + span - 1, bar, filled, gauge(filled / bar, kind.store > 0 ? "full" : "stuck"));
    if (m.locked) this.drawPadlock(p, tx, ty, kind.size);
  }

  /** A gauge under a structure on the map: `width` world pixels of dark track at (x, y), `filled` of them in `key`. */
  private drawBar(p: WorldPainter, x: number, y: number, width: number, filled: number, key: string): void {
    p.rect(x, y, width, 2, "0", 0.8);
    if (filled > 0) p.rect(x, y, filled, 2, key);
  }

  /** A structure locked in place: a small padlock in the bottom right of its footprint, just above its bar. */
  private drawPadlock(p: WorldPainter, tx: number, ty: number, size: number): void {
    const span = size * TILE;
    p.sprite(PADLOCK, tx * TILE + span - PADLOCK.width - 1, ty * TILE + span - PADLOCK.height - 2);
  }

  /**
   * A small item icon on a structure, standing on the bottom of its cell like
   * the art is drawn, so it rests on the structure where it was placed.
   */
  private drawIcon(p: WorldPainter, item: number, x: number, y: number, scale: number): void {
    const cat = this.world.cat;
    p.sprite(itemSprite(cat, item), x, y + (TILE - itemFoot(cat, item)) * scale, "normal", 1, scale);
  }

  /** A container: its sprite, what it holds on top, and how full it is. */
  private drawContainer(p: WorldPainter, index: number, tx: number, ty: number, scale: number): void {
    const w = this.world;
    const c = w.containers[index]!;
    const x = tx * TILE;
    const y = ty * TILE;
    p.sprite(containerSprite(w.cat, c.kind), x, y, "normal", 1, scale);
    // What it holds peeks out of its mouth.
    if (c.count > 0) this.drawIcon(p, c.item, x, y - 10, scale * 0.6);
    const fill = c.count / w.capacity(index);
    this.drawBar(p, x + 2, y + 15, 12, 12 * fill, gauge(fill, "stuck"));
    if (c.locked) this.drawPadlock(p, tx, ty, 1);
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
      this.drawIcon(p, kind.items[0]!, x, y - 4, scale * 0.8);
    }
    // Stock: a small bar under the spawner.
    const fill = Math.min(1, s.stock / w.maxStock[s.kind]!);
    this.drawBar(p, x + 2, y + 15, 12, 12 * fill, gauge(fill, "full"));
    if (s.locked) this.drawPadlock(p, tx, ty, 1);
  }

  private drawBars(gfx: Frame["gfx"], fit: Fit): void {
    const w = this.world;
    const cat = w.cat;
    // During an era change the bars keep the old look until the flash.
    const shownEra = this.shownEra();
    const era = cat.eras[shownEra]!;
    const style = eraStyle(era.id);
    gfx.begin(fit.scale, fit.width, fit.height);
    this.lastScale = fit.scale;
    this.buttons = [];
    const text = { key: style.text, shadow: style.shadow };
    const W = gfx.width;
    const H = gfx.height;
    const coin = coinIcon(era.id);

    // ---- Top bar: the currency on the left, the era in the middle, buttons on the right. ----
    framePanel(gfx, style, -1, -1, W + 2, TOP + 1);
    const amount = String(w.currencies[shownEra]);
    const chipW = coin.width + 8 + gfx.measureText(amount);
    slot(gfx, style, 2, 3, chipW, 14);
    gfx.sprite(coin, 5, 3 + Math.floor((14 - coin.height) / 2));
    gfx.text(amount, 5 + coin.width + 3, 6, { ...text, key: this.counterFlash > 0 ? style.accent : style.text });
    this.counterAt = { x: 5 + coin.width / 2, y: 10 };
    // Tapping the counter lists every reached era's currency.
    this.buttons.push({ x: 2, y: 3, w: chipW, h: 14, run: () => this.menu.show("resources") });
    const bx = W - 19;
    iconButton(gfx, style, bx, 2, 17, MENU, this.buttons, () => this.menu.show());
    iconButton(gfx, style, bx - 19, 2, 17, BOOK, this.buttons, () => this.journal.show());
    iconButton(gfx, style, bx - 38, 2, 17, BROOM, this.buttons, () => this.menu.show("declutter"));
    // A dot on the journal when something new was found.
    if (this.journal.unseen) {
      gfx.rect(bx - 6, 1, 5, 5, "0");
      gfx.rect(bx - 5, 2, 3, 3, "A");
      gfx.rect(bx - 5, 2, 1, 1, "B");
    }
    // The era's name, centred in the room left between the counter and the buttons.
    const room = bx - 38 - 4 - (2 + chipW + 4);
    const name = clip(gfx, tr(era.name), room);
    gfx.text(name, 2 + chipW + 4 + Math.floor(room / 2), 6, { ...text, align: "center" });

    // ---- Bottom: the build drawer, or the info panel for a selection, and the hammer button. ----
    const hidden = !!this.eraChange && !this.eraChange.switched;
    this.drawer.layout(w, W, H, TOP);
    if (!this.drawer.any || hidden) this.drawer.open = false;
    // The info panel: a bar along the bottom, or on a wide screen a column down the left edge.
    const column = W > H;
    const py = H - PANEL_H;
    let bottom = H;
    this.panelBox = null;
    const drawerActions = {
      close: () => {
        audio.play("button");
        this.drawer.open = false;
      },
      buy: (e: BuildEntry) => this.buy(e),
    };
    if (this.drawer.open) {
      this.selected = null;
      this.plot = null;
      this.drawer.draw(gfx, style, w, drawerActions);
      bottom = this.drawer.vertical ? H : this.drawer.y;
    } else if (this.selected || this.plot) {
      if (column) {
        if (this.drawColumn(gfx, style, TOP, H - TOP)) this.panelBox = { x: 0, y: TOP, w: COLUMN_W, h: H - TOP };
      } else if (this.drawPanel(gfx, style, W, py)) {
        bottom = py;
        this.panelBox = { x: 0, y: py, w: W, h: PANEL_H };
      }
    }
    // A shut drawer still slides away over what is beneath.
    if (!this.drawer.open) this.drawer.draw(gfx, style, w, drawerActions);
    const lifted = this.lifted();
    // The bottom corners' buttons stand on this line.
    const fy = Math.min(bottom, H) - FAB - 4;
    this.sellSpot = null;
    if (lifted) {
      // While something is lifted, the sell spot takes the hammer's corner.
      this.drawSellSpot(gfx, style, lifted, W, Math.min(bottom, H));
    } else if (this.drawer.any && !this.drawer.open && !hidden) {
      const fx = W - FAB - 4;
      iconButton(gfx, style, fx, fy, FAB, HAMMER, this.buttons, () => {
        this.selected = null;
        this.plot = null;
        this.drawer.open = true;
      });
      if (W <= H) bottom = Math.min(bottom, fy);
    }
    if (!hidden) {
      // The view lock in the bottom left, beside the info column if it shows: arrows while the map pans, a padlock while it doesn't.
      const lx = (this.panelBox && column ? this.panelBox.w : 0) + 4;
      const locked = viewLockSetting.get();
      iconButton(gfx, style, lx, fy, FAB, locked ? LOCK_SHUT : PAN, this.buttons, () =>
        this.say(viewLockSetting.toggle() ? t("View locked") : t("View unlocked")),
      );
      if (W <= H) bottom = Math.min(bottom, fy);
    }

    for (const c of this.coins) {
      if (c.t < 0) continue;
      const k = Math.min(1, c.t / COIN_TIME);
      const e = k * k;
      const tx = this.counterAt.x;
      const ty = this.counterAt.y;
      const icon = coinIcon(cat.eras[c.era]!.id);
      gfx.sprite(icon, c.x + (tx - c.x) * e - icon.width / 2, c.y + (ty - c.y) * e - icon.height / 2 - Math.sin(k * Math.PI) * 12);
    }

    if (this.eraChange) this.drawEraChange(gfx, style, this.eraChange);

    this.journal.draw(gfx, style, w);
    this.picker.draw(gfx, style, w);
    this.menu.draw(gfx, style);
    if (this.menu.open || this.journal.open || this.picker.open) return;

    if (this.toast) {
      // Centred in the room the info column leaves, if it shows.
      const left = this.panelBox && column ? this.panelBox.w : 0;
      const room = W - left;
      const tw = Math.min(room - 8, gfx.measureText(this.toast.text) + 14);
      const ty = bottom - 22;
      framePanel(gfx, style, left + Math.floor((room - tw) / 2), ty, tw, 17);
      gfx.text(clip(gfx, this.toast.text, tw - 10), left + Math.floor(room / 2), ty + 5, { ...text, align: "center" });
    }
  }

  /**
   * The sell spot in the bottom right corner, above `bottom`: what dropping
   * the lifted thing there pays (each era's currency, and items given
   * back), or that it can't be sold. It lights up while the lifted thing is
   * over it.
   */
  private drawSellSpot(gfx: Frame["gfx"], style: EraStyle, held: Hold & { kind: "item" | "structure" }, W: number, bottom: number): void {
    const w = this.world;
    const cat = w.cat;
    const r = refund(w, held.from);
    const label = r ? t("Sell") : t("Can't sell");
    const chips: { coin: ReturnType<typeof coinIcon>; amount: number }[] = [];
    if (r) {
      r.money.forEach((amount, e) => {
        if (amount > 0) chips.push({ coin: coinIcon(cat.eras[e]!.id), amount });
      });
      if (chips.length === 0) chips.push({ coin: coinIcon(cat.eras[w.era]!.id), amount: 0 });
    }
    const chipW = (c: { coin: ReturnType<typeof coinIcon>; amount: number }) => c.coin.width + 2 + gfx.measureText(String(c.amount), SMALL);
    const moneyW = chips.reduce((sum, c, i) => sum + chipW(c) + (i > 0 ? 4 : 0), 0);
    const items = r ? costItems(w, r.items).map((c) => ({ ...c, ok: true })) : [];
    const itemsW = itemCostWidth(gfx, items);
    const sw = Math.max(56, gfx.measureText(label) + 12, moneyW + 12, itemsW + 12);
    const sh = r ? (items.length > 0 ? 46 : 32) : 22;
    const x = W - sw - 4;
    const y = bottom - sh - 4;
    this.sellSpot = { x, y, w: sw, h: sh };
    const over = this.overSell(held.at);
    if (over && r) buttonPanel(gfx, style, x, y, sw, sh);
    else framePanel(gfx, style, x, y, sw, sh, r ? 1 : 0.8);
    gfx.text(label, x + Math.floor(sw / 2), y + 6, { key: r ? style.text : style.shadow, shadow: r ? style.shadow : undefined, align: "center" });
    if (!r) return;
    let cx = x + Math.floor((sw - moneyW) / 2);
    for (const c of chips) cx += price(gfx, style, c.coin, c.amount, cx, y + 18, true) + 4;
    if (items.length > 0) itemCost(gfx, style, items, x + Math.floor(sw / 2), y + 28, "center");
  }

  /** Where flying coins land: the coin of the counter in the top bar (logical pixels). */
  private counterAt = { x: 7, y: 10 };

  /** The interface side of an era change: the gleam over the new bars, the flash and the title card. */
  private drawEraChange(gfx: Frame["gfx"], style: EraStyle, ec: EraChange): void {
    const k = ec.sweep;
    if (k >= 0) {
      // A slanted band of light crossing the top bar (and the drawer, if open).
      const x = Math.round(-30 + k * (gfx.width + 60));
      for (let i = 0; i < 6; i++) {
        gfx.rect(x + i * 2, 0, 3, TOP, "*", 0.35 - i * 0.05);
        if (this.drawer.open) gfx.rect(x + i * 2 - 6, this.drawer.y, 3, this.drawer.h, "*", 0.3 - i * 0.045);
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

  /**
   * The info panel for the selection (an item, machine or container) or
   * the land on offer: a slot with its picture, its name and details, and
   * its actions on the right. Returns false when there is nothing to show.
   */
  private drawPanel(gfx: Frame["gfx"], style: EraStyle, pw: number, py: number): boolean {
    const w = this.world;
    const cat = w.cat;
    const sel = this.selected;
    const subject = this.panelSubject();
    if (!subject) return false;
    const { machine, box, item, spawner } = subject;
    framePanel(gfx, style, -1, py, pw + 1, PANEL_H + 1);
    const text = { key: style.text, shadow: style.shadow };
    const sub = { key: style.accent, shadow: style.shadow };
    const right = pw - 5;
    // The picture, in a slot on the left.
    slot(gfx, style, 4, py + 6, 36, 36);
    const tx = 45;
    if (machine >= 0 || box >= 0 || spawner >= 0) {
      if (machine >= 0) this.drawMachinePanel(gfx, style, machine, py, right);
      else if (box >= 0) this.drawContainerPanel(gfx, style, box, py, right);
      else this.drawSpawnerPanel(gfx, style, spawner, py, right);
      this.drawLockToggle(gfx, sel!, 4, py + 6);
      return true;
    }
    if (item >= 0) {
      fitSprite(gfx, itemSprite(cat, item), 6, py + 8, 32, 32);
      const era = cat.eras[cat.era[item]!]!;
      if (researchable(w, item)) {
        // A top item: sell it, or research with it for its chain's perk.
        const chain = cat.chain[item]!;
        const perk = cat.chains[chain]!.perk!;
        const n = w.research[chain]!;
        const next = Math.round((perk.step / (n + 1)) * 1000) / 10;
        const sellLeft = labelButton(gfx, style, String(salePrice(w, item)), right, py + 5, this.buttons, () => this.apply(sell(w, sel!)), { icon: coinIcon(era.id) });
        // The research button says what the next step adds.
        const researchLeft = labelButton(gfx, style, `+${next} %`, right, py + 7 + BUTTON_H, this.buttons, () => this.apply(research(w, sel!)), { icon: UP });
        const width = Math.min(sellLeft, researchLeft) - tx - 4;
        gfx.text(clip(gfx, tr(cat.name[item]!), width), tx, py + 5, text);
        wrap(gfx, tr(perk.text), width, REGULAR, 3).forEach((line, i) => gfx.text(line, tx, py + 16 + i * 10, sub));
        return true;
      }
      // With more copies lying about, a second button sells them all.
      const copies = looseCount(w, item);
      const single = () => this.apply(sell(w, sel!));
      const coin = { icon: coinIcon(era.id) };
      const left =
        copies > 1
          ? Math.min(
              labelButton(gfx, style, String(salePrice(w, item)), right, py + 5, this.buttons, single, coin),
              labelButton(gfx, style, t("Sell all {n}", { n: copies }), right, py + 7 + BUTTON_H, this.buttons, () => this.apply(sellAllLike(w, item))),
            )
          : labelButton(gfx, style, String(salePrice(w, item)), right, py + 16, this.buttons, single, coin);
      gfx.text(clip(gfx, tr(cat.name[item]!), left - tx - 4), tx, py + 10, text);
      gfx.text(t("Level {n}", { n: cat.level[item]! }), tx, py + 25, sub);
      return true;
    }
    // Wild land on offer.
    const plot = this.plot!;
    const era = cat.eras[w.era]!;
    const cost = plotPrice(w);
    const items = plotItems(w);
    gfx.sprite(HAMMER, 4 + Math.floor((36 - HAMMER.width) / 2), py + 6 + Math.floor((36 - HAMMER.height) / 2));
    const left = labelButton(gfx, style, t("Buy {n}", { n: cost }), right, py + 16, this.buttons, () => this.buyOffered(plot), {
      icon: coinIcon(era.id),
      dim: w.currencies[w.era]! < cost || !!missingItem(w, items),
    });
    gfx.text(clip(gfx, t("Wild land"), left - tx - 4), tx, py + 10, text);
    // What it costs in items, if anything, else how big it is.
    if (items.length > 0) itemCost(gfx, style, costItems(w, items), tx, py + 21);
    else gfx.text(t("{n} tiles", { n: PLOT * PLOT }), tx, py + 25, sub);
    return true;
  }

  /**
   * What the info panel shows: the selection's machine, container, item or
   * spawner (-1 for the kinds it isn't), all -1 for the land on offer, or
   * null for nothing.
   */
  private panelSubject(): { machine: number; box: number; item: number; spawner: number } | null {
    const w = this.world;
    const sel = this.selected;
    const machine = sel ? w.machineAt(sel.x, sel.y) : -1;
    const box = sel ? w.containerAt(sel.x, sel.y) : -1;
    const item = sel ? w.itemAt(sel.x, sel.y) : -1;
    const spawner = sel ? w.spawnerAt(sel.x, sel.y) : -1;
    if (!sel && !this.plot) return null;
    return { machine, box, item, spawner };
  }

  /** A structure's picture slot (36 × 36 at `sx`, `sy`) is its lock: a padlock in the corner shows it shut or open, and tapping the slot turns it. */
  private drawLockToggle(gfx: Frame["gfx"], at: At, sx: number, sy: number): void {
    const w = this.world;
    const locked = w.lockedAt(at.x, at.y);
    const icon = locked ? LOCK_SHUT : LOCK_OPEN;
    gfx.sprite(icon, sx + 36 - icon.width - 1, sy + 36 - icon.height - 1);
    this.buttons.push({ x: sx, y: sy, w: 36, h: 36, run: () => this.apply(setLocked(w, at, !locked)) });
  }

  /** What a selected machine uses and makes, how full it is and what it is doing; a workbench can be set here. */
  private drawMachinePanel(gfx: Frame["gfx"], style: EraStyle, index: number, py: number, right: number): void {
    const w = this.world;
    const cat = w.cat;
    const m = w.machines[index]!;
    const kind = cat.machines[m.kind]!;
    const text = { key: style.text, shadow: style.shadow };
    fitSprite(gfx, machineSprite(cat, m.kind) ?? platformSprite(), 6, py + 8, 32, 32);
    const tx = 45;
    if (kind.store > 0) return this.drawStorePanel(gfx, style, index, py, right);
    const status = machineStatus(w, index);
    const label =
      status === "unset" ? t("Not set") : status === "waiting" ? t("Needs inputs") : status === "noEnergy" ? t("Needs energy") : status === "working" ? t("Working") : t("No room");
    let nameRight = right;
    if (kind.workbench) nameRight = labelButton(gfx, style, t("Set"), right, py + 5, this.buttons, () => this.picker.show(index)) - 4;
    gfx.text(clip(gfx, tr(kind.name), nameRight - tx), tx, py + 7, text);
    // Inputs with how many it holds, an arrow, the output; then the status.
    let x = tx;
    const iy = py + 19;
    m.inputs.forEach((id, i) => {
      slot(gfx, style, x, iy, 20, 20);
      gfx.sprite(itemSprite(cat, id), x + 2, iy + 2);
      const n = `${m.buffer[i]}/${m.counts[i]! * m.runs}`;
      gfx.text(n, x + 22, iy + 13, { ...text, font: SMALL });
      x += 25 + gfx.measureText(n, SMALL);
    });
    if (m.inputs.length > 0) {
      gfx.sprite(ARROW, x, iy + 6);
      x += ARROW.width + 3;
    }
    if (m.output >= 0) {
      slot(gfx, style, x, iy, 20, 20);
      gfx.sprite(itemSprite(cat, m.output), x + 2, iy + 2);
      x += 23;
    }
    // The run in progress, under the status.
    const statusX = Math.max(x + 2, tx);
    if (statusX + 30 <= right) {
      gfx.text(clip(gfx, label, right - statusX), statusX, iy + 2, { ...text, key: status === "working" ? style.text : style.accent });
      const fill = m.progress < 0 ? 0 : Math.min(1, m.progress / w.workTicks[m.kind]!);
      meter(gfx, statusX, iy + 13, Math.min(right - statusX, 44), 5, fill, gauge(fill, "stuck"));
    }
  }

  /** A selected energy store: its energy, and the fuel it takes (each fuel chain's first item). */
  private drawStorePanel(gfx: Frame["gfx"], style: EraStyle, index: number, py: number, right: number): void {
    const w = this.world;
    const cat = w.cat;
    const m = w.machines[index]!;
    const kind = cat.machines[m.kind]!;
    const text = { key: style.text, shadow: style.shadow };
    const tx = 45;
    gfx.text(clip(gfx, tr(kind.name), right - tx), tx, py + 7, text);
    const iy = py + 19;
    let x = tx;
    for (const c of cat.chains) {
      if (cat.fuel[c.first]! <= 0 || x + 20 > right - 50) continue;
      slot(gfx, style, x, iy, 20, 20);
      gfx.sprite(itemSprite(cat, c.first), x + 2, iy + 2);
      x += 22;
    }
    const gx = x + 4;
    const label = t("Energy {n}", { n: m.energy });
    gfx.text(clip(gfx, label, right - gx), gx, iy + 2, text);
    meter(gfx, gx, iy + 13, Math.min(right - gx, 44), 5, Math.min(1, m.energy / kind.store), gauge(m.energy / kind.store, "full"));
  }

  /**
   * A selected spawner: its name, stock and refill rate, and selling it,
   * which a start spawner can't be. The sell button shows the price when it
   * is paid in one currency; else the currencies are listed under the name.
   */
  private drawSpawnerPanel(gfx: Frame["gfx"], style: EraStyle, index: number, py: number, right: number): void {
    const w = this.world;
    const cat = w.cat;
    const s = w.spawners[index]!;
    const at = { x: s.x, y: s.y };
    const text = { key: style.text, shadow: style.shadow };
    const sub = { key: style.accent, shadow: style.shadow };
    // Without its own picture, a spawner shows the first item it drops.
    fitSprite(gfx, spawnerSprite(cat, s.kind) ?? itemSprite(cat, cat.spawners[s.kind]!.items[0]!), 6, py + 8, 32, 32);
    const tx = 45;
    const r = refund(w, at);
    const paid = r ? r.money.map((amount, era) => ({ era, amount })).filter((m) => m.amount > 0) : [];
    let left = right;
    if (r) {
      const one = paid.length <= 1;
      const era = one && paid[0] ? paid[0].era : w.era;
      const label = one ? String(paid[0]?.amount ?? 0) : t("Sell");
      left = labelButton(gfx, style, label, right, py + 16, this.buttons, () => this.sellSpawner(index), one ? { icon: coinIcon(cat.eras[era]!.id), dim: s.locked } : { dim: s.locked });
    }
    const width = left - tx - 4;
    gfx.text(clip(gfx, tr(cat.spawners[s.kind]!.name), width), tx, py + 5, text);
    gfx.text(clip(gfx, t("Stock {n} of {max}", { n: s.stock, max: w.maxStock[s.kind]! }), width), tx, py + 16, sub);
    const secs = Math.round((w.refillTicks[s.kind]! / TICKS_PER_SECOND) * 10) / 10;
    gfx.text(clip(gfx, t("+1 every {s} s", { s: secs }), width), tx, py + 26, sub);
    if (!r) gfx.text(clip(gfx, t("Can't be sold"), width), tx, py + 36, sub);
    else if (paid.length > 1) {
      let cx = tx;
      for (const m of paid) cx += price(gfx, style, coinIcon(cat.eras[m.era]!.id), m.amount, cx, py + 35, true) + 4;
    }
  }

  /** A selected container: what it holds and how full it is, selling all of it, and its next upgrade. */
  private drawContainerPanel(gfx: Frame["gfx"], style: EraStyle, index: number, py: number, right: number): void {
    const w = this.world;
    const cat = w.cat;
    const c = w.containers[index]!;
    const kind = cat.containers[c.kind]!;
    const text = { key: style.text, shadow: style.shadow };
    fitSprite(gfx, containerSprite(cat, c.kind), 6, py + 8, 32, 32);
    // Upgrades as pips along the bottom of the slot: lit for each one bought.
    for (let i = 0; i < kind.upgrades; i++) {
      const px = 22 - kind.upgrades * 2 + i * 4;
      gfx.rect(px, py + 37, 3, 3, "0");
      if (i < c.level) gfx.rect(px, py + 37, 3, 2, "A");
    }
    const tx = 45;
    // Actions, stacked on the right: sell all, upgrade.
    const up = upgradePrice(w, index);
    const upItems = upgradeItems(w, index);
    let upLeft =
      up > 0
        ? labelButton(gfx, style, String(up), right, py + 5, this.buttons, () => this.upgradeBox(index), {
            icon: UP,
            dim: w.currencies[kind.era]! < up || !!missingItem(w, upItems),
          })
        : right - gfx.measureText(t("Max")) - 6;
    // The items the upgrade costs too, left of its button.
    if (up > 0 && upItems.length > 0) upLeft -= itemCost(gfx, style, costItems(w, upItems), upLeft - 2, py + 5, "right") + 2;
    if (up <= 0) gfx.text(t("Max"), right - 3, py + 9, { ...text, key: style.accent, align: "right" });
    const worth = c.count > 0 ? salePrice(w, c.item) * c.count : 0;
    const sellLeft =
      c.count > 0
        ? labelButton(gfx, style, String(worth), right, py + 7 + BUTTON_H, this.buttons, () => this.apply(sellContainer(w, index)), {
            icon: coinIcon(cat.eras[cat.era[c.item]!]!.id),
          })
        : right;
    const nameRight = Math.min(upLeft, sellLeft) - 4;
    gfx.text(clip(gfx, tr(kind.name), nameRight - tx), tx, py + 7, text);
    // What it holds: the item in a slot, and a gauge of how full it is.
    const iy = py + 19;
    slot(gfx, style, tx, iy, 20, 20);
    if (c.count > 0) gfx.sprite(itemSprite(cat, c.item), tx + 2, iy + 2);
    const cap = w.capacity(index);
    const gx = tx + 23;
    const gw = Math.max(16, Math.min(sellLeft - 4 - gx, 60));
    gfx.text(`${c.count}/${cap}`, gx, iy + 3, { ...text, font: SMALL });
    meter(gfx, gx, iy + 11, gw, 6, c.count / cap, gauge(c.count / cap, "stuck"));
  }

  /** Buys the land on offer, or says why not. */
  private buyOffered(plot: { px: number; py: number }): void {
    const w = this.world;
    const e = buyPlot(w, plot.px, plot.py);
    if (e.kind !== "none") return this.apply(e);
    audio.play("error");
    this.cantPay(w.era, plotItems(w));
  }

  /** Sells a spawner from its panel, unless it is locked in place. */
  private sellSpawner(index: number): void {
    const s = this.world.spawners[index]!;
    if (!s.locked) return this.apply(sellAt(this.world, { x: s.x, y: s.y }));
    audio.play("error");
    this.say(t("Unlock it to sell it"));
  }

  /** Upgrades a container, or says why not. */
  private upgradeBox(index: number): void {
    const w = this.world;
    const e = upgradeContainer(w, index);
    if (e.kind !== "none") return this.apply(e);
    audio.play("error");
    this.cantPay(w.cat.containers[w.containers[index]!.kind]!.era, upgradeItems(w, index));
  }

  /**
   * The info panel on a wide screen: a column down the left edge, from
   * `top` for `h` pixels. The picture sits in a slot at the top with the
   * name and details under it; the actions stack up from the bottom, with
   * selling always lowest. Returns false when there is nothing to show.
   */
  private drawColumn(gfx: Frame["gfx"], style: EraStyle, top: number, h: number): boolean {
    const subject = this.panelSubject();
    if (!subject) return false;
    const { machine, box, item, spawner } = subject;
    const w = this.world;
    const cat = w.cat;
    const sel = this.selected;
    framePanel(gfx, style, -1, top, COLUMN_W + 1, h + 1);
    const sx = Math.floor((COLUMN_W - 36) / 2);
    const sy = top + 5;
    slot(gfx, style, sx, sy, 36, 36);
    const s = new Stack(gfx, style, this.buttons, 7, COLUMN_W - 14, sy + 40, top + h - 5);
    if (machine >= 0 || box >= 0 || spawner >= 0) {
      if (machine >= 0) this.columnMachine(s, machine, sx, sy);
      else if (box >= 0) this.columnContainer(s, box, sx, sy);
      else this.columnSpawner(s, spawner, sx, sy);
      this.drawLockToggle(gfx, sel!, sx, sy);
      return true;
    }
    if (item >= 0) {
      fitSprite(gfx, itemSprite(cat, item), sx + 2, sy + 2, 32, 32);
      const coin = coinIcon(cat.eras[cat.era[item]!]!.id);
      s.button(String(salePrice(w, item)), () => this.apply(sell(w, sel!)), { icon: coin });
      if (researchable(w, item)) {
        // A top item: research with it for its chain's perk; the button says what the next step adds.
        const chain = cat.chain[item]!;
        const perk = cat.chains[chain]!.perk!;
        const next = Math.round((perk.step / (w.research[chain]! + 1)) * 1000) / 10;
        s.button(`+${next} %`, () => this.apply(research(w, sel!)), { icon: UP });
        s.text(tr(cat.name[item]!), false, 2);
        s.gap(2);
        s.text(tr(perk.text), true, 6);
      } else {
        const copies = looseCount(w, item);
        if (copies > 1) s.button(t("Sell all {n}", { n: copies }), () => this.apply(sellAllLike(w, item)));
        s.text(tr(cat.name[item]!), false, 2);
        s.gap(2);
        s.text(t("Level {n}", { n: cat.level[item]! }), true);
      }
      return true;
    }
    // Wild land on offer: its price, and what it costs in items if anything, else how big it is.
    const plot = this.plot!;
    const cost = plotPrice(w);
    const items = plotItems(w);
    gfx.sprite(HAMMER, sx + Math.floor((36 - HAMMER.width) / 2), sy + Math.floor((36 - HAMMER.height) / 2));
    s.button(t("Buy {n}", { n: cost }), () => this.buyOffered(plot), {
      icon: coinIcon(cat.eras[w.era]!.id),
      dim: w.currencies[w.era]! < cost || !!missingItem(w, items),
    });
    s.text(t("Wild land"), false, 2);
    s.gap(2);
    if (items.length > 0) itemCost(gfx, style, costItems(w, items), s.cx, s.y, "center");
    else s.text(t("{n} tiles", { n: PLOT * PLOT }), true);
    return true;
  }

  /** A machine in the column: its inputs with how many it holds, an arrow and its output, then what it is doing; a workbench can be set. */
  private columnMachine(s: Stack, index: number, sx: number, sy: number): void {
    const w = this.world;
    const cat = w.cat;
    const m = w.machines[index]!;
    const kind = cat.machines[m.kind]!;
    const { g: gfx, style } = s;
    const text = { key: style.text, shadow: style.shadow };
    fitSprite(gfx, machineSprite(cat, m.kind) ?? platformSprite(), sx + 2, sy + 2, 32, 32);
    if (kind.workbench) s.button(t("Set"), () => this.picker.show(index));
    s.text(tr(kind.name), false, 2);
    s.gap(3);
    const itemSlot = (id: number) => ({
      w: 20,
      draw: (x: number, y: number) => {
        slot(gfx, style, x, y, 20, 20);
        gfx.sprite(itemSprite(cat, id), x + 2, y + 2);
      },
    });
    if (kind.store > 0) {
      // An energy store: the fuel it takes (each fuel chain's first item), and its energy.
      s.row(cat.chains.filter((c) => cat.fuel[c.first]! > 0).map((c) => itemSlot(c.first)), 20, 2);
      s.gap(1);
      s.text(t("Energy {n}", { n: m.energy }));
      meter(gfx, s.cx - 30, s.y, 60, 5, Math.min(1, m.energy / kind.store), gauge(m.energy / kind.store, "full"));
      return;
    }
    const parts = m.inputs.map((id, i) => {
      const n = `${m.buffer[i]}/${m.counts[i]! * m.runs}`;
      const at = itemSlot(id);
      return {
        w: 22 + gfx.measureText(n, SMALL),
        draw: (x: number, y: number) => {
          at.draw(x, y);
          gfx.text(n, x + 22, y + 13, { ...text, font: SMALL });
        },
      };
    });
    if (m.inputs.length > 0) parts.push({ w: ARROW.width, draw: (x, y) => gfx.sprite(ARROW, x, y + 6) });
    if (m.output >= 0) parts.push(itemSlot(m.output));
    s.row(parts, 20);
    s.gap(1);
    const status = machineStatus(w, index);
    const label =
      status === "unset" ? t("Not set") : status === "waiting" ? t("Needs inputs") : status === "noEnergy" ? t("Needs energy") : status === "working" ? t("Working") : t("No room");
    s.text(label, status !== "working");
    const fill = m.progress < 0 ? 0 : Math.min(1, m.progress / w.workTicks[m.kind]!);
    meter(gfx, s.cx - 30, s.y, 60, 5, fill, gauge(fill, "stuck"));
  }

  /** A container in the column: what it holds and how full it is; selling all of it, and its next upgrade with what that costs. */
  private columnContainer(s: Stack, index: number, sx: number, sy: number): void {
    const w = this.world;
    const cat = w.cat;
    const c = w.containers[index]!;
    const kind = cat.containers[c.kind]!;
    const { g: gfx, style } = s;
    fitSprite(gfx, containerSprite(cat, c.kind), sx + 2, sy + 2, 32, 32);
    // Upgrades as pips along the bottom of the slot: lit for each one bought.
    for (let i = 0; i < kind.upgrades; i++) {
      const px = sx + 18 - kind.upgrades * 2 + i * 4;
      gfx.rect(px, sy + 31, 3, 3, "0");
      if (i < c.level) gfx.rect(px, sy + 31, 3, 2, "A");
    }
    if (c.count > 0) {
      s.button(String(salePrice(w, c.item) * c.count), () => this.apply(sellContainer(w, index)), { icon: coinIcon(cat.eras[cat.era[c.item]!]!.id) });
    }
    const up = upgradePrice(w, index);
    const upItems = upgradeItems(w, index);
    if (up > 0) {
      s.button(String(up), () => this.upgradeBox(index), { icon: UP, dim: w.currencies[kind.era]! < up || !!missingItem(w, upItems) });
      // The items the upgrade costs too, over its button.
      if (upItems.length > 0) s.above(16, (y) => itemCost(gfx, style, costItems(w, upItems), s.cx, y, "center"));
    } else s.above(8, (y) => gfx.text(t("Max"), s.cx, y, { key: style.accent, shadow: style.shadow, align: "center" }));
    s.text(tr(kind.name), false, 2);
    s.gap(3);
    // What it holds: the item in a slot, and a gauge of how full it is.
    const cap = w.capacity(index);
    const gw = Math.min(s.w - 23, 50);
    const x = s.cx - Math.floor((23 + gw) / 2);
    slot(gfx, style, x, s.y, 20, 20);
    if (c.count > 0) gfx.sprite(itemSprite(cat, c.item), x + 2, s.y + 2);
    gfx.text(`${c.count}/${cap}`, x + 23, s.y + 3, { key: style.text, shadow: style.shadow, font: SMALL });
    meter(gfx, x + 23, s.y + 11, gw, 6, c.count / cap, gauge(c.count / cap, "stuck"));
  }

  /** A spawner in the column: its stock and refill rate, and selling it, which a start spawner can't be. */
  private columnSpawner(s: Stack, index: number, sx: number, sy: number): void {
    const w = this.world;
    const cat = w.cat;
    const sp = w.spawners[index]!;
    const { g: gfx, style } = s;
    // Without its own picture, a spawner shows the first item it drops.
    fitSprite(gfx, spawnerSprite(cat, sp.kind) ?? itemSprite(cat, cat.spawners[sp.kind]!.items[0]!), sx + 2, sy + 2, 32, 32);
    const r = refund(w, { x: sp.x, y: sp.y });
    const paid = r ? r.money.map((amount, era) => ({ era, amount })).filter((m) => m.amount > 0) : [];
    // Paid in one currency, the button shows the price; else the currencies are listed over it.
    if (r && paid.length <= 1) {
      const era = paid[0]?.era ?? w.era;
      s.button(String(paid[0]?.amount ?? 0), () => this.sellSpawner(index), { icon: coinIcon(cat.eras[era]!.id), dim: sp.locked });
    } else if (r) {
      s.button(t("Sell"), () => this.sellSpawner(index), { dim: sp.locked });
      const chips = paid.map((m) => {
        const coin = coinIcon(cat.eras[m.era]!.id);
        return { w: coin.width + 2 + gfx.measureText(String(m.amount), SMALL), draw: (x: number, y: number) => price(gfx, style, coin, m.amount, x, y, true) };
      });
      const top = s.y;
      s.y = s.bottom - 8;
      s.row(chips, 8, 4);
      s.bottom -= 11;
      s.y = top;
    }
    s.text(tr(cat.spawners[sp.kind]!.name), false, 2);
    s.gap(2);
    s.text(t("Stock {n} of {max}", { n: sp.stock, max: w.maxStock[sp.kind]! }), true);
    const secs = Math.round((w.refillTicks[sp.kind]! / TICKS_PER_SECOND) * 10) / 10;
    s.text(t("+1 every {s} s", { s: secs }), true);
    if (!r) s.text(t("Can't be sold"), true, 2);
  }
}
