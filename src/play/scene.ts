// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The game: the map with its items and spawners, and the bars around it.
// One rule for every tap: a tap does a thing's own action if it has one
// (a spawner drops an item, a container gives one back), and otherwise
// selects it, showing its panel, or unselects it. A long press always
// selects, whatever a tap would do. One finger drags items to merge or
// move them and structures to move them, but never moves the map: two
// fingers pan it (a mouse dragging the ground does too). A pinch, the
// mouse wheel or the + and - buttons step through the zoom levels.
// A lifted item sits centred under the finger (or mouse) and lands where it
// is drawn, the tile under the pointer; while
// it is held, a faint grid shows the tiles and the tile it would land on
// lights up, brighter when the drop would merge.
// Dragging anything (an item, spawner, machine or container) onto the sell
// spot, which stands in for the hammer button while something is lifted,
// sells it. A structure the player locked in place (with the padlock in its
// panel's picture) can't be lifted: dragging it pans the map instead.
// A drag that starts on an empty tile just beside an item or structure
// lifts that instead of panning, so a finger that lands a little off its
// target still gets it; a tap there stays a tap on the empty tile.
// Tapping wild land next to yours offers it for sale. Around the land
// lies the wild (ground.ts), with animals roaming it (ambient.ts). The
// simulation runs in fixed ticks while the game is open; the scene only
// turns input into rule calls and draws the world.
// Each action is also reported to the play stats (core/stats.ts) with how
// long the finger was down and how far the drag went.

import { BOOK, BROOM, COPY, HAMMER, LEVEL_BADGES, LOCK_OPEN, LOCK_SHUT, MENU, MINUS, NO_ENERGY, ENERGY, PADLOCK, PLUS, coinIcon } from "../art/icons.ts";
import { ZOOM_LEVELS, fitLevel, stepLevel } from "./zoom.ts";
import { beltSprite, containerSprite, deckSprite, hoodSprite, itemBox, itemFoot, itemSprite, machineSprite, platformSprite, spawnerSprite, underSprite, wireSprite, wireTop } from "../art/index.ts";
import type { StatInput } from "../core/stats.ts";
import { audio } from "../engine/audio.ts";
import { Camera } from "../engine/camera.ts";
import { ChunkLayer, scaleFor } from "../engine/chunks.ts";
import type { Fit } from "../engine/display.ts";
import { SMALL } from "../engine/font.ts";
import { t, tr } from "../engine/i18n.ts";
import { beyondTap, type PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import type { Frame, Scene } from "../engine/scene.ts";
import type { Sprite } from "../engine/sprites.ts";
import { mark, measure } from "../engine/debug.ts";
import { WorldPainter } from "../engine/world.ts";
import { hash2 } from "../engine/rng.ts";
import { TICKS_PER_SECOND, type StructureRef } from "../game/catalog.ts";
import { LEVELS } from "../game/content.ts";
import {
  buyHint,
  buyNear,
  buyPlot,
  foundationCost,
  foundationEra,
  layFoundation,
  removeFoundation,
  itemsHeld,
  type Reason,
  canPay,
  plotCost,
  plotEra,
  plotNextToLand,
  plotOpen,
  canBuyPlot,
  drag,
  dropKind,
  type Shove,
  knownPartners,
  levelPartners,
  takers,
  reachTiles,
  machineStatus,
  boostStore,
  burns,
  starved,
  salePrice,
  refund,
  sell,
  sellAt,
  partsOf,
  takeApart,
  sellAllLike,
  looseCount,
  declutter,
  declutterPlan,
  DECLUTTER_MAX,
  sellContainer,
  setLocked,
  quietTicks,
  skip,
  step,
  tap,
  tappable,
  turnBelt,
  aimArm,
  tubeExit,
  tubeTo,
  bridgeOver,
  gridEnergy,
  beltJoins,
  beltEnds,
  UNDER_BACK,
  UNDER_FRONT,
  UNDER_LEFT,
  UNDER_RIGHT,
  JOIN_BEND,
  JOIN_LEFT,
  build,
  machineCost,
  DIR_DX,
  DIR_DY,
  type At,
  type GameEvent,
  type MachineStatus,
} from "../game/rules.ts";
import { BUFFER_RUNS, MAP, PLOT, PLOTS, START, boxCount, type Container, type Machine, type Spawner, type Structure, type World } from "../game/world.ts";
import { experiments } from "../engine/experiments.ts";
import { animationSetting, pinchZoomSetting } from "../engine/setting.ts";
import { WorldLayer } from "../engine/layer.ts";
import { colour } from "../engine/palette.ts";
import { CHUNK, MAX_CHUNK_SCALE, SHADOW, TILE, Terrain, floorTiles, paintGroundChunk } from "./ground.ts";
import { Ambient } from "./ambient.ts";
import { BIRD, BUTTERFLY, RABBIT_HOP, RABBIT_SIT } from "../art/nature.ts";
import { Journal } from "../menu/journal.ts";
import { Menu, type MenuActions, type Resource } from "../menu/menu.ts";
import { EraChange } from "./era.ts";
import { BuildDrawer, costItems, type BuildEntry } from "./build.ts";
import { InfoCard, planUse, type InfoSubject } from "./info.ts";
import { LessonCard } from "./lesson.ts";
import { SECTION_MAX, copySection, eraseOutline, sectionArea, sectionBlocked, sectionCost, stampSection, type Section } from "../game/section.ts";
import { lessonKey, lessonPointer, lessonUsed, nextLesson, type Lesson, type Pointer } from "../game/guide.ts";
import { Effects, ringSprite } from "./fx.ts";
import type { Overlay } from "./overlay.ts";
import { eraTheme } from "./music.ts";
import { buttonPanel, eraStyle, cardPanel, framePanel, labelText, type EraStyle } from "./style.ts";
import { BUTTON_H, LINE, barPixels, clip, gauge, ButtonPress, iconButton, inside, itemCost, itemCostWidth, labelButton, nextBarStep, pointFrame, price, slot, textLines, wrap, type Hit } from "./widgets.ts";
import { COLUMN_W, PANEL_H, arrowPart, gaugePart, panelBar, panelColumn, pricePart, slotPart, type Action, type Block, type Part, type PanelSpec } from "./panel.ts";

/** Seconds a sold item's currency icon takes to reach the counter. */
const COIN_TIME = 0.45;
/** Seconds a finger rests on anything before it selects it (opening its panel) instead of tapping it. */
const LONG_PRESS = 0.4;
/** Device pixels a drag may start beside an item or structure and still lift it (about a fingertip's miss). */
const GRAB_SLOP = 28;
/** The most world pixels a drag may start beside its target, so the middle of an empty tile always pans. */
const GRAB_MAX = 4;
/** Size of a lifted item. */
const HELD_SCALE = 1.15;
/** Seconds a lifted thing takes to slide back home from a drop that can't be. */
const SLIDE_HOME = 0.2;
/** How the spot a lifted thing would land on is lit (see drawTarget): a merge, anything else it can do, and a spot it can't go. */
const DROP_LOOK = {
  merge: { fill: "z", fillAlpha: 0.45, edge: "A", edgeAlpha: 1 },
  ok: { fill: "6", fillAlpha: 0.18, edge: "6", edgeAlpha: 0.5 },
  no: { fill: "s", fillAlpha: 0.22, edge: "s", edgeAlpha: 0.7 },
} as const;

/** Seconds between a top item's twinkles, and how long one lasts. */
const TWINKLE_EVERY = 4.5;
const TWINKLE_TIME = 0.45;
/** At most this many top items on screen twinkle, so a screen full of them doesn't keep the loop awake. */
const MAX_TWINKLERS = 8;

/** How far through its twinkle a top item at `at` is (0 to 1), or -1 between twinkles. */
function twinkleAt(at: At, now: number): number {
  const phase = (now + hash2(at.x, at.y) * TWINKLE_EVERY) % TWINKLE_EVERY;
  return phase < TWINKLE_TIME ? phase / TWINKLE_TIME : -1;
}

/** Seconds between the guide's looks for a lesson that has opened (see updateGuide). */
const GUIDE_EVERY = 0.5;
/** Seconds the camera takes to glide to what a lesson points at. */
const GLIDE_TIME = 0.6;

/** Seconds between the pulses of the spawners not tapped yet, and how long one lasts. All pulse together. */
const GLOW_EVERY = 2.4;
const GLOW_TIME = 0.8;

/** How far through its pulse an untapped spawner is (0 to 1), or -1 between pulses. */
function glowAt(now: number): number {
  const phase = now % GLOW_EVERY;
  return phase < GLOW_TIME ? phase / GLOW_TIME : -1;
}

/** Seconds between a bobbing item's motions, how long a hop lasts, and how many pixels the lightest item (level 0) moves. */
const BOB_EVERY = 5;
const BOB_TIME = 0.5;
const BOB_LIFT = 2;
/** How high the heaviest item (top level) rises, as a share of BOB_LIFT; levels between go in a straight line. */
const BOB_HEAVIEST = 1 / 3;

/** Whole pixels an item of level `level` rises at the top of its hop: heavier items less, but at least one. */
function bobHeight(level: number): number {
  return Math.max(1, Math.round(BOB_LIFT * (1 - ((1 - BOB_HEAVIEST) * level) / (LEVELS - 1))));
}
/** Hops start on this many beats per BOB_EVERY, items on one beat sharing it, so a screen full of them wakes the loop no more often than a few. */
const BOB_BEATS = 10;
/**
 * The share of tiles whose item bobs now and then. Which tiles, and their
 * beats, are drawn anew in each round; a round starts whenever the items
 * layer repaints (see newBobRound): when items change, and at least every
 * BOB_EVERY while the game is in use, so each picked item hops about once.
 */
const BOB_SHARE = 1 / 8;

/**
 * Where in a hop (0 to 1) the lift changes by a pixel, by the hop's height
 * (see bobHeight): rising past each half pixel, and sinking back. Bobbing
 * doesn't keep the loop awake; it wakes it for these moments only (see bobNext).
 */
const BOB_STEPS: readonly (readonly number[])[] = Array.from({ length: BOB_LIFT + 1 }, (_, height) => {
  const ks: number[] = [];
  for (let j = 0; j < height; j++) {
    const a = Math.asin((j + 0.5) / height) / Math.PI;
    ks.push(a, 1 - a);
  }
  return ks.sort((a, b) => a - b);
});

/** Whether the item on tile x, y is one that bobs in round `round` (close in, with bobbing on). */
function bobsAt(x: number, y: number, round: number): boolean {
  return hash2(x ^ 0x5bd1e995, (y ^ 0x1b873593) + Math.imul(round, 0x9e3779b1)) < BOB_SHARE;
}

/**
 * How an idle item moves on its beat, each by whole pixels up to its
 * bobHeight, so heavier items move less: a hop rises and sinks back; a
 * breath, slower, stretches it taller about where it stands and lets it
 * settle; a wobble sways it to one side, then the other, and back. Each
 * round deals every bobbing item one of them at random.
 */
const MOTIONS = ["hop", "breath", "wobble"] as const;
type Motion = (typeof MOTIONS)[number];
const BREATH_TIME = 1.6;
const WOBBLE_TIME = 1;

/** The motion of the bobbing item on tile x, y in round `round`. */
function motionAt(x: number, y: number, round: number): Motion {
  return MOTIONS[Math.floor(hash2((y ^ 0x27d4eb2f) + Math.imul(round, 0x165667b1), x ^ 0x7feb352d) * MOTIONS.length)]!;
}

/** Seconds a motion lasts. */
function motionTime(motion: Motion): number {
  return motion === "hop" ? BOB_TIME : motion === "breath" ? BREATH_TIME : WOBBLE_TIME;
}

/** Signed pixels a motion of height `height` moves, `u` (0 to 1) through it: up and back for a hop or breath, right, left and back for a wobble. */
function motionPixels(motion: Motion, u: number, height: number): number {
  return Math.round(Math.sin(u * Math.PI * (motion === "wobble" ? 2 : 1)) * height) || 0;
}

/** Where in a wobble (0 to 1) its sway changes by a pixel, by its height: a hop's steps, twice as fast, once each way. */
const WOBBLE_STEPS: readonly (readonly number[])[] = BOB_STEPS.map((ks) => [...ks.map((k) => k / 2), ...ks.map((k) => 0.5 + k / 2)]);

/** Seconds since a bobbing item at `at` last began a hop, on its beat in round `round`. */
function bobPhase(at: At, now: number, round: number): number {
  return (now + (Math.floor(hash2(at.y + Math.imul(round, 0x85ebca6b), at.x) * BOB_BEATS) / BOB_BEATS) * BOB_EVERY) % BOB_EVERY;
}

/** A dark rounded plate, 11 px tall, behind words floating over the map (logical pixels). */
function plate(gfx: Frame["gfx"], x: number, y: number, w: number, alpha: number): void {
  gfx.rect(x + 1, y, w - 2, 11, "0", 0.78 * alpha);
  gfx.rect(x, y + 1, w, 9, "0", 0.78 * alpha);
}

/** How far a structure's sprite stands up out of its tile, `span` pixels tall (see OVERHANG). */
function rise(s: Sprite, span: number): number {
  return s.height - span;
}

/**
 * How far up to draw an item scaled by `scale` so it grows about the middle
 * of its tile, where its art stands, not about its bottom edge.
 */
function midPivot(scale: number): number {
  return (TILE / 2) * (1 - scale);
}
/**
 * How strongly the map marks what happens on a tile, the same for every
 * event of a weight: a small change (a move, a drop, an item fed or given
 * back) just bumps it; a merge pops with a squash and stretch, a white
 * flash, a ring and sparks; a big moment (anything bought, built, upgraded
 * or levelled up, a spawner made, a new find) does all that more; a chain's
 * top item more still, in gold. `pop` and `flash` are seconds, `wobble`
 * the squash and stretch, `ring` the radius a ring grows to (0: none),
 * `shape` the sparks' shape (see Spark).
 */
const MARKS = {
  small: { pop: 0.12, wobble: 0, flash: 0, ring: 0, ringKey: "", sparks: "", count: 0, shape: 0 },
  merge: { pop: 0.34, wobble: 0.22, flash: 0.09, ring: 11, ringKey: "6", sparks: "AB*6", count: 8, shape: 1 },
  big: { pop: 0.42, wobble: 0.26, flash: 0.12, ring: 16, ringKey: "B", sparks: "AB*6zO", count: 16, shape: 2 },
  top: { pop: 0.5, wobble: 0.3, flash: 0.16, ring: 20, ringKey: "A", sparks: "zAB*", count: 24, shape: 2 },
} as const;

/** Seconds the drag grid takes to fade in or out. */
const GRID_FADE = 0.15;
/**
 * Steps the grid fades in: each one changes lines across the whole view, so
 * each repaints the whole canvas, and frames between steps repaint nothing.
 */
const GRID_STEPS = 3;
/** Seconds a "+n" under the counter shows. */
const GAIN_TIME = 1.1;
const TICK = 1 / TICKS_PER_SECOND;
/** Most ticks one frame steps through one by one when catching up; the rest wait for the next frame. */
const CATCH_UP = 200;
/**
 * Seconds between the moments a sleeping game wakes for what the world
 * does (a bar growing, a machine done, a pull, a refill): on the clock's
 * whole beats, so a factory's machines share their wakes, at most this
 * many a second however many there are. What they did since shows at
 * once. A machine's panel and a belt's load still move every tick.
 */
export const SIM_BEAT = 0.25;
/**
 * Busy reasons (see busyReason) the host may run at AMBIENT_FPS when
 * nothing else moves and no finger is on the game: animals, glints and
 * glows, small and slow enough that every other frame shows them as well,
 * and the effects of the factory at work, which the player only watches.
 */
export const AMBIENT_ONLY: ReadonlySet<string> = new Set(["factory", "animals", "twinkle", "glow"]);
export const AMBIENT_FPS = 30;
/** What the world waits for that keeps moving every tick, not on the beat (see simWake). */
const SMOOTH: ReadonlySet<string> = new Set(["panel_bar", "belt_load", "belt"]);

/** What the game asks of its host: the menu's actions, and where to report play stats. */
export type GameActions = Omit<MenuActions, "click" | "say"> & { record?(input: StatInput): void };

/** `since` is the clock time the finger went down. */
type Hold =
  /** `long`: a long press selected it, so letting go doesn't tap it. */
  | { kind: "item" | "structure"; from: At; start: PointerAt; at: PointerAt; moved: boolean; since: number; long?: boolean }
  /** `near`: an item or structure just beside the press, which a drag lifts instead of panning. */
  | { kind: "pan"; start: PointerAt; at: PointerAt; moved: boolean; since: number; near?: At };

/**
 * A selection is a thing, not a tile: a structure (wherever it is moved),
 * or an item on a tile for as long as that item lies there.
 */
type Selection = { readonly kind: "item"; at: At; readonly item: number } | { readonly kind: "structure"; readonly thing: Spawner | Machine | Container };
/** What the info panel is about: the selection, or wild land on offer. */
type PanelSubject = { readonly kind: "outline"; readonly x: number; readonly y: number } | { readonly kind: "stamp" } | { readonly kind: "selection"; readonly sel: Selection } | { readonly kind: "plot"; readonly px: number; readonly py: number };

/** Height of the top bar, in logical pixels. */
const TOP = 20;
/** Room kept between the column and a selection the camera slides out from under it, in logical pixels. */
const NUDGE_MARGIN = 6;
/** Side of the round buttons over the map: the hammer that opens the build drawer, and zoom in and out. */
const FAB = 24;
/** Height of the laying bar under the top bar. */
const LAYING_H = 8 + 2 * LINE;
/**
 * Logical pixels kept free along the screen's edges at the starting zoom:
 * phones use those strips for back (left, right) and home (bottom)
 * gestures, which swallow a drag that starts there (about 32 CSS pixels on
 * common phones).
 */
const EDGE = 24;
/** How far two fingers must spread (or close) beyond the input's dead zone for a pinch to step one zoom level. */
const PINCH_STEP = 1.2;
/** At most this share of the screen, across and down, shows the solid mist past the open land. */
const OVERHANG = 0.25;

/** Width of the bar under a machine on the map, in world pixels. */
const MACHINE_BAR = TILE - 4;

/** What a belt carries is drawn this much smaller than an item lying on the ground. */
const BELT_LOAD_SCALE = 0.75;

/** The heading (see DIR_DX) of a step (dx, dy) to a neighbouring tile. */
function headingOf(dx: number, dy: number): number {
  return dy > 0 ? 0 : dx > 0 ? 1 : dx < 0 ? 2 : 3;
}

export class GameScene implements Scene {
  private readonly world: World;
  private readonly changed: () => void;
  private readonly cam = new Camera();
  private readonly ground: ChunkLayer;
  /** The ground close in (where it isn't chunked), cached as one image; see groundVersion. */
  private readonly groundLayer = new WorldLayer({ tile: TILE, cols: MAP, rows: MAP, background: "0" });
  /** Counts changes to the ground's look (land, foundations, era), so its layer knows to repaint. */
  private groundVersion = 0;
  /** Loose items that hold still, cached as one image over the ground (see itemsKey). */
  private readonly itemsLayer = new WorldLayer({ tile: TILE, cols: MAP, rows: MAP, probe: "items_layer" });
  /** How far the fingers spread since the pinch began or last stepped a level (see PINCH_STEP). */
  private spread = 1;
  /** Wheel steps summed until they make a whole zoom step. */
  private wheelSum = 0;
  /** Tiles (y · MAP + x) whose item is drawn live this frame: lifted, or in an effect. */
  private readonly liveTiles = new Set<number>();
  private readonly terrain: Terrain;
  private readonly ambient: Ambient;
  /** Seconds on a clock that keeps running while the loop sleeps. */
  private readonly clock: () => number;
  private painter: WorldPainter | null = null;
  private acc = 0;
  /** What the last wakeIn() waits for, and what the world waits for (filled by quietTicks); for the power log. */
  private wakeFor = "none";
  private readonly simWhy = { source: "none" };
  /** The camera at the last drawn frame and what that frame showed, for the power log's repaint split (see paintKind). */
  private paintedCam = { x: NaN, y: NaN, zoom: NaN };
  /** The grid's fade at the last drawn frame, to tell frames that faded it (see paintKind). */
  private paintedGrid = 0;
  private lastPaintKind = "other";
  private hold: Hold | null = null;
  /** What the player selected: a structure itself, or the item on a tile; see `selected`. */
  private sel: Selection | null = null;
  private plot: { px: number; py: number } | null = null;
  /** What taps on the land lay, until Done (from the build drawer's foundation or belt card): a foundation, or belts or poles (see layAt); "place": the next tap is where the selected arm puts things (see aim). */
  private laying: "foundation" | "belt" | "place" | "mark" | "stamp" | null = null;
  /** While marking a section to copy ("mark"): the corner tapped first, if by taps. */
  private markFrom: At | null = null;
  /** The section copied ("stamp"), and where its top left would go: tapped or dragged there, bought with the panel's button. */
  private section: Section | null = null;
  private stampAt: At | null = null;
  /** The outline selected (see World.outlines). */
  private outline: At | null = null;
  /** The heading the next belt laid faces: the last one placed or turned (see DIR_DX). */
  private beltDir = 1;
  /** The belt kind being laid (a belt or a divider), picked in the build drawer; -1 for the newest belt. */
  private layKind = -1;
  /** The belt laid last while laying, which turns to meet the next one laid beside it (see layAt); null after a turn. */
  private lastLaid: At | null = null;
  /**
   * Per tile, the heading an item went onto the belt there (see DIR_DX),
   * so what it carries comes in from where it came from; -1 where that is
   * not known (see beltEntry). Only for drawing: not saved.
   */
  private readonly beltIn = new Int8Array(MAP * MAP).fill(-1);
  private buttons: Hit[] = [];
  /** A press on one of `buttons`, which fires on letting go. */
  private readonly button = new ButtonPress<Hit>();
  /** A short message over the bottom of the screen, above everything; it stays `time` more seconds, then slides away. */
  private toast: { text: string; time: number } | null = null;
  private readonly toastReveal = new Reveal();
  /** What the info panel was last about, so it can slide away showing it; and its sliding. */
  private panelFor: PanelSubject | null = null;
  private readonly panelReveal = new Reveal();
  /** Height of the info bar last drawn, how far it slides to leave. */
  private panelH = 0;
  private readonly fx = new Effects();
  /** Currency icons flying from a sale to the counter, in logical pixels, each in the currency (era index) it brings. */
  private coins: { x: number; y: number; t: number; era: number }[] = [];
  /** Seconds the currency counter stays highlighted after a gain. */
  private counterFlash = 0;
  /** Amounts paid, shown as "+n" under the counter once their coins arrive (`t` counts up from minus the flight time). */
  private gains: { era: number; amount: number; t: number }[] = [];
  /** Top items drawn last frame: they twinkle now and then while the game is in use (see drawTwinkles). */
  private readonly twinklers: At[] = [];
  /** Whether a spawner not tapped yet was drawn last frame: they pulse while the game is in use (see drawGlow). */
  private glowing = false;
  /** Bobbing items drawn last frame: each hops, breathes or wobbles now and then while the game is in use (see bobStep). */
  private readonly bobbers: At[] = [];
  /** Which tiles bob and on which beat (see newBobRound), and when this round began. */
  private bobRound = 0;
  private bobSince = -Infinity;
  /** Rounds started by time alone (see reshuffleDue), for the perf figures, and whether one is asked for. */
  private bobReshuffles = 0;
  private reshuffling = false;
  /** Whether items bob this frame: close in, where still items come from the items layer, and not turned off. */
  private bobbing = false;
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
    (era) => this.apply(buyHint(this.world, era)),
    (s) => this.info.show(s),
  );
  private readonly drawer = new BuildDrawer();
  /** The info card, over everything else. */
  private readonly info = new InfoCard();
  /** Everything that lies over the map, topmost first (see overlay.ts). */
  private readonly overlays: readonly Overlay[];
  /** The overlay that took the press in progress, which gets the rest of it. */
  private pressed: Overlay | null = null;
  /** A new era opening, while its animation runs. */
  private eraChange: EraChange | null = null;
  /** The guide's card for a lesson just opened (see game/guide.ts), over everything. */
  private readonly lessonCard = new LessonCard({ show: (l) => this.point(l), click: () => audio.play("button") });
  /** Whether a lesson may have opened since the last look, and seconds until the next look (see GUIDE_EVERY). */
  private guideDue = true;
  private guideWait = 0;
  /** The lesson whose "Show me" was pressed, until the player uses what it is about; and where it points now. */
  private pointing: Lesson | null = null;
  private pointer: Pointer | null = null;
  /** Whether the pointer's tiles may have moved since it was worked out. */
  private pointerStale = false;
  /** The camera gliding to what a lesson points at: from, to (world pixels), and how far along (0 to 1). */
  private glide: { fx: number; fy: number; tx: number; ty: number; k: number } | null = null;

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
    this.menu = new Menu({ ...actions, click: () => audio.play("button"), say: (text) => this.say(text) }, () => money(this.world.currencies, true), {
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
      // Plain wild grass, where a chunk shows before anything of it is baked.
      placeholder: colour(":"),
    });
    this.cam.overhang = OVERHANG;
    this.openLand();
    this.cam.x = (MAP / 2) * TILE;
    this.cam.y = (MAP / 2) * TILE;
    this.cam.minZoom = ZOOM_LEVELS[0]!;
    this.cam.maxZoom = ZOOM_LEVELS[ZOOM_LEVELS.length - 1]!;
    this.overlays = [this.lessonCard, this.info, this.menu, this.journal, this.drawer];
  }

  /**
   * The tile of what is selected: the item's tile, or the structure's
   * top-left; null when nothing is, or what was selected has gone (sold,
   * merged, taken by a machine), which also ends the selection.
   */
  private get selected(): At | null {
    const s = this.sel;
    if (!s) return null;
    const at = this.whereIs(s);
    if (!at) this.sel = null;
    return at;
  }

  /** Where a selection's thing is now, or null when it is gone. */
  private whereIs(s: Selection): At | null {
    const w = this.world;
    if (s.kind === "item") return w.itemAt(s.at.x, s.at.y) === s.item ? s.at : null;
    return w.structureAt(s.thing.x, s.thing.y) === s.thing ? { x: s.thing.x, y: s.thing.y } : null;
  }

  /** What the info panel shows now: the selection, else the land on offer; nothing while the build drawer is open. */
  private panelSubject(): PanelSubject | null {
    if (this.laying === "stamp" && this.stampAt && !this.drawer.open) return { kind: "stamp" };
    if (this.drawer.open || this.laying) return null;
    if (this.sel && this.selected) return { kind: "selection", sel: this.sel };
    if (this.outline) return { kind: "outline", ...this.outline };
    return this.plot ? { kind: "plot", ...this.plot } : null;
  }

  /** Selects what is on a tile (nothing for an empty one), or clears the selection with null. */
  private set selected(at: At | null) {
    const w = this.world;
    const thing = at ? w.structureAt(at.x, at.y) : null;
    if (at) this.outline = null;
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
    // The closest level that shows the start land whole, clear of the edge-gesture strips (back
    // gestures left and right, home at the bottom) and the top bar. The land sits in the middle of
    // the screen, so it needs the same room above and below; the bottom buttons only take the corners.
    const land = START * PLOT * TILE;
    const s = fit.scale;
    const band = Math.max(TOP + 4, EDGE) * s;
    this.cam.zoom = fitLevel(land, land, fit.deviceW, fit.deviceH, EDGE * s, band, band);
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
    this.updateGuide(dt);
    // Nothing left to build, or an era change under way before its flash: the drawer shuts.
    if (this.drawer.open && ((this.eraChange && !this.eraChange.switched) || BuildDrawer.entries(this.world).length === 0)) this.drawer.open = false;
    this.checkLongPress();
    this.updateNudge(dt);
    if (this.toast) this.toast.time -= dt;
    this.toastReveal.follow(!!this.toast && this.toast.time > 0, dt);
    if (this.toast && !this.toastReveal.visible) this.toast = null;
    const subject = this.panelSubject();
    if (subject) this.panelFor = subject;
    this.panelReveal.follow(!!subject, dt);
    this.fx.update(dt);
    for (const o of this.overlays) o.update(dt);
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
    for (const g of this.gains) g.t += dt;
    this.gains = this.gains.filter((g) => g.t < GAIN_TIME);
    const fade = dt / GRID_FADE;
    this.gridFade = this.lifted() ? Math.min(1, this.gridFade + fade) : Math.max(0, this.gridFade - fade);
  }

  /** The time the loop slept still has to be simulated: the world keeps going while the game is open. */
  resumed(seconds: number): void {
    this.acc += seconds;
    // Effects out of sight let the loop sleep (see busyReason); they played on meanwhile.
    this.fx.skip(seconds);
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
      // What the world does plays as its effects, which may run at the ambient frame rate (see busyReason).
      this.fx.byWorld = true;
      try {
        for (const e of step(w)) this.apply(e);
      } finally {
        this.fx.byWorld = false;
      }
      due--;
      steps++;
    }
    this.acc += due * TICK;
    return true;
  }

  animating(): boolean {
    return this.busyReason() !== null;
  }

  /** What keeps the loop awake (for the power log), or null when it may sleep. */
  busyReason(): string | null {
    // Still catching up after a sleep.
    if (this.acc >= TICK) return "catch_up";
    // A list gliding after a flick, or a menu or the drawer coming in or going out.
    // Toasts show over everything, a modal overlay too.
    if (this.overlays.some((o) => o.busy)) return "menus";
    if (this.toast || this.toastReveal.busy) return "toast";
    if (this.modal()) return null;
    if (this.eraChange) return "era_change";
    // Machines and spawners don't keep the loop awake: wakeIn() wakes it when they next change something.
    if (this.hold) return "finger";
    if (this.nudge !== 0 || this.glide || this.gridFade > 0 || this.panelReveal.busy) return "ui_motion";
    // Effects out of sight don't count; the world's (machines, belts) count as ambient motion below.
    const fx = this.fx.busyIn(this.cam.visible());
    if (fx === "player" || this.coins.length > 0 || this.gains.length > 0 || this.counterFlash > 0) return "effects";
    if (scaleFor(this.cam.zoom) <= MAX_CHUNK_SCALE && this.ground.busy()) return "ground_bake";
    if (fx === "world") return "factory";
    // Ambient motion last: while only it moves, the host may run fewer frames (see main.ts).
    if (this.ambient.busy(this.clock())) return "animals";
    if (this.twinkleState(this.clock()).busy) return "twinkle";
    if (this.glowState(this.clock()).busy) return "glow";
    return null;
  }

  /** Ends every menu's coming in or going out at once (for tests and screenshots, which draw without time passing). */
  settle(): void {
    for (const o of this.overlays) o.reveal.settle(o.open);
    this.toastReveal.settle(!!this.toast && this.toast.time > 0);
    const subject = this.panelSubject();
    if (subject) this.panelFor = subject;
    this.panelReveal.settle(!!subject);
  }

  /** A finger resting on anything (an item or a structure) long enough selects it, showing its panel, whatever a tap on it would do. */
  private checkLongPress(): void {
    const h = this.hold;
    if (!h || h.kind === "pan" || h.moved || h.long || this.clock() - h.since < LONG_PRESS) return;
    if (this.world.cell(h.from.x, h.from.y) === 0) return;
    h.long = true;
    this.select(h.from);
  }

  /** Selects what is on a tile (null: nothing), shutting the drawer and any land offer; with a click. */
  private select(at: At | null): void {
    this.drawer.open = false;
    this.plot = null;
    this.selected = at;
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
      this.openLand();
      this.ground.invalidateAll();
      this.groundVersion++;
      audio.setTheme(eraTheme(id));
      audio.play("spawner");
      const to = this.framing(ec);
      if (to) ec.glideTo({ x: this.cam.x, y: this.cam.y }, to);
    }
    const glide = ec.camera();
    if (glide) {
      this.cam.x = glide.x;
      this.cam.y = glide.y;
      this.cam.pan(0, 0);
    }
    while (ec.shown < ec.spawners.length && !ec.hidden(ec.shown)) {
      const at = ec.spawners[ec.shown++]!;
      this.mark(at, "big");
      audio.play("spawn");
    }
    if (ec.done) this.eraChange = null;
  }

  /**
   * Where the camera should look so the new era's spawners show on the
   * part of the screen nothing covers (below the top bar, beside the info
   * panel and the zoom buttons), with the goal too if they fit together;
   * null when they show already. It moves as little as it can; spawners
   * too far apart to fit are centred.
   */
  private framing(ec: EraChange): { x: number; y: number } | null {
    const f = this.fit;
    if (!f || ec.spawners.length === 0) return null;
    const cam = this.cam;
    const panel = this.panelSubject() !== null;
    const wide = f.width > f.height;
    // The free part of the screen, in world pixels at this zoom, a tile in from its edges.
    const u = f.scale / cam.zoom;
    const left = cam.toWorldX(0) + ((panel && wide ? COLUMN_W : 0) * u) + TILE;
    const right = cam.toWorldX(cam.viewW) - FAB * 1.5 * u - TILE;
    const top = cam.toWorldY(0) + TOP * u + TILE;
    const bottom = cam.toWorldY(cam.viewH) - (panel && !wide ? PANEL_H : 0) * u - TILE;
    const box = (tiles: readonly At[]) => ({
      x0: Math.min(...tiles.map((t) => t.x)) * TILE,
      y0: Math.min(...tiles.map((t) => t.y)) * TILE,
      x1: (Math.max(...tiles.map((t) => t.x)) + 1) * TILE,
      y1: (Math.max(...tiles.map((t) => t.y)) + 1) * TILE,
    });
    const fits = (b: ReturnType<typeof box>) => b.x1 - b.x0 <= right - left && b.y1 - b.y0 <= bottom - top;
    const both = box([...ec.spawners, ec.at]);
    const b = fits(both) ? both : box(ec.spawners);
    // Per axis: the least shift that brings the box inside, or its centre onto the free part's when it can't fit.
    const shift = (lo: number, hi: number, from: number, to: number) => (hi - lo > to - from ? (lo + hi) / 2 - (from + to) / 2 : lo < from ? lo - from : hi > to ? hi - to : 0);
    const dx = shift(b.x0, b.x1, left, right);
    const dy = shift(b.y0, b.y1, top, bottom);
    if (dx === 0 && dy === 0) return null;
    // Kept on the map as the camera keeps itself.
    const x = cam.x;
    const y = cam.y;
    cam.x += dx;
    cam.y += dy;
    cam.pan(0, 0);
    const to = { x: cam.x, y: cam.y };
    cam.x = x;
    cam.y = y;
    return Math.abs(to.x - x) < 1 && Math.abs(to.y - y) < 1 ? null : to;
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
    const now = this.clock();
    let sim = Math.max(0, this.simWake() * TICK - this.acc);
    this.wakeFor = this.simWhy.source;
    // Onto the next whole beat, a hair late so its ticks are due (see SIM_BEAT).
    if (Number.isFinite(sim) && !SMOOTH.has(this.wakeFor)) sim = Math.ceil((now + sim) / SIM_BEAT - 1e-6) * SIM_BEAT - now + 0.001;
    if (this.modal()) return sim;
    let next = sim;
    const sooner = (s: number, what: string) => {
      if (s < next) {
        next = s;
        this.wakeFor = what;
      }
    };
    sooner(this.ambient.nextIn(now), "animals");
    sooner(this.twinkleState(now).next, "twinkle");
    sooner(this.glowState(now).next, "glow");
    sooner(this.bobNext(now), "bob");
    return next;
  }

  /** What the last wakeIn() waits for: an ambient motion, or what the world does next (see quietTicks, simWake). */
  wakeSource(): string {
    return this.wakeFor;
  }

  /**
   * Ticks until the world changes (see quietTicks) or a running machine's
   * bar on the map grows by a pixel. The selected machine's panel shows a
   * finer bar, so while it runs that is every tick.
   */
  private simWake(): number {
    const w = this.world;
    const why = this.simWhy;
    let next = quietTicks(w, why);
    const selected = this.selected ? w.machineAt(this.selected.x, this.selected.y) : -1;
    for (let i = 0; i < w.machines.length && next > 1; i++) {
      const m = w.machines[i]!;
      const kind = w.cat.machines[m.kind]!;
      const ticks = w.work(m);
      // What a belt carries moves about a world pixel a tick.
      if (kind.belt && ((m.load >= 0 && m.progress < ticks) || (m.cross && m.cross.load >= 0 && m.cross.progress < ticks))) {
        next = 1;
        why.source = "belt_load";
      }
      if (kind.store > 0 || (m.output < 0 && (kind.arm === 0 || m.load < 0)) || m.progress < 0 || m.progress >= ticks) continue;
      const bar = i === selected ? 1 : nextBarStep(m.progress, ticks, MACHINE_BAR) - m.progress;
      if (bar < next) {
        next = bar;
        why.source = i === selected ? "panel_bar" : "bar";
      }
    }
    return next;
  }

  // ---- input ----

  private tileAt(p: PointerAt): At {
    return { x: Math.floor(this.cam.toWorldX(p.dx) / TILE), y: Math.floor(this.cam.toWorldY(p.dy) / TILE) };
  }

  /** World point at the centre of a lifted item: right under the finger or mouse. */
  private heldCentre(p: PointerAt): { x: number; y: number } {
    return { x: this.cam.toWorldX(p.dx), y: this.cam.toWorldY(p.dy) };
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

  /** Whether a modal overlay is open, so the map takes no input. */
  private modal(): boolean {
    return this.overlays.some((o) => o.open && o.modal);
  }

  pointerDown(p: PointerAt): boolean {
    // A finger on the screen takes the camera over from a slide in progress.
    this.nudge = 0;
    this.glide = null;
    this.eraChange?.stopGlide();
    this.pressed = this.overlays.find((o) => o.open && o.pointerDown(p)) ?? null;
    if (this.pressed) return true;
    if (this.button.press(this.buttons, p)) return true;
    if (this.panelBox && inside(this.panelBox, p)) return true;
    const at = this.tileAt(p);
    const w = this.world;
    this.ambient.touch(this.clock());
    this.ambient.startle(this.cam.toWorldX(p.dx), this.cam.toWorldY(p.dy), this.clock());
    const since = this.clock();
    // While laying, a press is a tap on the ground or a pan: nothing is lifted.
    if (this.laying) this.hold = { kind: "pan", start: p, at: p, moved: false, since };
    else if (w.itemAt(at.x, at.y) >= 0) this.hold = { kind: "item", from: at, start: p, at: p, moved: false, since };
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
    if (this.pressed) return this.pressed.pointerMove(p);
    let h = this.hold;
    if (!h) return;
    if (!h.moved && beyondTap(h.start, p)) {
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
    // A finger never pans (two fingers do); a mouse dragging empty ground does, having no second finger.
    // Marking a section is a drag too, and a finger drags a copy about.
    if (h.kind === "pan" && h.moved && this.laying === "stamp" && !h.start.mouse) this.putStamp(this.tileAt(p));
    else if (h.kind === "pan" && h.moved && h.start.mouse && this.laying !== "mark") this.cam.pan(p.dx - h.at.dx, p.dy - h.at.dy);
    h.at = p;
  }

  pointerUp(p: PointerAt): void {
    const pressed = this.pressed;
    this.pressed = null;
    if (pressed) return pressed.pointerUp(p);
    if (this.button.pressing) {
      const b = this.button.release(p);
      if (b) {
        audio.play("button");
        b.run();
      }
      return;
    }
    const h = this.hold;
    this.hold = null;
    if (!h) return;
    const w = this.world;
    const held = Math.round((this.clock() - h.since) * 1000);
    if (!h.moved) {
      // A tap: on anything with an action of its own (a spawner drops an item, a container gives one back), that;
      // on anything else, select it, or unselect it when it already is. A long press has already selected it.
      if (h.kind !== "pan") {
        if (h.long) return;
        this.drawer.open = false;
        this.plot = null;
        if (tappable(w, h.from)) return this.apply(tap(w, h.from), held);
        return this.select(this.isSelected(h.from) ? null : h.from);
      }
      const at = this.tileAt(p);
      if (this.laying) return this.layAt(at, held);
      this.drawer.open = false;
      const outlined = this.outline;
      this.outline = null;
      const offered = this.plot;
      this.plot = null;
      this.selected = null;
      if (w.outlineAt(at.x, at.y)) {
        this.outline = outlined && this.same(outlined, at) ? null : at;
        return;
      }
      const px = Math.floor(at.x / PLOT);
      const py = Math.floor(at.y / PLOT);
      // Tapping the land on offer again closes the offer, like tapping a selected item.
      const again = !!offered && offered.px === px && offered.py === py;
      if (!again && !w.owned(at.x, at.y) && canBuyPlot(w, px, py)) this.plot = { px, py };
      // Land of an era not reached yet, beside the player's: say when it opens.
      else if (!w.owned(at.x, at.y) && w.inMap(at.x, at.y) && plotNextToLand(w, px, py) && !plotOpen(w, px, py)) this.say(t("This land opens in the next era"));
      return;
    }
    if (h.kind === "pan") {
      if (this.laying === "mark") this.copyArea(this.tileAt(h.start), this.tileAt(p));
      return;
    }
    const sell = this.overSell(p);
    const to = this.dropAt(p);
    // Put back where it was: nothing happened.
    if (!sell && to.x === h.from.x && to.y === h.from.y) return;
    const e = sell ? (this.apartAt(h.from) ? takeApart(w, h.from) : sellAt(w, h.from)) : drag(w, h.from, to);
    // It can't go there: back home it slides, from where it was let go (a refusal says why).
    if (e.kind === "none" || e.kind === "refused") {
      this.slideHome(h.from, p);
      if (e.kind === "none") audio.play("error");
    }
    // Where the lifted thing was let go, so what it goes into takes it from there.
    this.released = this.heldCorner(p);
    this.apply(e, held);
    this.released = undefined;
  }

  /** A lifted thing that stays where it was slides back there from where pointer `p` let it go. */
  private slideHome(from: At, p: PointerAt): void {
    const w = this.world;
    const c = this.heldCorner(p);
    this.fx.slide(w.structure(from.x, from.y) ? null : w.itemAt(from.x, from.y), { x: c.x / TILE, y: c.y / TILE }, from, SLIDE_HOME);
  }

  /** World pixels of the top-left of a tile-sized item whose middle is where a lifted item is drawn at pointer `p`. */
  private heldCorner(p: PointerAt): { x: number; y: number } {
    const c = this.heldCentre(p);
    return { x: c.x - TILE / 2, y: c.y - TILE / 2 };
  }

  /** A machine's tile. */
  private machineTile(index: number): At {
    const m = this.world.machines[index]!;
    return { x: m.x, y: m.y };
  }

  pointerCancel(): void {
    this.hold = null;
    this.pressed?.pointerCancel();
    this.pressed = null;
    this.button.cancel();
  }

  /**
   * A back press (on Android also the edge swipe) shuts what is open, topmost
   * first: menu page, journal, build drawer, then a selection or land
   * on offer. With nothing open it says that one more back leaves the game.
   */
  back(): boolean {
    this.hold = null;
    this.pressed?.pointerCancel();
    this.pressed = null;
    if (this.overlays.some((o) => o.back())) {
      // The topmost open one shut, or went up a page.
    } else if (this.laying) {
      this.laying = null;
    } else if (this.selected || this.plot || this.outline) {
      this.outline = null;
      this.selected = null;
      this.plot = null;
    } else {
      this.say(t("Back again to leave"));
      return false;
    }
    audio.play("button");
    return true;
  }

  /**
   * A tap while laying: on the player's land it lays the current foundation,
   * or takes it off where it lies already. Laying belts, it places one on a
   * free tile facing the way the last one did, or turns the belt tapped
   * (laying bridges, it puts one over it). A belt laid beside the last one laid (not behind it) faces on from it,
   * and the last one turns to hand onto it, so a line bends where the
   * player taps. Poles have no heading, and leave belts tapped alone.
   */
  private layAt(at: At, held: number): void {
    const w = this.world;
    if (this.laying === "place") return this.aim(at, held);
    if (this.laying === "stamp") return this.putStamp(at);
    if (this.laying === "mark") {
      // By taps: one corner, then the other.
      if (this.markFrom) return this.copyArea(this.markFrom, at);
      this.markFrom = at;
      return;
    }
    if (!w.owned(at.x, at.y)) return;
    if (this.laying === "belt") {
      const index = w.machineAt(at.x, at.y);
      const pole = w.cat.machines[this.beltKind()]!.pole;
      if (!pole && index >= 0 && w.cat.machines[w.machines[index]!.kind]!.belt) {
        if (w.cat.machines[this.beltKind()]!.cross) {
          // A bridge goes over a belt already there, for another to cross it.
          this.apply(bridgeOver(w, this.beltKind(), at), held);
          this.selected = null;
          return;
        }
        const e = turnBelt(w, at);
        if (e.kind === "turned") this.beltDir = e.dir;
        this.lastLaid = null;
        return this.apply(e, held);
      }
      if (!w.free(at.x, at.y)) return;
      const e = build(w, this.beltKind(), at);
      if (e.kind === "built") {
        const step = this.layStep(at);
        if (step >= 0) {
          w.machines[w.machineAt(this.lastLaid!.x, this.lastLaid!.y)]!.dir = step;
          this.beltDir = step;
        }
        if (!pole) w.machines[e.machine]!.dir = this.beltDir;
        this.lastLaid = at;
      }
      this.apply(e, held);
      // Laying goes on: the belt stays unselected.
      if (e.kind === "built") this.selected = null;
      return;
    }
    const floor = foundationEra(w);
    this.apply(w.groundAt(at.x, at.y) >= floor ? removeFoundation(w, at) : layFoundation(w, at), held);
  }

  /** Copies what stands between two corners; with nothing there, marking goes on. */
  private copyArea(from: At, to: At): void {
    this.markFrom = null;
    this.section = copySection(this.world, sectionArea(from, to));
    if (!this.section) {
      audio.play("error");
      return this.say(t("Nothing to copy there"));
    }
    audio.play("pick");
    this.stampAt = null;
    this.laying = "stamp";
  }

  /** Shows the copy with its middle on a tile. */
  private putStamp(at: At): void {
    const s = this.section;
    if (s) this.stampAt = { x: at.x - Math.floor(s.w / 2), y: at.y - Math.floor(s.h / 2) };
  }

  /** A tap while choosing where the selected arm puts things: there, if it reaches; elsewhere it says why not and choosing goes on. */
  private aim(at: At, held: number): void {
    const w = this.world;
    const arm = this.selected;
    const e: GameEvent = arm ? aimArm(w, arm, at) : { kind: "none" };
    if (e.kind === "none" && arm && w.machineAt(arm.x, arm.y) >= 0) {
      audio.play("error");
      return this.say(w.cat.machines[w.machines[w.machineAt(arm.x, arm.y)]!.kind]!.far ? t("Tap your land") : t("Tap your land in its reach"));
    }
    this.laying = null;
    this.apply(e, held);
  }

  /**
   * The heading from the belt laid last to `at`, where a belt is laid next,
   * if `at` is beside it but not behind it; -1 otherwise, and for
   * dividers, bridges and poles, which keep their own look. An air tube's
   * second end may be anywhere in line with its first, up to its length off.
   */
  private layStep(at: At): number {
    const w = this.world;
    const laid = w.cat.machines[this.beltKind()]!;
    if (!this.lastLaid || laid.split || laid.cross || laid.pole) return -1;
    const index = w.machineAt(this.lastLaid.x, this.lastLaid.y);
    if (index < 0) return -1;
    const prev = w.machines[index]!;
    const k = w.cat.machines[prev.kind]!;
    if (!k.belt || k.split || k.cross) return -1;
    if (laid.tube > 0) {
      // Only an end that has no other yet turns to the next one.
      if (prev.kind !== this.beltKind() || tubeExit(w, prev) || tubeTo(w, prev) >= 0) return -1;
      const dx = at.x - prev.x;
      const dy = at.y - prev.y;
      if ((dx !== 0 && dy !== 0) || Math.abs(dx + dy) > laid.tube) return -1;
      return headingOf(Math.sign(dx), Math.sign(dy));
    }
    for (let d = 0; d < 4; d++) {
      if (prev.x + DIR_DX[d]! !== at.x || prev.y + DIR_DY[d]! !== at.y) continue;
      return DIR_DX[d] === -DIR_DX[prev.dir]! && DIR_DY[d] === -DIR_DY[prev.dir]! ? -1 : d;
    }
    return -1;
  }

  /** The belt kind laid: the one picked in the build drawer, else the newest plain belt of the eras reached. */
  private beltKind(): number {
    if (this.layKind >= 0) return this.layKind;
    const cat = this.world.cat;
    let kind = -1;
    cat.machines.forEach((m, i) => {
      if (m.belt && !m.split && !m.cross && m.tube === 0 && m.era <= this.world.era) kind = i;
    });
    return kind;
  }

  /**
   * Buys a structure from the build drawer: it goes on the free land
   * nearest the middle of the screen, the drawer shuts and the new
   * structure is selected, so the player can drag it where they want it.
   */
  private buy(entry: BuildEntry): void {
    if (entry.type === "copy") {
      this.drawer.open = false;
      this.selected = this.plot = this.outline = null;
      this.laying = "mark";
      this.markFrom = this.section = this.stampAt = null;
      return;
    }
    const k = entry.type === "machine" ? this.world.cat.machines[entry.kind]! : null;
    const belt = k !== null && (k.belt || k.pole);
    if (entry.type === "foundation" || belt) {
      // Laying starts: taps on the land lay it, until Done.
      this.drawer.open = false;
      this.selected = null;
      this.plot = null;
      this.laying = belt ? "belt" : "foundation";
      this.layKind = belt && entry.type === "machine" ? entry.kind : -1;
      this.lastLaid = null;
      return;
    }
    const e = buyNear(this.world, entry.kind, { x: this.cam.x / TILE, y: this.cam.y / TILE });
    if (e.kind !== "refused") this.drawer.open = false;
    this.apply(e);
  }

  /** What the player is told when something is refused. */
  private why(r: Reason): string {
    const w = this.world;
    switch (r.why) {
      case "empty":
        return r.refills ? t("Empty: it refills over time") : t("Empty");
      case "full":
        return t("No free tile next to it");
      case "alone":
        return t("Buy the land next to it first");
      case "locked":
        return r.apart ? t("Unlock it to take it apart") : t("Unlock it to sell it");
      case "taken":
        return t("Needs free land");
      case "noRoom":
        return t("No free tile left");
      case "foundation":
        return t("Lay {foundation} first", { foundation: tr(w.cat.eras[r.era]!.foundation!.name) });
      case "standing":
        return t("Move the machine off first");
      case "set":
        return t("It is made for an item already");
      case "levelled":
        return t("Only a level 0 one grows into something new");
      case "later":
        return t("Opens in a later era");
      case "short": {
        const s = r.short;
        if ("era" in s) return t("Not enough {currency}", { currency: tr(w.cat.eras[s.era]!.currency) });
        const name = tr(w.cat.name[s.item.item]!);
        return t("Needs {item}", { item: s.item.count > 1 ? `${s.item.count}x ${name}` : name });
      }
    }
  }

  pinchStart(): void {
    this.spread = 1;
  }

  /** Two fingers pan the map; spreading or closing them far enough steps one zoom level, about the fingers (unless pinch to zoom is off). */
  pinch(cx: number, cy: number, ratio: number, panX: number, panY: number): void {
    this.ambient.touch(this.clock());
    this.eraChange?.stopGlide();
    if (this.modal()) return;
    this.cam.pan(panX, panY);
    if (!pinchZoomSetting.get()) return;
    this.spread *= ratio;
    if (this.spread >= PINCH_STEP || this.spread <= 1 / PINCH_STEP) {
      this.zoomStep(this.spread > 1 ? 1 : -1, cx, cy);
      this.spread = 1;
    }
  }

  /** The wheel steps zoom levels: a notch, or a trackpad's small deltas summed up to one. */
  wheel(cx: number, cy: number, steps: number): void {
    this.ambient.touch(this.clock());
    this.eraChange?.stopGlide();
    const s = this.lastScale;
    if (this.overlays.some((o) => o.open && o.wheel(cx / s, cy / s, steps))) return;
    this.wheelSum += steps;
    if (Math.abs(this.wheelSum) >= 1) {
      this.zoomStep(this.wheelSum > 0 ? -1 : 1, cx, cy);
      this.wheelSum = 0;
    }
  }

  /** Zooms one level in (1) or out (-1) about a device-pixel point (the screen's middle if none). */
  private zoomStep(dir: number, cx = this.cam.viewW / 2, cy = this.cam.viewH / 2): void {
    this.cam.zoomTo(stepLevel(this.cam.zoom, dir), cx, cy);
  }

  /** Whether a lifted thing at pointer `p` is over the sell spot: the finger or the lifted thing itself. */
  private overSell(p: PointerAt): boolean {
    const s = this.sellSpot;
    if (!s) return false;
    const c = this.heldCentre(p);
    const scale = this.lastScale;
    return inside(s, p) || inside(s, { x: this.cam.toScreenX(c.x) / scale, y: this.cam.toScreenY(c.y) / scale });
  }

  /**
   * On a wide screen the info panel is a column down the left edge. When a
   * new selection would sit under it, the camera slides right just far
   * enough to show it.
   */
  private updateNudge(dt: number): void {
    const sel = this.selected;
    const f = this.fit;
    if (!sel || !f || f.width <= f.height) {
      this.nudge = 0;
      this.nudgedFor = sel;
      return;
    }
    if (!this.same(this.nudgedFor, sel)) {
      this.nudgedFor = sel;
      const want = (COLUMN_W + NUDGE_MARGIN) * f.scale;
      this.nudge = Math.max(0, want - this.cam.toScreenX(sel.x * TILE));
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
    const structureAt = (at: At) => ({ item: w.structure(at.x, at.y)?.key ?? "", level: -1 });
    switch (e.kind) {
      case "none":
        return;
      case "merge":
        this.record({ kind: e.recipe ? "recipe" : "merge", ...item(e.item), ...base });
        if (e.newEra) this.record({ kind: "era", item: cat.eras[w.era]!.id, level: -1, ...base });
        return;
      case "parted":
        return this.record({ kind: "sell", item: e.key, level: -1, ...base });
      case "leveled":
        return this.record({ kind: "upgrade", item: cat.structure({ type: e.type, kind: w.structureAt(e.to.x, e.to.y)!.kind }).key, level: e.level, ...base });
      case "targeted":
        return this.record({ kind: "build", item: cat.machines[w.machines[e.machine]!.kind]!.key, level: cat.level[e.item]!, ...base });
      case "assembled":
        this.record({ kind: "build", item: e.key, level: -1, ...base });
        if (e.newEra) this.record({ kind: "era", item: cat.eras[w.era]!.id, level: -1, ...base });
        return;
      case "spawn":
        return this.record({ kind: "spawn", ...item(e.item), ...base });
      case "refused":
        // Taps on an empty spawner or with no room around are counted; other refusals aren't play.
        // A spawner with none of the player's land around it counts as one with no free tile around.
        if ((e.reason.why === "empty" || e.reason.why === "full" || e.reason.why === "alone") && e.at) return this.record({ kind: e.reason.why === "empty" ? "empty" : "full", ...structureAt(e.at), ...base });
        return;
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
      case "ground":
        return this.record({ kind: e.era >= 0 ? "build" : "sell", item: `floor:${cat.eras[e.era >= 0 ? e.era : w.era]!.id}`, level: -1, ...base });
      case "fed":
        return this.record({ kind: "feed", ...item(e.item), ...base });
      case "built":
        return this.record({ kind: "build", item: cat.machines[w.machines[e.machine]!.kind]!.key, level: -1, ...base });
      case "hint":
        return this.record({ kind: "hint", item: e.recipe, level: -1, ...base });
      case "stored":
        return this.record({ kind: "store", ...item(e.item), ...base });
      case "taken":
        return this.record({ kind: "take", ...item(e.item), ...base });
      case "pulled":
      case "made":
      case "conveyed":
        return; // the machine's doing, not the player's
      case "locked":
      case "stamped":
        return this.record({ kind: "build", item: "copy", level: -1, ...base });
      case "erased":
      case "aimed":
        return; // changes nothing in play
    }
  }

  private apply(e: GameEvent, hold = 0): void {
    this.note(e, hold);
    this.guideSaw(e);
    if ("found" in e && e.found) this.journal.unseen = true;
    switch (e.kind) {
      case "none":
        return;
      case "locked":
        this.say(e.locked ? t("Locked in place") : t("Unlocked"));
        break;
      case "merge": {
        // A plan is a big find: it makes a better structure.
        const plan = this.world.cat.blueprint[e.item]!;
        const level = this.world.cat.level[e.item]!;
        const top = !plan && level >= LEVELS - 1;
        this.mark(e.to, top ? "top" : plan || e.found ? "big" : "merge", level);
        if (e.found && !plan) this.foundLabel(e.to, e.item, e.newItem);
        if (plan) {
          audio.play("spawner");
          const use = planUse(this.world.cat, e.item);
          if (e.found && use) this.say(use);
        }
        else if (top) audio.play("top");
        else if (e.found) audio.play("found");
        // Higher levels ring higher, up the pentatonic.
        else audio.play("merge", [0, 2, 4, 7, 9, 12, 14][level - 1] ?? 0);
        if (e.newEra) this.eraChange = new EraChange(this.world.era - 1, this.world.era, e.to, e.spawners);
        break;
      }
      case "parted":
        audio.play("pick");
        this.mark(e.at, "big");
        for (const p of e.items) if (!this.same(p.to, e.at)) this.fx.fly(p.item, e.at, p.to);
        if (e.copy) this.mark(e.copy, "big");
        for (const p of e.spilled) this.fx.fly(p.item, e.at, p.to);
        this.selected = this.world.structureAt(e.at.x, e.at.y) ? e.at : null;
        break;
      case "leveled":
        audio.play("top");
        this.levelBurst(e.to, e.level);
        this.selected = e.to;
        for (const p of e.spilled) this.fx.fly(p.item, e.to, p.to);
        break;
      case "targeted":
        // The item goes in for good: the machine makes it from now on.
        audio.play("spawner");
        this.fx.feed(e.item, e.from, this.machineTile(e.machine), this.released);
        this.mark(e.to, "big");
        this.selected = { x: this.world.machines[e.machine]!.x, y: this.world.machines[e.machine]!.y };
        // An arm needs a place too: the next tap says where.
        if (this.world.cat.machines[this.world.machines[e.machine]!.kind]!.arm > 0 && !this.world.machines[e.machine]!.to) this.laying = "place";
        break;
      case "stamped":
        audio.play("buy");
        for (const at of e.tiles) {
          this.mark(at, "small");
          this.groundChanged(at);
        }
        this.stampAt = null;
        break;
      case "erased":
        audio.play("pick");
        this.outline = null;
        break;
      case "aimed":
        audio.play("drop");
        this.mark(e.to, "small");
        break;
      case "assembled":
        // A structure made by merging is a big find, every time.
        audio.play("spawner");
        this.mark(e.to, "big");
        this.selected = e.to;
        // Made out of another structure: what that held comes out.
        for (const p of e.spilled) this.fx.fly(p.item, e.to, p.to);
        if (e.newEra) this.eraChange = new EraChange(this.world.era - 1, this.world.era, e.to, e.spawners);
        // Grown out of the last spawner of some drops: how to get them back.
        if (e.stopped.length > 0) {
          const cat = this.world.cat;
          const kind = this.world.spawners[e.index]!.kind;
          const old = cat.upgrades.find((u) => u.out.type === "spawner" && u.out.kind === kind)!.on;
          const items = e.stopped.map((i) => tr(cat.name[i]!)).join(", ");
          this.say(t("No spawner drops {items} now. Take the {spawner} apart to get the {old} back.", { items, spawner: tr(cat.spawners[kind]!.name), old: tr(cat.structure(old).name) }));
        }
        break;
      case "move":
      case "swap":
        audio.play(e.kind === "move" ? "drop" : "swap");
        if (e.kind === "swap" && e.later !== undefined) this.say(t("Opens in a later era"));
        if (e.kind === "swap") {
          for (const p of e.items) {
            const item = this.world.itemAt(p.to.x, p.to.y);
            this.fx.slide(item >= 0 ? item : null, p.from, p.to);
          }
        } else this.mark(e.to, "small");
        this.followItem(e.from, e.to, e.kind === "swap" ? e.items : []);
        break;
      case "spawn":
        audio.play("spawn");
        this.fx.tapSpawner(e.from);
        this.fx.fly(e.item, e.from, e.to);
        if (e.found) this.announceFind(e.to, e.item);
        break;
      case "refused":
        audio.play("error");
        this.say(this.why(e.reason));
        return;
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
        for (const to of e.items) this.mark(to, "small");
        this.payout(e.money, [{ x: (e.at.x + 0.5) * TILE, y: (e.at.y + 0.5) * TILE }], 4);
        break;
      }
      case "stored":
        audio.play("drop");
        this.fx.feed(e.item, e.from, e.to, this.released);
        this.mark(e.to, "small");
        break;
      case "taken":
        audio.play("spawn");
        this.fx.tapSpawner(e.from);
        this.fx.fly(e.item, e.from, e.to);
        break;
      case "hint":
        audio.play("buy");
        this.say(t("A new recipe is in the journal"));
        break;
      case "plot":
        audio.play("buy");
        // Sparkles over the middle of the new land.
        this.fx.sparkle({ x: (e.px + 0.5) * PLOT - 0.5, y: (e.py + 0.5) * PLOT - 0.5 }, MARKS.big.sparks, MARKS.big.count);
        this.plot = null;
        this.landChanged(e.px, e.py);
        break;
      case "ground":
        audio.play(e.era >= 0 ? "drop" : "pick");
        this.mark(e.at, "small");
        this.payout(e.money, [{ x: (e.at.x + 0.5) * TILE, y: (e.at.y + 0.5) * TILE }], 2);
        this.groundChanged(e.at);
        break;
      case "fed":
        audio.play("drop");
        this.fx.feed(e.item, e.from, this.machineTile(e.machine), this.released);
        this.mark(e.to, "small");
        break;
      case "pulled": {
        // Quiet, like "made", but for a new find. From a spawner it squashes as if tapped.
        if (this.world.spawnerAt(e.from.x, e.from.y) >= 0) this.fx.tapSpawner(e.from);
        if (e.found) this.announceFind(e.to, e.item);
        if (e.machine >= 0 && this.world.cat.machines[this.world.machines[e.machine]!.kind]!.belt) this.onBelt(e.from, e.to);
        if (e.machine < 0) {
          if (!this.same(e.from, e.to)) this.fx.fly(e.item, e.from, e.to); // else thrown away
          break;
        }
        this.fx.feed(e.item, e.from, this.machineTile(e.machine));
        break;
      }
      case "conveyed":
        // The belt draws what it carries; from a spawner, it squashes as if tapped.
        if (this.world.spawnerAt(e.from.x, e.from.y) >= 0) this.fx.tapSpawner(e.from);
        this.onBelt(e.from, e.to);
        break;
      case "made": {
        // Quiet: many machines would drown out the player's own merges. A new find is rare and says so wherever it went.
        if (e.into >= 0 && this.world.cat.machines[this.world.machines[e.into]!.kind]!.belt) this.onBelt(e.from, e.to);
        if (e.into >= 0) this.fx.feed(e.item, e.from, this.machineTile(e.into));
        else if (e.container >= 0) this.fx.feed(e.item, e.from, e.to);
        else this.fx.fly(e.item, e.from, e.to);
        if (e.found) this.announceFind(e.to, e.item);
        break;
      }
      case "built":
        audio.play("buy");
        this.mark(e.at, "big");
        this.selected = e.at;
        break;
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
    for (const era of eras) {
      // A sale while the last "+n" of its currency is still fresh adds to it.
      const last = this.gains.find((g) => g.era === era && g.t < 0.25);
      if (last) last.amount += money[era]!;
      else this.gains.push({ era, amount: money[era]!, t: -COIN_TIME });
    }
    const scale = this.lastScale;
    const one = spots.length === 1;
    for (let i = 0; i < n; i++) {
      const p = spots[Math.floor((i * spots.length) / n)]!;
      const x = this.cam.toScreenX(p.x) / scale + (one ? (i % 3) * 3 - 3 : 0);
      const y = this.cam.toScreenY(p.y) / scale - (one ? i * 2 : 0);
      this.coins.push({ x, y, t: -i * 0.06, era: eras[i % eras.length]! });
    }
  }

  /**
   * Names of new finds floating up over the map, in logical pixels: white
   * words on a dark rounded plate with a gold spark at each end, kept on
   * screen near the edges.
   */
  private drawLabels(gfx: Frame["gfx"]): void {
    const scale = this.lastScale;
    for (const l of this.fx.labels) {
      const q = this.fx.labelNow(l);
      const w = Math.min(gfx.width - 4, gfx.measureText(l.text) + 12);
      const cx = this.cam.toScreenX(l.x) / scale;
      const y = Math.round(this.cam.toScreenY(l.y) / scale - q.rise - 12);
      const x = Math.round(Math.max(2, Math.min(gfx.width - w - 2, cx - w / 2)));
      plate(gfx, x, y, w, q.alpha);
      gfx.rect(x + 2, y + 5, 1, 1, "A", q.alpha);
      gfx.rect(x + w - 3, y + 5, 1, 1, "A", q.alpha);
      gfx.rect(x + 2, y + 4, 1, 3, "z", q.alpha * 0.6);
      gfx.rect(x + w - 3, y + 4, 1, 3, "z", q.alpha * 0.6);
      gfx.text(l.text, x + 6, y + 2, { key: "6", alpha: q.alpha, width: w - 12 });
    }
  }

  /**
   * Every chain's top item on screen glints now and then: a small star
   * grows and fades over its top right, each on its own beat. Like the
   * animals, it stops RESTLESS seconds after the last touch, so an idle
   * game sleeps.
   */
  private drawTwinkles(p: WorldPainter, now: number): void {
    if (!animationSetting.get() || !this.ambient.restless(now)) return;
    for (const at of this.twinklers) {
      const k = twinkleAt(at, now);
      if (k < 0) continue;
      const arm = k < 0.3 || k > 0.7 ? 1 : 2;
      const x = at.x * TILE + 11;
      const y = at.y * TILE + 4;
      const a = Math.sin(k * Math.PI);
      p.rect(x - arm, y, arm * 2 + 1, 1, "B", a);
      p.rect(x, y - arm, 1, arm * 2 + 1, "B", a);
      p.rect(x, y, 1, 1, "*", a);
    }
  }

  /** Seconds until a bobbing item on screen next moves a pixel, whatever its motion (Infinity: none, or settled). */
  private bobNext(now: number): number {
    if (!this.bobbing || this.modal() || !this.ambient.restless(now)) return Infinity;
    let next = Infinity;
    for (const at of this.bobbers) {
      const motion = this.bobMotion(at.x, at.y);
      const time = motionTime(motion);
      const phase = this.bobPhaseNow(at, now);
      const steps = (motion === "wobble" ? WOBBLE_STEPS : BOB_STEPS)[this.bobHeightAt(at.x, at.y)]!;
      if (steps.length === 0) continue;
      let wait = BOB_EVERY - phase + steps[0]! * time;
      for (const k of steps) {
        if (k * time > phase) {
          wait = k * time - phase;
          break;
        }
      }
      next = Math.min(next, wait);
    }
    // A hair late, so the frame it wakes for shows the new pixel.
    return next + 0.001;
  }

  /**
   * Seconds since a bobbing item at `at` began its motion in this round. A
   * motion under way when the round began is left out (as if it had ended),
   * so an item that starts bobbing never pops up mid-hop or mid-breath.
   */
  private bobPhaseNow(at: At, now: number): number {
    const phase = bobPhase(at, now, this.bobRound);
    const time = motionTime(this.bobMotion(at.x, at.y));
    return now - phase < this.bobSince - 1e-6 && phase < time ? time : phase;
  }

  /** Signed pixels a still item on tile x, y is moved now, whatever its motion: a bobbing item under way while the game is in use, else 0. */
  private bobStep(x: number, y: number, now: number): number {
    if (!this.bobbing || this.modal() || !this.ambient.restless(now)) return 0;
    const motion = this.bobMotion(x, y);
    const time = motionTime(motion);
    const phase = this.bobPhaseNow({ x, y }, now);
    return phase >= time ? 0 : motionPixels(motion, phase / time, this.bobHeightAt(x, y));
  }

  /** Pixels a still item on tile x, y rises now: a hopping item in its hop, else 0. */
  private bobLift(x: number, y: number, now: number): number {
    return this.bobMotion(x, y) === "hop" ? this.bobStep(x, y, now) : 0;
  }

  /** Pixels a still item on tile x, y stands taller now: a breathing item in its breath, else 0. */
  private bobBreath(x: number, y: number, now: number): number {
    return this.bobMotion(x, y) === "breath" ? this.bobStep(x, y, now) : 0;
  }

  /** Pixels a still item on tile x, y sways right (left if below 0) now: a wobbling item in its wobble, else 0. */
  private bobSway(x: number, y: number, now: number): number {
    return this.bobMotion(x, y) === "wobble" ? this.bobStep(x, y, now) : 0;
  }

  /** Whole pixels the item on tile x, y moves at the height of its motion, by its level (see bobHeight). */
  private bobHeightAt(x: number, y: number): number {
    const c = this.world.cell(x, y);
    return c > 0 ? bobHeight(this.world.cat.level[c - 1]!) : 0;
  }

  /** How the item on tile x, y moves when it bobs in this round. */
  private bobMotion(x: number, y: number): Motion {
    return motionAt(x, y, this.bobRound);
  }

  /** Whether the item on tile x, y bobs in this round. */
  private bobs(x: number, y: number): boolean {
    return this.bobbing && bobsAt(x, y, this.bobRound);
  }

  /**
   * Whether other items should take their turn now, though nothing else
   * repaints the items layer: a round has begun and lasted BOB_EVERY, the game is in
   * use, and every item bobbing last frame is at rest, so none drops mid-hop.
   * No wake of its own: bobbing items wake the loop as they settle.
   */
  private reshuffleDue(now: number): boolean {
    if (experiments.noreshuffle || !this.bobbing || this.modal() || !this.ambient.restless(now) || this.bobSince === -Infinity || now - this.bobSince < BOB_EVERY) return false;
    for (const at of this.bobbers) if (this.bobStep(at.x, at.y, now) !== 0) return false;
    return true;
  }

  /** Other tiles bob from now on. Called just as the items layer repaints anyway, so its new image leaves out the new ones. */
  private newBobRound(): void {
    this.bobRound++;
    this.bobSince = this.clock();
    if (this.reshuffling) this.bobReshuffles++;
    this.reshuffling = false;
  }

  /** Whether the item on tile x, y is drawn live, not from the items layer: lifted, in an effect, or bobbing. */
  private drawnLive(x: number, y: number): boolean {
    return this.liveTiles.has(y * MAP + x) || this.bobs(x, y);
  }

  /** Whether a twinkle is showing, and seconds until the next one starts (Infinity: none, or settled). */
  private twinkleState(now: number): { busy: boolean; next: number } {
    if (this.modal() || !animationSetting.get() || !this.ambient.restless(now)) return { busy: false, next: Infinity };
    let next = Infinity;
    for (const at of this.twinklers) {
      if (twinkleAt(at, now) >= 0) return { busy: true, next: 0 };
      const phase = (now + hash2(at.x, at.y) * TWINKLE_EVERY) % TWINKLE_EVERY;
      next = Math.min(next, TWINKLE_EVERY - phase);
    }
    return { busy: false, next };
  }

  /** Whether an untapped spawner's pulse is showing, and seconds until the next one starts (Infinity: none, or settled). */
  private glowState(now: number): { busy: boolean; next: number } {
    if (!this.glowing || (this.modal() && !this.pointsInside()) || !animationSetting.get() || !this.ambient.restless(now)) return { busy: false, next: Infinity };
    return glowAt(now) >= 0 ? { busy: true, next: 0 } : { busy: false, next: GLOW_EVERY - (now % GLOW_EVERY) };
  }

  /** The era whose look and currency the bars show: during an era change, the old one until the flash. */
  private shownEra(): number {
    return this.eraChange ? this.eraChange.styleEra : this.world.era;
  }

  /** A selected item the player moved (or swapped) from `from` to `to` stays selected there; so does one pushed aside in a swap. */
  private followItem(from: At, to: At, pushed: readonly Shove[]): void {
    const s = this.sel;
    if (s?.kind !== "item") return;
    if (this.same(s.at, from)) s.at = to;
    else {
      const p = pushed.find((p) => this.same(s.at, p.from));
      if (p) s.at = p.to;
    }
  }

  /**
   * Marks something happening on a tile: it pops, and for more than a small
   * change flashes, rings and sparkles (see MARKS). `level` (of a merged
   * item) adds a few sparks and a wider ring the higher it is.
   */
  private mark(at: At, strength: keyof typeof MARKS, level = 0): void {
    const m = MARKS[strength];
    this.fx.pop(at, m.pop, m.wobble, m.flash);
    if (m.ring > 0) {
      this.fx.ring(at, 4, m.ring + level, m.ringKey);
      if (strength === "top" || strength === "big") this.fx.ring(at, 2, Math.round((m.ring + level) * 0.6), "*", 0.28, 0.08);
    }
    if (m.count > 0) this.fx.sparkle(at, m.sparks, m.count + level * 2, m.shape, strength === "top" ? 1.3 : 1);
  }

  /**
   * A structure going a level up: a pop, one gold ring after another, one
   * per level it has now, a shower of sparks and its new level floating up.
   */
  private levelBurst(at: At, level: number): void {
    this.fx.pop(at, 0.42, 0.26, 0.14);
    for (let i = 0; i < level; i++) this.fx.ring(at, 3, 12 + 4 * i, i % 2 === 0 ? "A" : "z", 0.32, 0.08 * i);
    this.fx.sparkle(at, "zA*", 10 + 3 * level, 2, 1.15);
    this.fx.label(at, t("Level {n}", { n: level }));
  }

  /** The name of a new find floats up from its tile; a merge that was only a new recipe says so. */
  private foundLabel(at: At, item: number, newItem = true): void {
    this.fx.label(at, newItem ? t("New: {item}", { item: tr(this.world.cat.name[item]!) }) : t("New recipe"));
  }

  /**
   * A new item that came without a merge (tapped, pulled, made by a
   * machine): its name floats up where it went, with the "found" bell,
   * the same however it came.
   */
  private announceFind(at: At, item: number): void {
    this.foundLabel(at, item);
    audio.play("found");
  }

  /** Keeps the view on the land open in this era (owned or for sale), the rest being solid mist. */
  private openLand(): void {
    const rings = Math.min(this.world.era + 1, (PLOTS - START) / 2);
    const at = ((PLOTS - START) / 2 - rings) * PLOT * TILE;
    const size = (START + 2 * rings) * PLOT * TILE;
    this.cam.setBounds({ x: at, y: at, w: size, h: size });
  }

  /** Repaints the ground around a bought plot: mist and edges change beyond it too. */
  private landChanged(px: number, py: number): void {
    this.terrain.update();
    this.groundVersion++;
    const r = Terrain.REACH;
    const last = MAP / CHUNK - 1;
    const c0x = Math.max(0, Math.floor((px * PLOT - r) / CHUNK));
    const c1x = Math.min(last, Math.floor(((px + 1) * PLOT + r) / CHUNK));
    const c0y = Math.max(0, Math.floor((py * PLOT - r) / CHUNK));
    const c1y = Math.min(last, Math.floor(((py + 1) * PLOT + r) / CHUNK));
    for (let cy = c0y; cy <= c1y; cy++) for (let cx = c0x; cx <= c1x; cx++) this.ground.invalidate(cx, cy);
    this.ambient.populate(this.clock());
  }

  /** Repaints the chunks around a tile whose foundation changed: its neighbours' rims and shadows change too. */
  private groundChanged(at: At): void {
    this.groundVersion++;
    const last = MAP / CHUNK - 1;
    for (let cy = Math.max(0, Math.floor((at.y - 1) / CHUNK)); cy <= Math.min(last, Math.floor((at.y + 1) / CHUNK)); cy++) {
      for (let cx = Math.max(0, Math.floor((at.x - 1) / CHUNK)); cx <= Math.min(last, Math.floor((at.x + 1) / CHUNK)); cx++) this.ground.invalidate(cx, cy);
    }
  }

  /** Shows a toast: longer text stays up longer, about 18 characters a second, at least 1.6 s. */
  /**
   * The guide (see game/guide.ts): now and then, while nothing else is
   * going on (no era change, no menu, no finger down, not laying), a
   * lesson that has opened shows its card, once. While one points, its
   * tiles follow the land, and the camera glides to them.
   */
  private updateGuide(dt: number): void {
    const w = this.world;
    this.guideWait -= dt;
    if (this.glide) {
      const g = this.glide;
      g.k = Math.min(1, g.k + dt / GLIDE_TIME);
      const e = 1 - (1 - g.k) ** 3;
      this.cam.x = g.fx + (g.tx - g.fx) * e;
      this.cam.y = g.fy + (g.ty - g.fy) * e;
      this.cam.pan(0, 0);
      if (g.k >= 1) this.glide = null;
    }
    if (this.pointing && this.pointerStale && this.guideWait <= 0) {
      this.pointerStale = false;
      this.pointer = lessonPointer(w, this.pointing);
      if (!this.pointer || (this.pointer.menu === null && this.pointer.tiles.length === 0)) this.stopPointing();
    }
    if (!this.guideDue || this.guideWait > 0 || this.eraChange || this.modal() || this.hold || this.laying) return;
    this.guideWait = GUIDE_EVERY;
    this.guideDue = false;
    const l = nextLesson(w);
    if (!l) return;
    // More may wait behind it: look again once this card is shut.
    this.guideDue = true;
    w.guide.add(lessonKey(w, l));
    this.changed();
    const p = lessonPointer(w, l);
    this.selected = null;
    this.plot = null;
    this.lessonCard.show(l, !!p && (p.menu !== null || p.tiles.length > 0));
  }

  /** What an event means for the guide: a lesson may have opened; the one pointing at something may be done, or its tiles moved. */
  private guideSaw(e: GameEvent): void {
    if (e.kind === "none") return;
    // The world's own running changes nothing a lesson waits for, unless it finds something.
    const own = e.kind === "pulled" || e.kind === "made" || e.kind === "conveyed";
    if (!own || ("found" in e && e.found) || ("newEra" in e && e.newEra)) this.guideDue = true;
    if (!this.pointing) return;
    if (lessonUsed(this.world, this.pointing, e)) this.stopPointing();
    else if (!own) this.pointerStale = true;
  }

  /** "Show me" on a lesson's card: point at what it is about, the camera gliding to it if none of it shows. */
  private point(l: Lesson): void {
    this.pointing = l;
    this.pointer = lessonPointer(this.world, l);
    this.pointerStale = false;
    const tiles = this.pointer?.tiles ?? [];
    if (tiles.length === 0) return;
    const v = this.cam.visible();
    const inView = (at: At) => (at.x + 0.5) * TILE >= v.x && (at.x + 0.5) * TILE <= v.x + v.w && (at.y + 0.5) * TILE >= v.y && (at.y + 0.5) * TILE <= v.y + v.h;
    if (tiles.some(inView)) return;
    let best = tiles[0]!;
    let bestD = Infinity;
    for (const at of tiles) {
      const d = ((at.x + 0.5) * TILE - this.cam.x) ** 2 + ((at.y + 0.5) * TILE - this.cam.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = at;
      }
    }
    this.glide = { fx: this.cam.x, fy: this.cam.y, tx: (best.x + 0.5) * TILE, ty: (best.y + 0.5) * TILE, k: 0 };
  }

  private stopPointing(): void {
    this.pointing = null;
    this.pointer = null;
  }

  /** Whether the guide points at something inside the open build menu or journal, which then pulses over the modal. */
  private pointsInside(): boolean {
    return !!this.pointer && ((this.drawer.open && this.pointer.entry !== null) || (this.journal.open && this.pointer.menu === "journal"));
  }

  /** How far through its pulse the guide's mark is (0 to 1), or -1 between pulses or while the game rests (see drawGlow). */
  private pointPulse(): number {
    const now = this.clock();
    if (!animationSetting.get() || !this.ambient.restless(now) || (this.modal() && !this.pointsInside())) return -1;
    return glowAt(now);
  }

  /** The guide's mark on a button of the bars. */
  private pointAt(gfx: Frame["gfx"], x: number, y: number, w: number, h: number): void {
    this.glowing = true;
    pointFrame(gfx, x, y, w, h, this.pointPulse());
  }

  private say(text: string): void {
    this.toast = { text, time: Math.max(1.6, text.length / 18) };
  }

  // ---- drawing ----

  draw(frame: Frame): void {
    const { ctx, gfx, fit } = frame;
    const p = (this.painter ??= new WorldPainter(ctx));
    const w = this.world;
    const cat = w.cat;
    this.notePaintKind();
    p.begin(this.cam);
    // Off the map is solid mist, like the land not yet open around it.
    p.clear(this.terrain.fogKey);
    const v = this.cam.visible();
    const x0 = Math.max(0, Math.floor(v.x / TILE) - 1);
    const y0 = Math.max(0, Math.floor(v.y / TILE) - 1);
    const x1 = Math.min(MAP - 1, Math.ceil((v.x + v.w) / TILE));
    const y1 = Math.min(MAP - 1, Math.ceil((v.y + v.h) / TILE));
    // Far out, the ground comes from cached chunks; close in, tile by tile.
    let since = mark();
    if (scaleFor(this.cam.zoom) <= MAX_CHUNK_SCALE) {
      this.groundLayer.clear();
      this.ground.draw(ctx, this.cam, (x, y, ww, hh) => p.edges(x, y, ww, hh));
    } else {
      // One cached image while the zoom holds still; tile by tile while it changes.
      const cached = !experiments.nolayer && this.groundLayer.draw(p, () => this.groundVersion, x0, y0, x1, y1, (lp, a, b, c, d) => this.drawGroundLive(lp, a, b, c, d));
      if (!cached) this.drawGroundLive(p, x0, y0, x1, y1);
      // Ready for the first zoom out: the cheapest scale of every chunk, a little each frame.
      this.ground.prebake(this.cam);
    }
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
    const isLifted = (x: number, y: number) => !!lifted && lifted.x === x && lifted.y === y;

    // Land for sale: outline the offered plot.
    if (this.plot) {
      const px = this.plot.px * PLOT * TILE;
      const py = this.plot.py * PLOT * TILE;
      p.rect(px, py, PLOT * TILE, PLOT * TILE, "B", 0.18);
    }
    if (this.selected) {
      p.rect(this.selected.x * TILE, this.selected.y * TILE, TILE, TILE, "B", 0.25);
    }
    this.drawReaches(p, held);
    // The selected or lifted item lights up everywhere it can go: what it is known to merge with, and what would take it in; a structure, its equals it may go a level up with.
    const partnerOf = lifted ?? this.selected;
    const own = partnerOf ? w.itemAt(partnerOf.x, partnerOf.y) : -1;
    if (own >= 0) this.drawWhereTo(p, partnerOf!, own, x0, y0, x1, y1);
    const ownStructure = partnerOf ? w.structure(partnerOf.x, partnerOf.y) : null;
    if (ownStructure) for (const o of levelPartners(w, ownStructure)) this.drawGoes(p, o.x, o.y);
    this.drawOutlines(p, ownStructure);
    if (this.laying === "mark" || this.laying === "stamp") this.drawSection(p);
    if (this.gridShown() > 0) this.drawGrid(p, x0, y0, x1, y1);
    const target = held && !this.overSell(held.at) ? this.dropTarget(held.from, this.dropAt(held.at)) : null;
    if (target) this.drawTarget(p, target, "fill");
    if (this.eraChange) this.drawEraGlow(p, this.eraChange);
    if (this.pointer) for (const at of this.pointer.tiles) if (at.x >= x0 && at.x <= x1 && at.y >= y0 && at.y <= y1) this.drawGlow(p, at.x, at.y);

    // "under": rabbits and the marks beneath the items (plot, selection, grid, drop target).
    measure("under", since);
    since = mark();
    const twinklers = this.twinklers;
    twinklers.length = 0;
    this.glowing = false;
    if (this.reshuffleDue(now)) {
      // Other bobbers are picked as it paints; the tiles' keys tell which changed.
      this.itemsLayer.refresh();
      this.reshuffling = true;
    }
    const bobbers = this.bobbers;
    bobbers.length = 0;
    // Items that hold still come from one cached image (close in, while the zoom holds); the rest is drawn live.
    const live = this.liveTiles;
    live.clear();
    if (held && held.kind === "item") live.add(held.from.y * MAP + held.from.x);
    this.fx.tilesInPlay(live, (x, y) => y * MAP + x);
    this.bobbing = animationSetting.get() && scaleFor(this.cam.zoom) > MAX_CHUNK_SCALE;
    const layered =
      !experiments.nolayer &&
      scaleFor(this.cam.zoom) > MAX_CHUNK_SCALE &&
      this.itemsLayer.draw(
        p,
        (a, b, c, d) => this.itemsKey(a, b, c, d),
        x0,
        y0,
        x1,
        y1,
        (lp, a, b, c, d) => {
          this.newBobRound();
          this.drawStillItems(lp, a, b, c, d);
        },
        (x, y) => this.itemKey(x, y),
      );
    if (!layered && scaleFor(this.cam.zoom) <= MAX_CHUNK_SCALE) this.itemsLayer.clear();
    const inLayer = (x: number, y: number, c: number) => layered && c > 0 && !this.drawnLive(x, y);
    // Belts lie flat under everything standing, so one runs on under a structure it meets (see drawBelt).
    for (let y = y0 - 1; y <= y1 + 1; y++) {
      for (let x = x0 - 1; x <= x1 + 1; x++) {
        const m = w.machineAt(x, y);
        if (m < 0 || !w.cat.machines[w.machines[m]!.kind]!.belt || isLifted(x, y) || this.fx.hides(x, y) || this.eraHides(x, y)) continue;
        this.drawBelt(p, m, this.fx.lookAt(x, y).sx);
      }
    }
    // Shadows first, so no shadow falls over a neighbour.
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = w.cell(x, y);
        if (c === 0 || isLifted(x, y) || this.fx.hides(x, y) || this.eraHides(x, y) || inLayer(x, y, c)) continue;
        // A belt lies flat.
        const m = w.machineAt(x, y);
        if (m >= 0 && w.cat.machines[w.machines[m]!.kind]!.belt) continue;
        p.shadow(SHADOW, x * TILE + 2, y * TILE + (c > 0 ? itemFoot(cat, c - 1) : TILE) - 4, 12, 5, 0.28);
      }
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = w.cell(x, y);
        if (c === 0 || isLifted(x, y) || this.fx.hides(x, y) || this.eraHides(x, y)) continue;
        const look = this.fx.lookAt(x, y);
        if (c > 0) {
          if (cat.level[c - 1] === LEVELS - 1 && twinklers.length < MAX_TWINKLERS) twinklers.push({ x, y });
          if (inLayer(x, y, c)) continue;
          const sprite = itemSprite(cat, c - 1);
          let wy = y * TILE - midPivot(look.sy);
          let wx = x * TILE;
          let sy = look.sy;
          if (this.bobs(x, y) && !live.has(y * MAP + x)) {
            bobbers.push({ x, y });
            wy -= this.bobLift(x, y, now);
            wx += this.bobSway(x, y, now);
            // A breath stretches it about where it stands, its top rising by whole pixels.
            const breath = this.bobBreath(x, y, now);
            if (breath > 0) {
              const foot = itemFoot(cat, c - 1);
              sy = 1 + breath / foot;
              wy += (sprite.height - foot) * (sy - 1);
            }
          }
          p.sprite(sprite, wx, wy, "normal", 1, look.sx, false, sy);
          if (look.flash > 0) p.sprite(sprite, wx, wy, "white", look.flash * 0.85, look.sx, false, sy);
        } else {
          // Drawn once, from its top-left tile.
          const s = w.structure(x, y)!;
          if (s.x === x && s.y === y) this.drawStructure(p, s, x, y, look.sx);
        }
      }
    }

    this.drawTwinkles(p, now);
    this.drawWires(p, isLifted);

    // The target's frame over what is there, so it shows on a structure too.
    if (target) this.drawTarget(p, target, "frame");

    this.drawBeltLoads(p, isLifted);

    measure("tiles", since);
    since = mark();
    // Things on the move: sliding after a swap or back home, flying out of spawners and into machines.
    for (const sl of this.fx.slides) {
      const q = this.fx.slidePos(sl);
      const foot = sl.item === null ? TILE : itemFoot(cat, sl.item);
      p.shadow(SHADOW, q.x + 2, q.y + foot - 4, 12, 5, 0.28);
      if (sl.item !== null) p.sprite(itemSprite(cat, sl.item), q.x, q.y);
      else {
        const st = w.structure(sl.to.x, sl.to.y);
        if (st) this.drawStructure(p, st, q.x / TILE, q.y / TILE, 1);
      }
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
    // A goal that is a structure (cat.goal is -1) stands on its tile and draws as one.
    const ec = this.eraChange;
    const goal = ec ? cat.goal[ec.from]! : -1;
    if (ec && !ec.switched && ec.spawners.length > 0 && goal >= 0) {
      const lift = Math.sin(ec.t * 18) * ec.glow;
      p.sprite(itemSprite(cat, goal), ec.at.x * TILE, ec.at.y * TILE - lift, "normal", 1, 1 + 0.15 * ec.glow);
    }
    for (const r of this.fx.rings) {
      const q = this.fx.ringNow(r);
      if (!q || q.radius < 1) continue;
      const ring = ringSprite(q.radius, r.key);
      p.sprite(ring, r.x - q.radius - 0.5, r.y - q.radius - 0.5, "normal", q.alpha * 0.8);
    }
    for (const sp of this.fx.sparks) {
      const a = Math.min(1, sp.life * 4);
      const x = Math.round(sp.x);
      const y = Math.round(sp.y);
      if (sp.shape === 0) p.rect(x, y, 1, 1, sp.key, a);
      else {
        // A plus; a star has longer arms and a white heart while it is fresh.
        const arm = sp.shape === 2 && sp.life > 0.25 ? 2 : 1;
        p.rect(x - arm, y, arm * 2 + 1, 1, sp.key, a);
        p.rect(x, y - arm, 1, arm * 2 + 1, sp.key, a);
        if (arm === 2) p.rect(x, y, 1, 1, "*", a);
      }
    }

    // The held item follows the finger, centred under it.
    if (held) {
      const centre = this.heldCentre(held.at);
      const wx = centre.x - TILE / 2;
      // Sprites grow about their bottom centre; put the grown middle on the centre.
      const wy = centre.y + (TILE * HELD_SCALE) / 2 - TILE;
      const c = w.cell(held.from.x, held.from.y);
      // An item's shadow falls under its drawn pixels, which stand in the middle of its cell.
      const foot = c > 0 ? TILE - (TILE - itemFoot(cat, c - 1)) * HELD_SCALE : TILE;
      p.shadow(SHADOW, wx + 1, wy + foot + 3, 14, 6, 0.22);
      if (c > 0) p.sprite(itemSprite(cat, c - 1), wx, wy, "normal", 1, HELD_SCALE);
      else this.drawStructure(p, w.structure(held.from.x, held.from.y)!, wx / TILE, wy / TILE, HELD_SCALE);
    }

    measure("moving", since);
    since = mark();
    this.drawBars(gfx, fit);
    measure("ui", since);
  }

  /**
   * Sums up the still loose items over tiles x0..x1, y0..y1: each tile's
   * item, or a mark where one is drawn live. Equal sums mean the items
   * layer still shows the same.
   */
  private itemsKey(x0: number, y0: number, x1: number, y1: number): number {
    let h = 0x811c9dc5;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) h = Math.imul(h ^ this.itemKey(x, y), 16777619);
    return h;
  }

  /** What the items layer shows on a tile (see drawStillItems): its item, or nothing when it has none or it is drawn live. */
  private itemKey(x: number, y: number): number {
    const c = this.world.cell(x, y);
    return c <= 0 ? 0 : this.drawnLive(x, y) ? -1 : c;
  }

  /** The loose items that hold still over tiles x0..x1, y0..y1, as the live loops would draw them: shadows first, then the items. */
  private drawStillItems(p: WorldPainter, x0: number, y0: number, x1: number, y1: number): void {
    const w = this.world;
    const cat = w.cat;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = w.cell(x, y);
        if (c > 0 && !this.drawnLive(x, y)) p.shadow(SHADOW, x * TILE + 2, y * TILE + itemFoot(cat, c - 1) - 4, 12, 5, 0.28);
      }
    }
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const c = w.cell(x, y);
        if (c > 0 && !this.drawnLive(x, y)) p.sprite(itemSprite(cat, c - 1), x * TILE, y * TILE - midPivot(1), "normal", 1, 1, false, 1);
      }
    }
  }

  /** What the last drawn frame showed: "pan" (the camera moved), "grid" (the grid faded in or out), "drag" (something lifted), "touch" (another finger down) or "other". */
  paintKind(): string {
    return this.lastPaintKind;
  }

  private notePaintKind(): void {
    const c = this.cam;
    const last = this.paintedCam;
    const moved = c.x !== last.x || c.y !== last.y || c.zoom !== last.zoom;
    last.x = c.x;
    last.y = c.y;
    last.zoom = c.zoom;
    const grid = this.gridShown();
    const faded = grid !== this.paintedGrid;
    this.paintedGrid = grid;
    this.lastPaintKind = moved ? "pan" : faded ? "grid" : this.lifted() ? "drag" : this.hold ? "touch" : "other";
  }

  perfGauges(): Record<string, number> {
    const w = this.world;
    let items = 0;
    for (const c of w.cells) if (c > 0) items++;
    const fx = this.fx;
    return {
      era: w.era,
      zoom: this.cam.zoom,
      items,
      spawners: w.spawners.length,
      machines: w.machines.length,
      draws: this.painter?.draws ?? 0,
      chunks: this.ground.count,
      chunk_mb: this.ground.heldBytes / 1048576,
      layer_mp: (this.groundLayer.pixels + this.itemsLayer.pixels) / 1e6,
      items_layers: this.itemsLayer.stats.builds,
      bob_reshuffles: this.bobReshuffles,
      effects: fx.count,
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
    // The air keeps its pixels: no smoothing when stretching it.
    const ctx = p.ctx;
    const smoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false;
    for (let cy = Math.floor(y0 / CHUNK); cy <= Math.floor(y1 / CHUNK); cy++) {
      for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) {
        const air = this.terrain.airImage(cx, cy);
        const [fx, fy, fw, fh] = p.edges(cx * CHUNK * TILE, cy * CHUNK * TILE, CHUNK * TILE, CHUNK * TILE);
        ctx.drawImage(air, fx, fy, fw, fh);
      }
    }
    ctx.imageSmoothingEnabled = smoothing;
  }

  /** How far the grid shows (0–1): its fade in whole steps (see GRID_STEPS). */
  private gridShown(): number {
    return Math.ceil(this.gridFade * GRID_STEPS) / GRID_STEPS;
  }

  /**
   * Faint tile lines over owned land, drawn plot by plot so each line is
   * drawn once. Fades out when tiles get too small to aim at anyway.
   */
  private drawGrid(p: WorldPainter, x0: number, y0: number, x1: number, y1: number): void {
    const w = this.world;
    const tilePx = TILE * this.cam.zoom;
    const alpha = 0.16 * this.gridShown() * Math.max(0, Math.min(1, (tilePx - 10) / 14));
    if (alpha <= 0) return;
    const px = Math.max(1, Math.round(this.cam.zoom / 4));
    const span = PLOT * TILE;
    for (let py = Math.floor(y0 / PLOT); py <= Math.floor(y1 / PLOT); py++) {
      for (let qx = Math.floor(x0 / PLOT); qx <= Math.floor(x1 / PLOT); qx++) {
        const tx = qx * PLOT;
        const ty = py * PLOT;
        if (!w.plotOwned(qx, py)) {
          // A tile owned on its own gets a grid square of its own.
          for (let ty2 = ty; ty2 < ty + PLOT; ty2++) {
            for (let tx2 = tx; tx2 < tx + PLOT; tx2++) {
              if (!w.owned(tx2, ty2)) continue;
              p.line(tx2 * TILE, ty2 * TILE, 0, TILE, "0", alpha, px);
              p.line((tx2 + 1) * TILE, ty2 * TILE, 0, TILE, "0", alpha, px);
              p.line(tx2 * TILE, ty2 * TILE, TILE, 0, "0", alpha, px);
              p.line(tx2 * TILE, (ty2 + 1) * TILE, TILE, 0, "0", alpha, px);
            }
          }
          continue;
        }
        // The far edges belong to the neighbour when it is owned too.
        const right = w.plotOwned(qx + 1, py) ? PLOT - 1 : PLOT;
        const bottom = w.plotOwned(qx, py + 1) ? PLOT - 1 : PLOT;
        for (let i = 0; i <= right; i++) p.line((tx + i) * TILE, ty * TILE, 0, span, "0", alpha, px);
        for (let i = 0; i <= bottom; i++) p.line(tx * TILE, (ty + i) * TILE, span, 0, "0", alpha, px);
      }
    }
  }

  /**
   * Shows the tiles a structure works with (see reachTiles), so the player
   * sees what "touching" means, or how far energy goes: around a structure being dragged (where it
   * would land, if it can), else around the selected one.
   */
  private drawReaches(p: WorldPainter, held: ReturnType<GameScene["lifted"]>): void {
    const w = this.world;
    if (held && w.structure(held.from.x, held.from.y)) {
      // A structure being dragged: around where it would land, nothing while it can't.
      const to = this.dropAt(held.at);
      const kind = this.overSell(held.at) ? "none" : dropKind(w, held.from, to);
      if (kind === "move" || kind === "swap") this.drawReach(p, held.from, to);
      return;
    }
    if (this.selected && w.structure(this.selected.x, this.selected.y)) this.drawReach(p, this.selected, this.selected);
  }

  /** Frames what the structure on `from`, standing on `at`, sends to further off: where an arm puts things, a tube's other end. */
  private drawFarEnd(p: WorldPainter, from: At, at: At): void {
    const w = this.world;
    const index = w.machineAt(from.x, from.y);
    if (index < 0) return;
    const m = w.machines[index]!;
    if (m.to) this.drawGoes(p, at.x + m.to.dx, at.y + m.to.dy);
    const end = tubeTo(w, m);
    if (end >= 0 && this.same(from, at)) this.drawGoes(p, w.machines[end]!.x, w.machines[end]!.y);
  }

  /** A light tint over the tiles the structure on `from` works with standing on `at`, framed on every side that faces neither another of them nor the structure. */
  private drawReach(p: WorldPainter, from: At, at: At): void {
    const tiles = reachTiles(this.world, from, at);
    const ring = new Set(tiles.map((t) => t.y * MAP + t.x));
    const inside = (x: number, y: number) => x === at.x && y === at.y;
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
    this.drawFarEnd(p, from, at);
  }

  /**
   * Marks everywhere the item on `from` can go, one look for all: the
   * visible items it is known to merge with (see knownPartners), but itself,
   * and the whole of every machine and container that would take it in (see
   * takers).
   */
  private drawWhereTo(p: WorldPainter, from: At, item: number, x0: number, y0: number, x1: number, y1: number): void {
    const w = this.world;
    const partners = knownPartners(w, item);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const other = w.itemAt(x, y);
        if (other >= 0 && partners[other] === 1 && (x !== from.x || y !== from.y)) this.drawGoes(p, x, y);
      }
    }
    for (const s of takers(w, item)) this.drawGoes(p, s.x, s.y);
  }

  /** Outlines still to be filled (see World.outlines), faint under everything; those the selected or lifted structure fits lit up. */
  private drawOutlines(p: WorldPainter, own: Structure | null): void {
    const w = this.world;
    for (const o of w.outlines) {
      if (w.structureAt(o.x, o.y)) continue;
      p.rect(o.x * TILE, o.y * TILE, TILE, TILE, "V", 0.25);
      this.drawGhost(p, o.ref, o.x, o.y, 0, 0.6);
      const chosen = this.outline !== null && this.same(this.outline, o);
      if (own && own.type === o.ref.type && own.thing.kind === o.ref.kind) this.drawGoes(p, o.x, o.y);
      else this.drawFrame(p, o.x, o.y, chosen ? "*" : "V", chosen ? 0.9 : 0.5);
      if (o.a >= 0 || o.pick >= 0) {
        const made = o.a >= 0 ? w.cat.merge(o.a, o.b) : null;
        const item = o.pick >= 0 ? o.pick : made && "item" in made ? made.item : -1;
        if (item >= 0) this.drawIcon(p, item, o.x * TILE + 4, o.y * TILE - 6, 0.5);
      }
    }
  }

  /** A structure kind's sprite, see-through, on a tile. */
  private drawGhost(p: WorldPainter, ref: StructureRef, x: number, y: number, dir: number, alpha: number): void {
    const cat = this.world.cat;
    const s = ref.type === "spawner" ? spawnerSprite(cat, ref.kind) : ref.type === "container" ? containerSprite(cat, ref.kind) : cat.machines[ref.kind]!.belt ? beltSprite(cat, ref.kind, dir) : machineSprite(cat, ref.kind);
    const own = s ?? platformSprite();
    p.sprite(own, x * TILE, y * TILE - rise(own, TILE), "normal", alpha);
  }

  /** What is being copied: the tiles marked so far, or the copy where it would go, red where it can't. */
  private drawSection(p: WorldPainter): void {
    const w = this.world;
    if (this.laying === "mark") {
      const h = this.hold;
      const drag = h && h.kind === "pan" && h.moved ? sectionArea(this.tileAt(h.start), this.tileAt(h.at)) : null;
      const a = drag ?? (this.markFrom ? { ...this.markFrom, w: 1, h: 1 } : null);
      if (!a) return;
      for (let y = a.y; y < a.y + a.h; y++) for (let x = a.x; x < a.x + a.w; x++) this.drawGoes(p, x, y);
      return;
    }
    const s = this.section;
    const at = this.stampAt;
    if (!s || !at) return;
    const no = new Set(sectionBlocked(w, s, at).map((b) => b.y * MAP + b.x));
    for (const o of s.pieces) {
      const x = at.x + o.dx;
      const y = at.y + o.dy;
      const bad = no.has(y * MAP + x);
      p.rect(x * TILE, y * TILE, TILE, TILE, bad ? "r" : "B", bad ? 0.45 : 0.2);
      this.drawGhost(p, o.ref, x, y, o.dir, o.bought ? 0.85 : 0.5);
      this.drawFrame(p, x, y, bad ? "r" : "B", 0.6);
    }
  }

  /** The mark of a place a selected or lifted item can go (see drawWhereTo). */
  private drawGoes(p: WorldPainter, tx: number, ty: number): void {
    p.rect(tx * TILE, ty * TILE, TILE, TILE, "z", 0.22);
    this.drawFrame(p, tx, ty, "A", 0.55);
  }

  /** A frame around tile (tx, ty), its lines as thick as the zoom asks. */
  private drawFrame(p: WorldPainter, tx: number, ty: number, key: string, alpha: number): void {
    const px = Math.max(1, Math.round(this.cam.zoom / 2));
    const x = tx * TILE;
    const y = ty * TILE;
    const span = TILE;
    p.line(x, y, span, 0, key, alpha, px);
    p.line(x, y + span, span, 0, key, alpha, px);
    p.line(x, y, 0, span, key, alpha, px);
    p.line(x + span, y, 0, span, key, alpha, px);
  }

  /**
   * Where a lifted thing would land, to be lit up: the tile it lands on,
   * gold for a merge, pale for
   * anything else it would do, red where it can't go. Null over its own
   * place, where letting go puts it back.
   */
  private dropTarget(from: At, to: At): { corner: At; look: (typeof DROP_LOOK)[keyof typeof DROP_LOOK] } | null {
    if (to.x === from.x && to.y === from.y) return null;
    const kind = dropKind(this.world, from, to);
    const look = kind === "merge" || kind === "upgrade" || kind === "target" ? DROP_LOOK.merge : kind === "none" ? DROP_LOOK.no : DROP_LOOK.ok;
    return { corner: to, look };
  }

  /** Draws a drop target (see dropTarget): its fill, under what is on the map, or its frame, over it. */
  private drawTarget(p: WorldPainter, target: NonNullable<ReturnType<GameScene["dropTarget"]>>, part: "fill" | "frame"): void {
    const { corner, look } = target;
    if (part === "fill") p.rect(corner.x * TILE, corner.y * TILE, TILE, TILE, look.fill, look.fillAlpha);
    else this.drawFrame(p, corner.x, corner.y, look.edge, look.edgeAlpha);
  }

  /** A structure on tile (tx, ty), at `scale`. */
  private drawStructure(p: WorldPainter, s: Structure, tx: number, ty: number, scale: number): void {
    if (s.type === "spawner") this.drawSpawner(p, s.index, tx, ty, scale);
    else if (s.type === "machine") this.drawMachine(p, s.index, tx, ty, scale);
    else this.drawContainer(p, s.index, tx, ty, scale);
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
    const span = TILE;
    const x = tx * TILE;
    const y = ty * TILE;
    if (kind.belt) {
      // The belt itself lies under the map's structures (see drawBelt), what it carries over them (see drawBeltLoads).
      // A sorter shows what it sends ahead, small in its middle.
      if (m.pick >= 0) {
        const box = itemBox(w.cat, m.pick);
        const s = 0.5 * scale;
        p.sprite(itemSprite(w.cat, m.pick), x + TILE / 2 - (box.x0 + box.x1) / 2 * s - (TILE - TILE * s) / 2, y + TILE / 2 - (box.y0 + box.y1) / 2 * s - (TILE - TILE * s), "normal", 1, s);
      }
      if (m.locked) this.drawPadlock(p, tx, ty);
      this.drawLevel(p, m.level, tx, ty);
      return;
    }
    const own = machineSprite(w.cat, m.kind);
    if (own) {
      p.sprite(own, x, y - rise(own, span), "normal", 1, scale);
      // A machine made for one item shows what it is set to make.
      if (kind.makes && m.output >= 0) this.drawIcon(p, m.output, x + 4, y - 6, scale * 0.6);
      // An arm's, inside its bend, clear of the mark about its energy.
      else if (kind.arm > 0 && m.pick >= 0) this.drawIcon(p, m.pick, x - 1, y, scale * 0.5);
    } else {
      p.rect(x + 1, y + 1, span - 2, span - 2, "0", 0.35);
      p.sprite(platformSprite(), x, y, "normal", 1, scale);
      if (m.output >= 0) this.drawIcon(p, m.output, x, y - 4, scale * 0.7);
    }
    if (kind.pole) {
      if (m.locked) this.drawPadlock(p, tx, ty);
      return;
    }
    // An energy store's bar shows its energy; another machine's, the run in progress.
    // A run fills it in whole pixels, so it changes only a few times a run (see simWake).
    const bar = MACHINE_BAR;
    const filled = kind.store > 0 ? bar * Math.min(1, m.energy / w.storeCap(m)) : m.progress < 0 ? 0 : barPixels(m.progress, w.work(m), bar);
    this.drawBar(p, x + 2, y + span - 1, bar, filled, gauge(filled / bar, kind.store > 0 ? "full" : "stuck"));
    this.drawEnergyMark(p, index, tx, ty);
    if (m.locked) this.drawPadlock(p, tx, ty);
    this.drawLevel(p, m.level, tx, ty);
  }

  /** The power grid's wires (see World.grid), over everything standing, from the middle of one machine's top to another's; none to one on the move. */
  private drawWires(p: WorldPainter, isLifted: (x: number, y: number) => boolean): void {
    const w = this.world;
    const away = (m: At) => isLifted(m.x, m.y) || this.fx.hides(m.x, m.y) || this.eraHides(m.x, m.y);
    for (const [a, b] of w.grid.wires) {
      let from = w.machines[a]!;
      let to = w.machines[b]!;
      if (away(from) || away(to)) continue;
      if (to.x < from.x) [from, to] = [to, from];
      const y0 = from.y * TILE - wireTop(w.cat, from.kind);
      const y1 = to.y * TILE - wireTop(w.cat, to.kind);
      p.sprite(wireSprite((to.x - from.x) * TILE, y1 - y0), from.x * TILE + TILE / 2 - 1, Math.min(y0, y1));
    }
  }

  /**
   * A belt, flat on its tile, and where it meets a structure the piece of
   * it running on under that (see beltEnds, underSprite): drawn before
   * anything standing, which covers those pieces.
   */
  private drawBelt(p: WorldPainter, index: number, scale: number): void {
    const w = this.world;
    const m = w.machines[index]!;
    const joins = beltJoins(w, index);
    const ends = beltEnds(w, index, joins);
    p.sprite(beltSprite(w.cat, m.kind, m.dir, joins, ends), m.x * TILE, m.y * TILE, "normal", 1, scale);
    if (!(ends & (UNDER_BACK | UNDER_FRONT | UNDER_LEFT | UNDER_RIGHT))) return;
    const dx = DIR_DX[m.dir]!;
    const dy = DIR_DY[m.dir]!;
    if (ends & UNDER_BACK) p.sprite(underSprite(w.cat, m.kind, m.dir, false), (m.x - dx) * TILE, (m.y - dy) * TILE);
    if (ends & UNDER_FRONT) p.sprite(underSprite(w.cat, m.kind, m.dir, true), (m.x + dx) * TILE, (m.y + dy) * TILE);
    // A divider's sides: its left heads the way the belt's left is (see beltOuts).
    if (ends & UNDER_LEFT) p.sprite(underSprite(w.cat, m.kind, headingOf(dy, -dx), true), (m.x + dy) * TILE, (m.y - dx) * TILE);
    if (ends & UNDER_RIGHT) p.sprite(underSprite(w.cat, m.kind, headingOf(-dy, dx), true), (m.x - dy) * TILE, (m.y + dx) * TILE);
  }

  /** An item went from `from` onto the belt on `to`: it comes in from that side (see beltIn). */
  private onBelt(from: At, to: At): void {
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    let dir = -1;
    for (let d = 0; d < 4; d++) if (DIR_DX[d] === dx && DIR_DY[d] === dy) dir = d;
    this.beltIn[to.y * MAP + to.x] = dir;
  }

  /**
   * The heading what the belt `index` carries came in by: the one it came
   * from (see beltIn), unless that is unknown or straight back against it;
   * else from its one side on a bend (see beltJoins), else from behind.
   */
  private beltEntry(index: number): number {
    const w = this.world;
    const m = w.machines[index]!;
    const known = this.beltIn[m.y * MAP + m.x]!;
    if (known >= 0 && (DIR_DX[known] !== -DIR_DX[m.dir]! || DIR_DY[known] !== -DIR_DY[m.dir]!)) return known;
    const joins = beltJoins(w, index);
    if (!(joins & JOIN_BEND)) return m.dir;
    // Coming in from the left side, it heads the way the belt's right is.
    const dx = DIR_DX[m.dir]!;
    const dy = DIR_DY[m.dir]!;
    const sx = joins & JOIN_LEFT ? -dy : dy;
    const sy = joins & JOIN_LEFT ? dx : -dx;
    for (let d = 0; d < 4; d++) if (DIR_DX[d] === sx && DIR_DY[d] === sy) return d;
    return m.dir;
  }

  /**
   * What belts carry, a little smaller than an item lying on the ground,
   * its drawn pixels centred on the middle line of the belt's band: from
   * the middle of the edge of the belt's tile it came in by to the middle
   * of its front edge in its work time, straight on, or on a quarter
   * circle about their corner where it came in from a side (a bend, a
   * join), as the band bends. Over a bridge, what goes up or down passes
   * under its deck, drawn again over it, and what goes left or right on top.
   * What an air tube carries shows only outside its hood, drawn over it.
   */
  private drawBeltLoads(p: WorldPainter, isLifted: (x: number, y: number) => boolean): void {
    const w = this.world;
    const r = TILE / 2;
    for (let i = 0; i < w.machines.length; i++) {
      const m = w.machines[i]!;
      if (!w.cat.machines[m.kind]!.belt || isLifted(m.x, m.y)) continue;
      if (m.cross) {
        for (const lane of [m.cross, m]) {
          if (lane.load < 0) continue;
          const along = (Math.min(1, Math.max(0, lane.progress) / w.work(m)) - 0.5) * TILE;
          this.drawLoad(p, lane.load, m.x * TILE + r + DIR_DX[lane.dir]! * along, m.y * TILE + r + DIR_DY[lane.dir]! * along);
          if (lane === m.cross) p.sprite(deckSprite(w.cat, m.kind), m.x * TILE, m.y * TILE);
        }
        continue;
      }
      if (m.load < 0) continue;
      const done = Math.min(1, Math.max(0, m.progress) / w.work(m));
      const tube = w.cat.machines[m.kind]!.tube > 0;
      const out = tube && tubeExit(w, m);
      // Under the hood already, or still.
      if (tube && (out ? done < 0.4 : done > 0.6 && tubeTo(w, m) >= 0)) continue;
      const entry = this.beltEntry(i);
      // From the tile's middle: where it came in (s), where it leaves (e).
      const sx = -DIR_DX[entry]! * r;
      const sy = -DIR_DY[entry]! * r;
      const ex = DIR_DX[m.dir]! * r;
      const ey = DIR_DY[m.dir]! * r;
      let cx = m.x * TILE + r;
      let cy = m.y * TILE + r;
      if (entry === m.dir) {
        cx += sx + (ex - sx) * done;
        cy += sy + (ey - sy) * done;
      } else {
        // The corner both edges meet at: s and e are each a radius from it, at right angles.
        const kx = sx + ex;
        const ky = sy + ey;
        const a = (done * Math.PI) / 2;
        cx += kx + (sx - kx) * Math.cos(a) + (ex - kx) * Math.sin(a);
        cy += ky + (sy - ky) * Math.cos(a) + (ey - ky) * Math.sin(a);
      }
      this.drawLoad(p, m.load, cx, cy);
      if (tube) p.sprite(hoodSprite(w.cat, m.kind, m.dir, out), m.x * TILE, m.y * TILE);
    }
  }

  /** An item a belt carries, its drawn pixels' middle at (cx, cy). */
  private drawLoad(p: WorldPainter, item: number, cx: number, cy: number): void {
    const cat = this.world.cat;
    const scale = BELT_LOAD_SCALE;
    const box = itemBox(cat, item);
    const left = Math.round(cx - ((box.x0 + box.x1) / 2) * scale);
    const top = Math.round(cy - ((box.y0 + box.y1) / 2) * scale);
    const wide = Math.max(4, Math.round((box.x1 - box.x0) * scale));
    p.shadow(SHADOW, left + Math.round(box.x0 * scale), top + Math.round(box.y1 * scale) - 2, wide, 3, 0.25);
    // The painter shrinks a sprite about its bottom middle: give it the unshrunk sprite's top left.
    p.sprite(itemSprite(cat, item), left - (TILE - TILE * scale) / 2, top - (TILE - TILE * scale), "normal", 1, scale);
  }

  /** A gauge under a structure on the map: `width` world pixels of dark track at (x, y), `filled` of them in `key`. */
  private drawBar(p: WorldPainter, x: number, y: number, width: number, filled: number, key: string): void {
    p.rect(x, y, width, 2, "0", 0.8);
    if (filled > 0) p.rect(x, y, filled, 2, key);
  }

  /** A machine using energy: a lightning bolt while it runs on it, a red "!" while it has none for its next run (see starved). */
  private drawEnergyMark(p: WorldPainter, index: number, tx: number, ty: number): void {
    const w = this.world;
    if (w.cat.machines[w.machines[index]!.kind]!.energy === 0) return;
    if (starved(w, index)) this.drawMark(p, NO_ENERGY, tx, ty);
    else if (machineStatus(w, index) === "working") this.drawMark(p, ENERGY, tx, ty);
  }

  /** A mark on a structure about its energy, in the top right of its tile. */
  private drawMark(p: WorldPainter, mark: Sprite, tx: number, ty: number): void {
    p.sprite(mark, tx * TILE + TILE - mark.width - 1, ty * TILE + 1);
  }

  /** A structure's level above 0: its badge, a numbered shield, in the top left of its tile. */
  private drawLevel(p: WorldPainter, level: number, tx: number, ty: number): void {
    if (level <= 0) return;
    p.sprite(LEVEL_BADGES[Math.min(level, LEVEL_BADGES.length) - 1]!, tx * TILE, ty * TILE);
  }

  /** A structure locked in place: a small padlock in the bottom right of its tile, just above its bar. */
  private drawPadlock(p: WorldPainter, tx: number, ty: number): void {
    p.sprite(PADLOCK, tx * TILE + TILE - PADLOCK.width - 1, ty * TILE + TILE - PADLOCK.height - 2);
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
    const span = TILE;
    const x = tx * TILE;
    const y = ty * TILE;
    const sprite = containerSprite(w.cat, c.kind);
    p.sprite(sprite, x, y - rise(sprite, span), "normal", 1, scale);
    // What it holds peeks out of its top: the kind it holds first.
    if (c.held.length > 0) this.drawIcon(p, c.held[0]!.item, x, y - 10, scale * 0.6);
    const fill = boxCount(c) / (w.capacity(index) * w.cat.containers[c.kind]!.kinds);
    this.drawBar(p, x + 2, y + span - 1, span - 4, (span - 4) * fill, gauge(fill, "stuck"));
    if (c.locked) this.drawPadlock(p, tx, ty);
    this.drawLevel(p, c.level, tx, ty);
  }

  private drawSpawner(p: WorldPainter, index: number, tx: number, ty: number, scale: number): void {
    const w = this.world;
    const s = w.spawners[index]!;
    const kind = w.cat.spawners[s.kind]!;
    const own = spawnerSprite(w.cat, s.kind);
    const x = tx * TILE;
    const y = ty * TILE;
    if (s.untapped) this.drawGlow(p, tx, ty);
    if (own) p.sprite(own, x, y - rise(own, TILE), "normal", 1, scale);
    else {
      p.sprite(platformSprite(), x, y, "normal", 1, scale);
      this.drawIcon(p, kind.items[0]!, x, y - 4, scale * 0.8);
    }
    // Stock: a small bar under the spawner.
    const fill = Math.min(1, s.stock / w.cat.spawners[s.kind]!.stock);
    this.drawBar(p, x + 2, y + 15, 12, 12 * fill, gauge(fill, "full"));
    // Refilling faster on energy from a store next to it.
    if (s.stock < w.cat.spawners[s.kind]!.stock && boostStore(w, s) >= 0) this.drawMark(p, ENERGY, tx, ty);
    if (s.locked) this.drawPadlock(p, tx, ty);
    this.drawLevel(p, s.level, tx, ty);
  }

  /**
   * Under a spawner not tapped yet: a gold glow with corner marks, and
   * now and then a frame that grows out of it and fades, so the player
   * sees where to start. The pulse stops RESTLESS seconds after the last
   * touch, like the twinkles, so an idle game sleeps; the glow stays.
   */
  private drawGlow(p: WorldPainter, tx: number, ty: number): void {
    this.glowing = true;
    const x = tx * TILE;
    const y = ty * TILE;
    const px = Math.max(1, Math.round(this.cam.zoom / 2));
    p.rect(x, y, TILE, TILE, "z", 0.3);
    const arm = 4;
    for (const left of [true, false]) {
      for (const top of [true, false]) {
        const cx = left ? x : x + TILE;
        const cy = top ? y : y + TILE;
        p.line(left ? cx : cx - arm, cy, arm, 0, "A", 0.9, px);
        p.line(cx, top ? cy : cy - arm, 0, arm, "A", 0.9, px);
      }
    }
    const now = this.clock();
    if (this.modal() || !animationSetting.get() || !this.ambient.restless(now)) return;
    const k = glowAt(now);
    if (k < 0) return;
    const grow = Math.round(1 + k * 4);
    const a = 0.8 * (1 - k);
    const span = TILE + grow * 2;
    p.line(x - grow, y - grow, span, 0, "A", a, px);
    p.line(x - grow, y + TILE + grow, span, 0, "A", a, px);
    p.line(x - grow, y - grow, 0, span, "A", a, px);
    p.line(x + TILE + grow, y - grow, 0, span, "A", a, px);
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

    this.drawLabels(gfx);

    // ---- Top bar: the currency on the left, the era in the middle, buttons on the right. ----
    framePanel(gfx, style, -1, -1, W + 2, TOP + 1);
    const amount = String(w.currencies[shownEra]);
    const chipW = coin.width + 8 + gfx.measureText(amount);
    slot(gfx, style, 2, 3, chipW, 14);
    // The coin hops as coins land in it.
    const hop = this.counterFlash > 0.22 ? 1 : 0;
    gfx.sprite(coin, 5, 3 + Math.floor((14 - coin.height) / 2) - hop);
    gfx.text(amount, 5 + coin.width + 3, 6, { ...text, key: this.counterFlash > 0 ? style.note : style.text });
    this.counterAt = { x: 5 + coin.width / 2, y: 10 };
    // What was just paid, rising from under the counter and fading.
    for (const g of this.gains) {
      if (g.t < 0 || g.era !== shownEra) continue;
      const k = g.t / GAIN_TIME;
      const gain = `+${g.amount}`;
      const gw = gfx.measureText(gain) + 6;
      const gy = TOP + 6 - Math.round(6 * (1 - (1 - k) ** 3));
      const ga = Math.min(1, (1 - k) / 0.35);
      const gx = Math.max(1, 2 + Math.floor((chipW - gw) / 2));
      plate(gfx, gx, gy, gw, ga);
      gfx.text(gain, gx + 3, gy + 2, { key: "B", alpha: ga });
    }
    // Tapping the counter lists every reached era's currency.
    this.buttons.push({ x: 2, y: 3, w: chipW, h: 14, run: () => this.menu.show("resources") });
    const bx = W - 19;
    iconButton(gfx, style, bx, 2, 17, MENU, this.buttons, () => this.menu.show());
    iconButton(gfx, style, bx - 19, 2, 17, BOOK, this.buttons, () => {
      // Pointed at for hints: they are on the Items tab.
      if (this.pointer?.menu === "journal") this.journal.showTab("items");
      this.journal.show();
    });
    if (this.pointer?.menu === "journal" && !this.journal.open) this.pointAt(gfx, bx - 19, 2, 17, 17);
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
    if (this.laying && !this.drawer.open) this.drawLaying(gfx, style, W, H);

    // ---- Bottom: the build drawer, or the info panel for a selection, and the hammer button. ----
    const hidden = !!this.eraChange && !this.eraChange.switched;
    this.drawer.layout(w, W, H, TOP);
    // The info panel: a bar along the bottom, or on a wide screen a column down the left edge.
    const column = W > H;
    let bottom = H;
    this.panelBox = null;
    const drawerActions = {
      close: () => {
        audio.play("button");
        this.drawer.open = false;
      },
      buy: (e: BuildEntry) => this.buy(e),
      info: (kind: number) => {
        audio.play("button");
        this.info.show({ type: "machine", kind });
      },
    };
    // The guide's mark on a build menu entry or the journal's hint button, pulsing with the rest.
    const pulse = this.pointPulse();
    this.drawer.point = this.pointer?.entry ?? null;
    this.drawer.pulse = pulse;
    this.journal.pointHint = this.pointer?.menu === "journal";
    this.journal.pulse = pulse;
    if (this.pointer && (this.drawer.open || this.journal.open)) this.glowing = true;
    // The info panel's right edge in the column, for the toast to centre beside it.
    let panelRight = 0;
    if (this.drawer.open) {
      this.drawer.draw(gfx, style, w, drawerActions);
      bottom = H;
    } else {
      const shown = this.drawPanel(gfx, style, W, H, column);
      if (column) panelRight = shown;
      else bottom = shown;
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
        this.laying = null;
        this.drawer.open = true;
      });
      if (this.pointer?.menu === "build") this.pointAt(gfx, fx, fy, FAB, FAB);
      if (W <= H) bottom = Math.min(bottom, fy);
    }
    if (!hidden && !this.drawer.open) {
      // Zoom in and out, in the top right corner over the map (below the laying bar while it shows).
      const zx = W - FAB - 4;
      const zy = TOP + 4 + (this.laying ? LAYING_H + 2 : 0);
      const zoom = this.cam.zoom;
      iconButton(gfx, style, zx, zy, FAB, PLUS, this.buttons, () => this.zoomStep(1), zoom < this.cam.maxZoom);
      iconButton(gfx, style, zx, zy + FAB + 4, FAB, MINUS, this.buttons, () => this.zoomStep(-1), zoom > this.cam.minZoom);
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
    this.menu.draw(gfx, style);
    this.info.draw(gfx, style, w);
    this.lessonCard.draw(gfx, style, w);

    // A toast, over everything: centred in the room the info column leaves (if it shows), above the bottom's buttons
    // (or, over a modal overlay, the bottom edge). It rises and fades in, and sinks away.
    const r = this.toastReveal;
    if (this.toast && r.visible) {
      const left = this.modal() ? 0 : panelRight;
      const room = W - left;
      // Up to three lines, as wide as the widest.
      const lines = wrap(gfx, this.toast.text, room - 18, undefined, 3);
      const tw = Math.min(room - 8, Math.max(...lines.map((l) => gfx.measureText(l))) + 14);
      const th = 7 + lines.length * LINE;
      const ty = (this.modal() ? H : bottom) - th - 5;
      gfx.layer(0, (1 - r.amount()) * 8, r.alpha, () => {
        cardPanel(gfx, style, left + Math.floor((room - tw) / 2), ty, tw, th);
        lines.forEach((line, i) => gfx.text(line, left + Math.floor(room / 2), ty + 5 + i * LINE, { ...text, align: "center" }));
      });
    }
  }

  /**
   * While laying, a bar under the top bar: what one tile costs (a belt's
   * item with how many the player has, a foundation's price), what to do,
   * and Done.
   */
  private drawLaying(gfx: Frame["gfx"], style: EraStyle, W: number, H: number): void {
    const w = this.world;
    if (this.laying === "place") return this.drawPlacing(gfx, style, W);
    if (this.laying === "mark" || this.laying === "stamp") {
      const say = this.laying === "mark" ? t("Drag over what to copy, {n} × {n} tiles at most", { n: SECTION_MAX }) : t("Tap where the copy goes");
      // On a wide screen what the copy costs shows in the column on the left (see drawPanel).
      const x = this.laying === "stamp" && W > H ? COLUMN_W : 0;
      return this.drawTask(gfx, style, W, COPY, say, t("Done"), x);
    }
    const era = foundationEra(w);
    const text = { key: style.text, shadow: style.shadow };
    const h = LAYING_H;
    const y = TOP + 2;
    framePanel(gfx, style, 2, y, W - 4, h);
    // The item the next belt costs (the first costs none: its picture stands in), or a tile of the foundation with its price.
    const belts = this.laying === "belt";
    const cost = belts ? machineCost(w, this.beltKind()).items[0] : undefined;
    const each = belts ? 0 : foundationCost(w, era).money[era]!;
    const held = cost ? itemsHeld(w, cost.item) : 1;
    const afford = belts ? held > 0 : w.currencies[era]! >= each;
    slot(gfx, style, 6, y + Math.floor((h - 20) / 2), 20, 20);
    const picture = cost ? itemSprite(w.cat, cost.item) : belts ? (machineSprite(w.cat, this.beltKind()) ?? platformSprite()) : floorTiles(w.cat.eras[era]!.id)[0]!;
    gfx.sprite(picture, 8, y + Math.floor((h - 20) / 2) + 2, { alpha: afford ? 1 : 0.6 });
    const count = String(held);
    if (cost) gfx.text(count, 25 - gfx.measureText(count, SMALL), y + Math.floor((h - 20) / 2) + 14, { key: held > 0 ? style.text : "s", shadow: style.shadow, font: SMALL });
    const done = t("Done");
    const left = labelButton(gfx, style, done, W - 6, y + Math.floor((h - BUTTON_H) / 2), this.buttons, () => {
      this.laying = null;
    });
    let tx = 30;
    if (!belts) tx += price(gfx, style, coinIcon(w.cat.eras[era]!.id), each, tx, y + Math.floor((h - 8) / 2), afford) + 4;
    const say = belts ? (w.cat.machines[this.beltKind()]!.tube > 0 ? t("Tap both ends, {n} tiles apart or less", { n: w.cat.machines[this.beltKind()]!.tube }) : w.cat.machines[this.beltKind()]!.pole ? t("Tap your land for poles, {n} tiles apart or less", { n: w.cat.machines[this.beltKind()]!.link }) : w.cat.machines[this.beltKind()]!.sort ? t("Tap your land to place sorters, one to turn it") : w.cat.machines[this.beltKind()]!.cross ? t("Tap a belt or your land to place bridges") : w.cat.machines[this.beltKind()]!.split ? t("Tap your land to place dividers, one to turn it") : t("Tap your land to place belts, a belt to turn it")) : t("Tap your land to lay or remove {foundation}", { foundation: tr(w.cat.eras[era]!.foundation!.name) });
    // One line sits in the middle.
    const lines = wrap(gfx, say, left - 4 - tx).length;
    textLines(gfx, say, tx, y + 4 + Math.floor(((2 - lines) * LINE) / 2), left - 4 - tx, text);
  }

  /** The laying bar while choosing where the selected arm puts things: what it carries, what to do, and Cancel. */
  private drawPlacing(gfx: Frame["gfx"], style: EraStyle, W: number): void {
    const w = this.world;
    const index = this.selected ? w.machineAt(this.selected.x, this.selected.y) : -1;
    if (index < 0 || w.cat.machines[w.machines[index]!.kind]!.arm === 0) {
      this.laying = null;
      return;
    }
    const m = w.machines[index]!;
    const k = w.cat.machines[m.kind]!;
    const picture = m.pick >= 0 ? itemSprite(w.cat, m.pick) : (machineSprite(w.cat, m.kind) ?? platformSprite());
    this.drawTask(gfx, style, W, picture, k.far ? t("Tap where to put it, anywhere on your land") : t("Tap where to put it, {n} tiles around", { n: k.arm }), t("Cancel"));
  }

  /** The laying bar for one thing to do, from `x` on: its picture, what to do, and a button that ends it. */
  private drawTask(gfx: Frame["gfx"], style: EraStyle, W: number, picture: Sprite, say: string, end: string, x = 0): void {
    const y = TOP + 2;
    framePanel(gfx, style, x + 2, y, W - x - 4, LAYING_H);
    slot(gfx, style, x + 6, y + Math.floor((LAYING_H - 20) / 2), 20, 20);
    gfx.sprite(picture, x + 8 + Math.floor((16 - picture.width) / 2), y + Math.floor((LAYING_H - 20) / 2) + 2 + Math.max(0, Math.floor((16 - picture.height) / 2)));
    const left = labelButton(gfx, style, end, W - 6, y + Math.floor((LAYING_H - BUTTON_H) / 2), this.buttons, () => {
      this.laying = null;
    });
    const lines = wrap(gfx, say, left - x - 34).length;
    textLines(gfx, say, x + 30, y + 4 + Math.floor(((2 - lines) * LINE) / 2), left - x - 34, { key: style.text, shadow: style.shadow });
  }

  /**
   * The info panel (see panel.ts), sliding in from the bottom edge (the
   * left edge in the column) and out again, showing what it was about while
   * it leaves (unless that is gone). Only one fully in takes presses.
   * Returns where the bar's top is (H with none), or in the column its
   * right edge (0 with none), as they are drawn.
   */
  private drawPanel(gfx: Frame["gfx"], style: EraStyle, W: number, H: number, column: boolean): number {
    const r = this.panelReveal;
    const subject = this.panelSubject();
    const about = subject ?? this.panelFor;
    const spec = r.visible && about ? this.panelSpec(gfx, style, about) : null;
    if (!spec) {
      r.settle(false);
      this.panelFor = null;
      return column ? 0 : H;
    }
    const away = 1 - r.amount();
    // A panel on its way out takes no presses.
    const hits = subject ? this.buttons : [];
    if (column) {
      const dx = -Math.round(away * (COLUMN_W + 1));
      gfx.layer(dx, 0, 1, () => panelColumn(gfx, style, spec, hits, TOP, H - TOP));
      if (subject) this.panelBox = { x: 0, y: TOP, w: COLUMN_W, h: H - TOP };
      return COLUMN_W + dx;
    }
    const dy = Math.round(away * this.panelH);
    let top = H;
    gfx.layer(0, dy, 1, () => (top = panelBar(gfx, style, spec, hits, W, H)));
    this.panelH = H - top;
    if (subject) this.panelBox = { x: 0, y: top, w: W, h: H - top };
    return top + dy;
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
    // A structure made by merging is taken apart, not sold.
    const apart = this.apartAt(held.from);
    const r = apart ? null : refund(w, held.from);
    const ok = apart || r !== null;
    const label = apart ? t("Take apart") : r ? t("Sell") : t("Can't be sold");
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
    if (over && ok) buttonPanel(gfx, style, x, y, sw, sh);
    else framePanel(gfx, style, x, y, sw, sh, ok ? 1 : 0.8);
    const on = over && ok ? labelText(style) : { key: style.text, shadow: style.shadow };
    gfx.text(label, x + Math.floor(sw / 2), y + 6, ok ? { ...on, align: "center" } : { key: style.shadow, align: "center" });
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
    if (ec.flash > 0) gfx.cover("B", ec.flash * 0.85);
    const a = ec.title;
    if (a > 0) {
      const name = tr(this.world.cat.eras[ec.to]!.name);
      const tw = Math.max(gfx.measureText(name), gfx.measureText(t("A new era begins"))) + 24;
      const x = Math.floor((gfx.width - tw) / 2);
      const y = Math.floor(gfx.height * 0.3);
      cardPanel(gfx, style, x, y, tw, 32, a);
      gfx.text(t("A new era begins"), gfx.width / 2, y + 5, { key: style.note, shadow: style.shadow, align: "center", alpha: a, width: gfx.width - 12 });
      gfx.text(name, gfx.width / 2, y + 18, { key: style.text, shadow: style.shadow, align: "center", alpha: a, width: gfx.width - 12 });
    }
  }

  /**
   * What the info panel shows (see panel.ts) about a selected item or
   * structure, or land on offer; null when that is gone (or the land is
   * bought).
   */
  private panelSpec(gfx: Frame["gfx"], style: EraStyle, about: PanelSubject): PanelSpec | null {
    const w = this.world;
    if (about.kind === "outline") return this.outlineSpec(gfx, style, about);
    if (about.kind === "stamp") return this.stampSpec(gfx, style);
    if (about.kind === "plot") return w.plotOwned(about.px, about.py) ? null : this.plotSpec(about);
    const sel = this.whereIs(about.sel);
    if (!sel) return null;
    const s = w.structure(sel.x, sel.y);
    return s ? this.structureSpec(gfx, style, s) : this.itemSpec(w.itemAt(sel.x, sel.y), sel);
  }

  /** An outline: what belongs there, set to what, and taking it off. */
  private outlineSpec(gfx: Frame["gfx"], style: EraStyle, at: At): PanelSpec | null {
    const w = this.world;
    const o = w.outlineAt(at.x, at.y);
    if (!o || w.structureAt(at.x, at.y)) return null;
    const cat = w.cat;
    const { type, kind } = o.ref;
    const picture = (type === "spawner" ? spawnerSprite(cat, kind) : type === "container" ? containerSprite(cat, kind) : machineSprite(cat, kind)) ?? platformSprite();
    const made = o.a >= 0 ? cat.merge(o.a, o.b) : null;
    const item = o.pick >= 0 ? o.pick : made && "item" in made ? made.item : -1;
    const body: Block[] = [{ kind: "text", text: t("Outline: put one here"), lines: 2 }];
    if (item >= 0) body.push({ kind: "row", parts: [slotPart(gfx, style, itemSprite(cat, item))] });
    return { picture, title: tr(cat.structure(o.ref).name), info: () => this.showInfo({ type, kind }), body, actions: [{ label: t("Remove"), run: () => this.apply(eraseOutline(w, at)) }] };
  }

  /** The copy where it would go: what it costs there, and buying it. */
  private stampSpec(gfx: Frame["gfx"], style: EraStyle): PanelSpec | null {
    const w = this.world;
    const s = this.section;
    const at = this.stampAt;
    if (!s || !at) return null;
    const cost = sectionCost(w, s, at);
    const blocked = sectionBlocked(w, s, at).length > 0;
    const parts = [
      ...cost.money.flatMap((amount, era) => (amount > 0 ? [pricePart(gfx, style, [{ coin: coinIcon(w.cat.eras[era]!.id), amount }], [], w.currencies[era]! >= amount)] : [])),
      ...costItems(w, cost.items).map((c) => pricePart(gfx, style, [], [c])),
    ];
    const outlines = s.pieces.filter((o) => !o.bought).length;
    const body: Block[] = [{ kind: "text", text: blocked ? t("Needs free land") : outlines > 0 ? t("Outlines to fill: {n}", { n: outlines }) : t("Everything is bought"), lines: 2 }];
    if (parts.length > 0) body.push({ kind: "row", parts });
    return { picture: COPY, title: t("Copy"), body, actions: [{ label: t("Place"), dim: blocked || !canPay(w, cost), run: () => this.apply(stampSection(w, s, at)) }] };
  }

  /** An item: its level and selling it (every loose copy too). */
  private itemSpec(item: number, at: At): PanelSpec {
    const w = this.world;
    const cat = w.cat;
    const sale: Action = { label: String(salePrice(w, item)), icon: coinIcon(cat.eras[cat.era[item]!]!.id), run: () => this.apply(sell(w, at)) };
    const base = { picture: itemSprite(cat, item), title: tr(cat.name[item]!), info: () => this.showInfo({ type: "item", kind: item }) };
    const copies = looseCount(w, item);
    const all: Action[] = copies > 1 ? [{ label: t("Sell all {n}", { n: copies }), run: () => this.apply(sellAllLike(w, item)) }] : [];
    const level = cat.level[item]!;
    const about = planUse(cat, item) ?? (level >= 0 ? t("Level {n}", { n: level }) : null);
    return { ...base, body: about ? [{ kind: "text", text: about, lines: 2 }] : [], actions: [...all, sale] };
  }

  /** Wild land on offer: whose era it is and how big, and buying it in that era's currency. */
  private plotSpec(plot: { px: number; py: number }): PanelSpec {
    const w = this.world;
    const cost = plotCost(w, plot.px, plot.py);
    const era = plotEra(plot.px, plot.py);
    const buy: Action = {
      label: t("Buy {n}", { n: cost.money[era]! }),
      icon: coinIcon(w.cat.eras[era]!.id),
      dim: !canPay(w, cost),
      run: () => this.apply(buyPlot(w, plot.px, plot.py)),
    };
    // Which era's land it is says which currency buys it.
    const about = t("{era} land: {n} tiles", { era: tr(w.cat.eras[era]!.name), n: PLOT * PLOT });
    return { picture: HAMMER, pictureMax: 1, title: t("Wild land"), body: [{ kind: "text", text: about, lines: 2 }], actions: [buy] };
  }

  /**
   * A structure: what its type shows, then the same for every structure:
   * its picture slot is its lock (a padlock in the corner shows it shut or
   * open), and selling it is its last action, or it says it can't be sold.
   */
  private structureSpec(gfx: Frame["gfx"], style: EraStyle, s: Structure): PanelSpec {
    const w = this.world;
    const at = { x: s.x, y: s.y };
    const locked = s.thing.locked;
    const lock = locked ? LOCK_SHUT : LOCK_OPEN;
    const own = s.type === "spawner" ? this.spawnerSpec(s.index) : s.type === "machine" ? this.machineSpec(gfx, style, s.index) : this.containerSpec(gfx, style, s.index);
    const sale = this.sellAction(gfx, style, at);
    return {
      ...own,
      overlay: (x, y) => {
        own.overlay?.(x, y);
        gfx.sprite(lock, x + 36 - lock.width - 1, y + 36 - lock.height - 1);
      },
      onPicture: () => this.apply(setLocked(w, at, !locked)),
      info: () => this.showInfo({ type: s.type, kind: s.thing.kind, level: s.thing.level, set: s.type === "machine" ? s.thing : undefined }),
      body: sale ? own.body : [...own.body, { kind: "text", text: t("Can't be sold") }],
      actions: sale ? [...own.actions, sale] : own.actions,
    };
  }

  /**
   * Selling the structure on `at`, as a button: its price on it when paid in
   * one currency, else "Sell" with what it pays beside it; dimmed while it
   * is locked in place. Null for one that can't be sold.
   */
  private sellAction(gfx: Frame["gfx"], style: EraStyle, at: At): Action | null {
    const w = this.world;
    const cat = w.cat;
    if (this.apartAt(at)) return { label: t("Take apart"), dim: w.lockedAt(at.x, at.y), run: () => this.apply(takeApart(w, at)) };
    const r = refund(w, at);
    if (!r) return null;
    const paid = r.money.flatMap((amount, era) => (amount > 0 ? [{ coin: coinIcon(cat.eras[era]!.id), amount }] : []));
    const items = costItems(w, r.items).map((c) => ({ ...c, ok: true }));
    const dim = w.lockedAt(at.x, at.y);
    const run = () => this.apply(sellAt(w, at));
    if (paid.length <= 1 && items.length === 0) return { label: String(paid[0]?.amount ?? 0), icon: paid[0]?.coin ?? coinIcon(cat.eras[w.era]!.id), dim, run };
    return { label: t("Sell"), dim, run, extra: pricePart(gfx, style, paid, items) };
  }

  /** Whether the structure on `at` is taken apart rather than sold (see partsOf). */
  private apartAt(at: At): boolean {
    const s = this.world.structure(at.x, at.y);
    return !!s && partsOf(this.world, s) !== null;
  }

  /** Opens the info card about an item or a kind of structure, with a click. */
  private showInfo(s: InfoSubject): void {
    audio.play("button");
    this.info.show(s);
  }

  /** A spawner: its stock and refill rate. */
  private spawnerSpec(index: number): PanelSpec {
    const w = this.world;
    const cat = w.cat;
    const sp = w.spawners[index]!;
    const secs = Math.round((w.refill(sp) / TICKS_PER_SECOND) * 10) / 10;
    const body: Block[] = [
      { kind: "text", text: t("Stock {n} of {max}", { n: sp.stock, max: w.cat.spawners[sp.kind]!.stock }) },
      { kind: "text", text: t("+1 every {s} s", { s: secs }) },
    ];
    return {
      // Without its own picture, a spawner shows the first item it drops.
      picture: spawnerSprite(cat, sp.kind) ?? itemSprite(cat, cat.spawners[sp.kind]!.items[0]!),
      title: tr(cat.spawners[sp.kind]!.name),
      body,
      actions: [],
    };
  }

  /** A machine: what it uses and makes (inputs with how many it holds, an arrow, the output) and what it is doing. An energy store: the fuel it takes and its energy. */
  private machineSpec(gfx: Frame["gfx"], style: EraStyle, index: number): PanelSpec {
    const w = this.world;
    const cat = w.cat;
    const m = w.machines[index]!;
    const kind = cat.machines[m.kind]!;
    const base = { picture: machineSprite(cat, m.kind) ?? platformSprite(), title: tr(kind.name) };
    if (m.cross) {
      // What crosses it each way; it has no heading to turn.
      const status = machineStatus(w, index);
      const label = status === "waiting" ? t("Nothing to carry") : statusText(status);
      const lanes = [m, m.cross].map((l) => slotPart(gfx, style, l.load >= 0 ? itemSprite(cat, l.load) : null));
      const lead = m.cross.load >= 0 && m.cross.progress > m.progress ? m.cross : m;
      const fill = lead.load < 0 ? 0 : Math.min(1, Math.max(0, lead.progress) / w.work(m));
      return { ...base, body: [{ kind: "row", parts: [...lanes, gaugePart(gfx, style, label, fill, gauge(fill, "stuck"), status !== "working")] }], actions: [] };
    }
    if (kind.belt) {
      // What it carries, and a quarter turn clockwise.
      const status = machineStatus(w, index);
      const fill = m.load < 0 ? 0 : Math.min(1, Math.max(0, m.progress) / w.work(m));
      const label = kind.sort && m.pick < 0 ? t("Drop to set") : kind.tube > 0 && m.load < 0 && tubeTo(w, m) < 0 && !tubeExit(w, m) ? t("No other end") : status === "waiting" ? t("Nothing to carry") : statusText(status);
      const picked = kind.sort ? [slotPart(gfx, style, m.pick >= 0 ? itemSprite(cat, m.pick) : null), arrowPart(gfx)] : [];
      const parts = [...picked, slotPart(gfx, style, m.load >= 0 ? itemSprite(cat, m.load) : null), gaugePart(gfx, style, label, fill, gauge(fill, "stuck"), status !== "working")];
      const turn: Action = { label: t("Turn"), run: () => this.apply(turnBelt(w, { x: m.x, y: m.y })) };
      return { ...base, body: [{ kind: "row", parts }], actions: [turn] };
    }
    if (kind.arm > 0) {
      // What it carries, how that goes, and choosing the place it puts it.
      const status = machineStatus(w, index);
      const fill = m.load < 0 ? 0 : Math.min(1, Math.max(0, m.progress) / w.work(m));
      const label = m.pick < 0 ? t("Drop to set") : !m.to ? t("No place yet") : status === "waiting" ? t("Nothing to carry") : statusText(status);
      const parts = [slotPart(gfx, style, m.pick >= 0 ? itemSprite(cat, m.pick) : null), gaugePart(gfx, style, label, fill, gauge(fill, "stuck"), status !== "working")];
      const place: Action = { label: t("Place"), run: () => void (this.laying = "place") };
      return { ...base, body: [{ kind: "row", parts }], actions: [place] };
    }
    if (kind.pole) {
      // The energy of the grid it is on.
      const { held, cap } = gridEnergy(w, index);
      const fill = cap > 0 ? held / cap : 0;
      return { ...base, body: [{ kind: "row", parts: [gaugePart(gfx, style, cap > 0 ? t("Grid energy {n}", { n: Math.floor(held) }) : t("No generator linked"), fill, gauge(fill, "full"), cap === 0)] }], actions: [] };
    }
    if (kind.store > 0) {
      // Each fuel chain's first item.
      const fuels = cat.chains.filter((c) => burns(cat, m.kind, c.first)).map((c) => slotPart(gfx, style, itemSprite(cat, c.first)));
      const fill = Math.min(1, m.energy / w.storeCap(m));
      const energy = gaugePart(gfx, style, t("Energy {n}", { n: m.energy }), fill, gauge(fill, "full"));
      return { ...base, body: [{ kind: "row", parts: [...fuels, energy] }], actions: [] };
    }
    const parts: Part[] = m.inputs.map((id, i) => slotPart(gfx, style, itemSprite(cat, id), `${m.buffer[i]}/${m.counts[i]! * BUFFER_RUNS}`));
    if (m.inputs.length > 0) parts.push(arrowPart(gfx));
    if (m.output >= 0) parts.push(slotPart(gfx, style, itemSprite(cat, m.output)));
    const status = machineStatus(w, index);
    const fill = m.progress < 0 ? 0 : Math.min(1, m.progress / w.work(m));
    // A machine made for one item says how it gets its item while unset.
    const label = status === "unset" && kind.makes ? t("Drop to set") : statusText(status);
    parts.push(gaugePart(gfx, style, label, fill, gauge(fill, "stuck"), status !== "working"));
    return { ...base, body: [{ kind: "row", parts }], actions: [] };
  }

  /** A container: what it holds and how full it is; selling everything in it. */
  private containerSpec(gfx: Frame["gfx"], style: EraStyle, index: number): PanelSpec {
    const w = this.world;
    const cat = w.cat;
    const c = w.containers[index]!;
    const kind = cat.containers[c.kind]!;
    const cap = w.capacity(index);
    // Selling what it holds reads like selling every copy of an item, so it isn't taken for selling the container.
    const total = boxCount(c);
    const contents: Action[] = total > 0 ? [{ label: t("Sell all {n}", { n: total }), run: () => this.apply(sellContainer(w, index)) }] : [];
    // One row per kind it can hold, a free one empty.
    const body: Block[] = Array.from({ length: kind.kinds }, (_, i) => {
      const h = c.held[i];
      const n = h?.count ?? 0;
      return { kind: "row", parts: [slotPart(gfx, style, h ? itemSprite(cat, h.item) : null), gaugePart(gfx, style, `${n}/${cap}`, n / cap, gauge(n / cap, "stuck"))] };
    });
    return {
      picture: containerSprite(cat, c.kind),
      title: tr(kind.name),
      body,
      actions: contents,
    };
  }
}

/** What a machine's status is called in its panel. */
function statusText(status: MachineStatus): string {
  switch (status) {
    case "unset":
      return t("Not set");
    case "waiting":
      return t("Needs inputs");
    case "noEnergy":
      return t("Needs energy");
    case "working":
      return t("Working");
    case "blocked":
      return t("No room");
  }
}
