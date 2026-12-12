// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The frame recorder. Scenes draw into it instead of the canvas; it notes
// every call and, at the end of the frame, compares them with the previous
// frame's. Only when something differs are the calls replayed onto the real
// canvas. A canvas left untouched spares the browser its compositing work,
// which on phones costs more than our own drawing once that is cached.
// Images compare by identity, which is why baked images are never repainted.
// The calls live in two flat arrays that are reused, so recording allocates
// nothing per frame.
//
// When a frame differs only in some draws (an animal hops, a progress bar
// grows), only the pixels those draws touch are repainted: the screen boxes
// of every changed draw, where it was and where it is now, are merged into a
// few rectangles and the whole frame is replayed clipped to each, skipping
// draws outside it. Every pixel outside them is covered by the same draws in
// the same state as last frame, so it already holds what a full repaint would
// put there. The browser then rasters a few small rectangles instead of the
// whole canvas every frame, which is what kept phones busy and hot. Frames
// that differ in shape (calls added or removed, a clip moved) or mostly
// change are repainted whole.

import type { Baked } from "./bake.ts";
import type { Draw2D } from "./gfx.ts";

const Op = {
  Fill: 0,
  Alpha: 1,
  Smooth: 2,
  FillRect: 3,
  Image: 4,
  Transform: 5,
  Save: 6,
  Restore: 7,
  Begin: 8,
  Rect: 9,
  Clip: 10,
  /** drawImage from part of an image (a sprite sheet): image, source x, y, w, h, then x, y, w, h. */
  Part: 11,
} as const;
type Op = (typeof Op)[keyof typeof Op];

/** How many arguments follow each op code. */
const ARGS: readonly number[] = [1, 1, 1, 4, 5, 6, 0, 0, 0, 4, 0, 9];

/** Above this share of the canvas, a changed frame is repainted whole. */
const FULL_SHARE = 0.5;
/** Most rectangles repainted separately in one frame; more are merged. */
const MAX_RECTS = 6;
/** Changed boxes at most this many device pixels apart are merged. */
const MERGE_GAP = 8;
/** Beyond this many changed boxes, they are merged into one without searching. */
const MAX_BOXES = 64;

type Value = number | string | boolean | Baked | CanvasGradient | CanvasPattern;

/** The canvas state draws depend on, with a save/restore stack, tracked while walking a frame's calls. */
class State {
  a = 1;
  b = 0;
  c = 0;
  d = 1;
  e = 0;
  f = 0;
  alpha = 1;
  fill: Value = "#000000";
  smooth = true;
  depth = 0;
  private readonly stack: Value[] = [];

  reset(): this {
    this.a = 1;
    this.b = 0;
    this.c = 0;
    this.d = 1;
    this.e = 0;
    this.f = 0;
    this.alpha = 1;
    this.fill = "#000000";
    this.smooth = true;
    this.depth = 0;
    return this;
  }

  /** Copies another state's values (not its stack: frames start with none). */
  copy(o: State): this {
    this.setTransform(o.a, o.b, o.c, o.d, o.e, o.f);
    this.alpha = o.alpha;
    this.fill = o.fill;
    this.smooth = o.smooth;
    this.depth = 0;
    return this;
  }

  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.a = a;
    this.b = b;
    this.c = c;
    this.d = d;
    this.e = e;
    this.f = f;
  }

  sameTransform(o: State): boolean {
    return this.a === o.a && this.b === o.b && this.c === o.c && this.d === o.d && this.e === o.e && this.f === o.f;
  }

  save(): void {
    const s = this.stack;
    const i = this.depth++ * 9;
    s[i] = this.a;
    s[i + 1] = this.b;
    s[i + 2] = this.c;
    s[i + 3] = this.d;
    s[i + 4] = this.e;
    s[i + 5] = this.f;
    s[i + 6] = this.alpha;
    s[i + 7] = this.fill;
    s[i + 8] = this.smooth;
  }

  /** Like a canvas, restoring with nothing saved does nothing. */
  restore(): void {
    if (this.depth === 0) return;
    const s = this.stack;
    const i = --this.depth * 9;
    this.setTransform(s[i] as number, s[i + 1] as number, s[i + 2] as number, s[i + 3] as number, s[i + 4] as number, s[i + 5] as number);
    this.alpha = s[i + 6] as number;
    this.fill = s[i + 7]!;
    this.smooth = s[i + 8] as boolean;
  }

  /** Applies a state op at index i of `v`. */
  apply(op: Op, v: Value[], i: number): void {
    switch (op) {
      case Op.Fill:
        this.fill = v[i + 1]!;
        break;
      case Op.Alpha:
        this.alpha = v[i + 1] as number;
        break;
      case Op.Smooth:
        this.smooth = v[i + 1] as boolean;
        break;
      case Op.Transform:
        this.setTransform(v[i + 1] as number, v[i + 2] as number, v[i + 3] as number, v[i + 4] as number, v[i + 5] as number, v[i + 6] as number);
        break;
      case Op.Save:
        this.save();
        break;
      case Op.Restore:
        this.restore();
        break;
    }
  }

  /**
   * Writes the device-pixel box a draw of (x, y, w, h) can touch into
   * out[at..at+3] as x0, y0, x1, y1, a pixel wider than its rounded edges.
   */
  box(x: number, y: number, w: number, h: number, out: number[], at: number): void {
    const { a, b, c, d, e, f } = this;
    const x0 = a * x + c * y + e;
    const y0 = b * x + d * y + f;
    const x1 = x0 + a * w;
    const y1 = y0 + b * w;
    const x2 = x0 + c * h;
    const y2 = y0 + d * h;
    const x3 = x1 + c * h;
    const y3 = y1 + d * h;
    out[at] = Math.floor(Math.min(x0, x1, x2, x3)) - 1;
    out[at + 1] = Math.floor(Math.min(y0, y1, y2, y3)) - 1;
    out[at + 2] = Math.ceil(Math.max(x0, x1, x2, x3)) + 1;
    out[at + 3] = Math.ceil(Math.max(y0, y1, y2, y3)) + 1;
  }
}

export class Recorder implements Draw2D {
  private readonly target: Draw2D;
  private cur: Value[] = [];
  private prev: Value[] = [];
  private len = 0;
  private prevLen = -1;
  private fill: Draw2D["fillStyle"] = "#000000";
  private alpha = 1;
  private smooth = true;
  /** When false, every frame is replayed (the ?noskip experiment). */
  skipUnchanged = true;
  /** When false, a changed frame is always repainted whole (the ?nodamage experiment). */
  repaintChanged = true;
  /**
   * Presented frames, frames skipped as unchanged, and the canvas share
   * repainted, summed over presented frames (1 per whole repaint).
   */
  readonly stats = { presented: 0, unchanged: 0, painted: 0 };
  private width = 0;
  private height = 0;
  /** The target's state when the previous and the current frame started. */
  private prevStart = new State();
  private curStart = new State();
  /** Scratch states for comparing and replaying. */
  private readonly sa = new State();
  private readonly sb = new State();
  private readonly want = new State();
  private readonly has = new State();
  /** Device box of each draw of the current frame, four numbers each. */
  private readonly boxes: number[] = [];
  /** Changed boxes, then the merged rectangles to repaint, four numbers each. */
  private readonly damage: number[] = [];

  constructor(target: Draw2D) {
    this.target = target;
  }

  /** Values recorded for the current (or just ended) frame, for the perf overlay. */
  get size(): number {
    return this.len;
  }

  /** The canvas size in device pixels; repainting only what changed needs it. */
  setSize(width: number, height: number): void {
    this.width = width;
    this.height = height;
  }

  /** Forgets the last frame, so the next one is replayed (after a resize clears the canvas). */
  invalidate(): void {
    this.prevLen = -1;
    // A resized canvas is back to its default state.
    this.curStart.reset();
  }

  /** Starts recording a frame. */
  begin(): void {
    this.len = 0;
  }

  /** Ends the frame; replays it, or the part that changed, if it differs. Returns whether it was presented. */
  end(): boolean {
    const same = this.skipUnchanged && this.len === this.prevLen && this.equalToPrev();
    if (same) {
      this.stats.unchanged++;
      return false;
    }
    const rects = this.skipUnchanged && this.repaintChanged ? this.findDamage() : -1;
    if (rects === 0) {
      // Different calls, same pixels (say, a state set twice).
      this.settle(this.sb);
      this.swap();
      this.stats.unchanged++;
      return false;
    }
    if (rects > 0) {
      let area = 0;
      for (let r = 0; r < rects; r++) {
        const i = r * 4;
        area += (this.damage[i + 2]! - this.damage[i]!) * (this.damage[i + 3]! - this.damage[i + 1]!);
        this.replayClipped(i);
      }
      this.settle(this.sb);
      this.stats.painted += area / (this.width * this.height);
    } else {
      this.replay();
      this.endState(this.sb);
      this.stats.painted += 1;
    }
    this.swap();
    this.stats.presented++;
    return true;
  }

  /** Makes the frame just presented the one the next is compared with; `sb` holds its end state. */
  private swap(): void {
    const t = this.prev;
    this.prev = this.cur;
    this.cur = t;
    this.prevLen = this.len;
    const s = this.prevStart;
    this.prevStart = this.curStart;
    this.curStart = s.copy(this.sb);
  }

  private equalToPrev(): boolean {
    const a = this.cur;
    const b = this.prev;
    for (let i = 0; i < this.len; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  /** Walks the current frame's state calls from its start state into `s`. */
  private endState(s: State): void {
    s.copy(this.curStart);
    const a = this.cur;
    for (let i = 0; i < this.len; i += 1 + ARGS[a[i] as Op]!) s.apply(a[i] as Op, a, i);
  }

  /** After a clipped replay the target is back in the frame's start state; this moves it to its end state `s`. */
  private settle(s: State): void {
    const t = this.target;
    t.setTransform(s.a, s.b, s.c, s.d, s.e, s.f);
    t.globalAlpha = s.alpha;
    t.fillStyle = s.fill as Draw2D["fillStyle"];
    t.imageSmoothingEnabled = s.smooth;
  }

  private sameArgs(i: number, n: number): boolean {
    const a = this.cur;
    const b = this.prev;
    for (let k = i + 1; k <= i + n; k++) if (a[k] !== b[k]) return false;
    return true;
  }

  /**
   * Compares the frame with the previous one draw by draw and collects the
   * rectangles to repaint into `damage`. Returns how many, or -1 when the
   * whole frame must be repainted. Leaves the frame's end state in `sb`.
   */
  private findDamage(): number {
    const n = this.len;
    if (n !== this.prevLen || this.width <= 0 || this.height <= 0) return -1;
    // Each frame starts from the state the one before left; a draw that
    // leans on a different inherited state counts as changed below.
    const sa = this.sa.copy(this.prevStart);
    const sb = this.sb.copy(this.curStart);
    const a = this.prev;
    const b = this.cur;
    const boxes = this.boxes;
    const dmg = this.damage;
    let count = 0;
    let draws = 0;
    let i = 0;
    while (i < n) {
      const op = b[i] as Op;
      if (a[i] !== op) return -1;
      const args = ARGS[op]!;
      switch (op) {
        case Op.Restore:
          // A restore past this frame's saves would pop the repaint clip.
          if (sb.depth === 0) return -1;
          sa.restore();
          sb.restore();
          break;
        case Op.Begin:
        case Op.Clip:
          break;
        case Op.Rect:
          // A clip that moved changes what every draw inside it shows.
          if (!this.sameArgs(i, args) || !sa.sameTransform(sb)) return -1;
          break;
        case Op.FillRect:
        case Op.Image:
        case Op.Part: {
          const at = draws++ * 4;
          // An image's position follows the image itself (and its source rectangle).
          const p = op === Op.Image ? i + 2 : op === Op.Part ? i + 6 : i + 1;
          sb.box(b[p] as number, b[p + 1] as number, b[p + 2] as number, b[p + 3] as number, boxes, at);
          const same =
            this.sameArgs(i, args) && sa.alpha === sb.alpha && sa.sameTransform(sb) && (op === Op.FillRect ? sa.fill === sb.fill : sa.smooth === sb.smooth);
          if (!same) {
            // Where it is now and where it was.
            const j = count * 4;
            for (let k = 0; k < 4; k++) dmg[j + k] = boxes[at + k]!;
            sa.box(a[p] as number, a[p + 1] as number, a[p + 2] as number, a[p + 3] as number, dmg, j + 4);
            count += 2;
          }
          break;
        }
        default:
          sa.apply(op, a, i);
          sb.apply(op, b, i);
      }
      i += 1 + args;
    }
    if (sb.depth !== 0) return -1;
    count = this.clampBoxes(count);
    count = this.mergeBoxes(count);
    let area = 0;
    for (let r = 0; r < count; r++) {
      const j = r * 4;
      area += (dmg[j + 2]! - dmg[j]!) * (dmg[j + 3]! - dmg[j + 1]!);
    }
    if (!(area <= FULL_SHARE * this.width * this.height)) return -1;
    return count;
  }

  /** Clips boxes to the canvas and drops empty ones (and any that aren't finite). */
  private clampBoxes(count: number): number {
    const d = this.damage;
    let out = 0;
    for (let r = 0; r < count; r++) {
      const i = r * 4;
      const x0 = Math.max(0, d[i]!);
      const y0 = Math.max(0, d[i + 1]!);
      const x1 = Math.min(this.width, d[i + 2]!);
      const y1 = Math.min(this.height, d[i + 3]!);
      if (!(x1 > x0 && y1 > y0)) continue;
      const o = out++ * 4;
      d[o] = x0;
      d[o + 1] = y0;
      d[o + 2] = x1;
      d[o + 3] = y1;
    }
    return out;
  }

  /**
   * Merges boxes that touch or nearly do, then, while there are too many,
   * the pair whose union adds the least area.
   */
  private mergeBoxes(count: number): number {
    const d = this.damage;
    const union = (i: number, j: number) => {
      d[i] = Math.min(d[i]!, d[j]!);
      d[i + 1] = Math.min(d[i + 1]!, d[j + 1]!);
      d[i + 2] = Math.max(d[i + 2]!, d[j + 2]!);
      d[i + 3] = Math.max(d[i + 3]!, d[j + 3]!);
    };
    const remove = (j: number) => {
      const last = (count - 1) * 4;
      for (let k = 0; k < 4; k++) d[j + k] = d[last + k]!;
      count--;
    };
    const areaOf = (x0: number, y0: number, x1: number, y1: number) => (x1 - x0) * (y1 - y0);
    if (count > MAX_BOXES) {
      for (let r = count - 1; r > 0; r--) union(0, r * 4);
      return 1;
    }
    let merged = true;
    while (merged) {
      merged = false;
      for (let r = 0; r < count && !merged; r++) {
        for (let s = r + 1; s < count; s++) {
          const i = r * 4;
          const j = s * 4;
          if (d[i]! - MERGE_GAP <= d[j + 2]! && d[j]! - MERGE_GAP <= d[i + 2]! && d[i + 1]! - MERGE_GAP <= d[j + 3]! && d[j + 1]! - MERGE_GAP <= d[i + 3]!) {
            union(i, j);
            remove(j);
            merged = true;
            break;
          }
        }
      }
    }
    while (count > MAX_RECTS) {
      let best = Infinity;
      let bi = 0;
      let bj = 4;
      for (let r = 0; r < count; r++) {
        for (let s = r + 1; s < count; s++) {
          const i = r * 4;
          const j = s * 4;
          const grow =
            areaOf(Math.min(d[i]!, d[j]!), Math.min(d[i + 1]!, d[j + 1]!), Math.max(d[i + 2]!, d[j + 2]!), Math.max(d[i + 3]!, d[j + 3]!)) -
            areaOf(d[i]!, d[i + 1]!, d[i + 2]!, d[i + 3]!) -
            areaOf(d[j]!, d[j + 1]!, d[j + 2]!, d[j + 3]!);
          if (grow < best) {
            best = grow;
            bi = i;
            bj = j;
          }
        }
      }
      union(bi, bj);
      remove(bj);
    }
    return count;
  }

  // One writer per arity, so recording never allocates an argument array.
  private op0(op: Op): void {
    this.cur[this.len++] = op;
  }
  private op1(op: Op, a: Value): void {
    const c = this.cur;
    c[this.len++] = op;
    c[this.len++] = a;
  }
  private op4(op: Op, a: Value, b: Value, d: Value, e: Value): void {
    const c = this.cur;
    c[this.len++] = op;
    c[this.len++] = a;
    c[this.len++] = b;
    c[this.len++] = d;
    c[this.len++] = e;
  }

  private replay(): void {
    const t = this.target;
    const a = this.cur;
    let i = 0;
    while (i < this.len) {
      const op = a[i] as Op;
      switch (op) {
        case Op.Fill:
          t.fillStyle = a[i + 1] as string;
          break;
        case Op.Alpha:
          t.globalAlpha = a[i + 1] as number;
          break;
        case Op.Smooth:
          t.imageSmoothingEnabled = a[i + 1] as boolean;
          break;
        case Op.FillRect:
          t.fillRect(a[i + 1] as number, a[i + 2] as number, a[i + 3] as number, a[i + 4] as number);
          break;
        case Op.Image:
          t.drawImage(a[i + 1] as Baked, a[i + 2] as number, a[i + 3] as number, a[i + 4] as number, a[i + 5] as number);
          break;
        case Op.Part:
          this.part(a, i);
          break;
        case Op.Transform:
          t.setTransform(a[i + 1] as number, a[i + 2] as number, a[i + 3] as number, a[i + 4] as number, a[i + 5] as number, a[i + 6] as number);
          break;
        case Op.Save:
          t.save();
          break;
        case Op.Restore:
          t.restore();
          break;
        case Op.Begin:
          t.beginPath();
          break;
        case Op.Rect:
          t.rect(a[i + 1] as number, a[i + 2] as number, a[i + 3] as number, a[i + 4] as number);
          break;
        case Op.Clip:
          t.clip();
          break;
      }
      i += 1 + ARGS[op]!;
    }
  }

  /**
   * Replays the frame clipped to damage rectangle `at`, leaving out draws
   * outside it. State is set lazily, only before a draw that needs it, so
   * the skipped draws cost the browser nothing either. Leaves the target
   * in the frame's start state.
   */
  private replayClipped(at: number): void {
    const t = this.target;
    const d = this.damage;
    const x0 = d[at]!;
    const y0 = d[at + 1]!;
    const x1 = d[at + 2]!;
    const y1 = d[at + 3]!;
    const boxes = this.boxes;
    const want = this.want.copy(this.curStart);
    const has = this.has.copy(this.curStart);
    t.save();
    t.setTransform(1, 0, 0, 1, 0, 0);
    has.setTransform(1, 0, 0, 1, 0, 0);
    t.beginPath();
    t.rect(x0, y0, x1 - x0, y1 - y0);
    t.clip();
    const syncTransform = () => {
      if (has.sameTransform(want)) return;
      t.setTransform(want.a, want.b, want.c, want.d, want.e, want.f);
      has.setTransform(want.a, want.b, want.c, want.d, want.e, want.f);
    };
    const a = this.cur;
    let draws = 0;
    let i = 0;
    while (i < this.len) {
      const op = a[i] as Op;
      switch (op) {
        case Op.Fill:
        case Op.Alpha:
        case Op.Smooth:
        case Op.Transform:
          want.apply(op, a, i);
          break;
        case Op.Save:
          t.save();
          want.save();
          has.save();
          break;
        case Op.Restore:
          t.restore();
          want.restore();
          has.restore();
          break;
        case Op.Begin:
          t.beginPath();
          break;
        case Op.Rect:
          syncTransform();
          t.rect(a[i + 1] as number, a[i + 2] as number, a[i + 3] as number, a[i + 4] as number);
          break;
        case Op.Clip:
          t.clip();
          break;
        case Op.FillRect:
        case Op.Image:
        case Op.Part: {
          const b = draws++ * 4;
          if (boxes[b]! >= x1 || boxes[b + 2]! <= x0 || boxes[b + 1]! >= y1 || boxes[b + 3]! <= y0) break;
          syncTransform();
          if (has.alpha !== want.alpha) t.globalAlpha = has.alpha = want.alpha;
          if (op === Op.FillRect) {
            if (has.fill !== want.fill) t.fillStyle = (has.fill = want.fill) as Draw2D["fillStyle"];
            t.fillRect(a[i + 1] as number, a[i + 2] as number, a[i + 3] as number, a[i + 4] as number);
          } else {
            if (has.smooth !== want.smooth) t.imageSmoothingEnabled = has.smooth = want.smooth;
            if (op === Op.Part) this.part(a, i);
            else t.drawImage(a[i + 1] as Baked, a[i + 2] as number, a[i + 3] as number, a[i + 4] as number, a[i + 5] as number);
          }
          break;
        }
      }
      i += 1 + ARGS[op]!;
    }
    t.restore();
  }

  // Draw2D: state is tracked so getters answer like a real context.
  get fillStyle(): Draw2D["fillStyle"] {
    return this.fill;
  }
  set fillStyle(v: Draw2D["fillStyle"]) {
    this.fill = v;
    this.op1(Op.Fill, v);
  }
  get globalAlpha(): number {
    return this.alpha;
  }
  set globalAlpha(v: number) {
    this.alpha = v;
    this.op1(Op.Alpha, v);
  }
  get imageSmoothingEnabled(): boolean {
    return this.smooth;
  }
  set imageSmoothingEnabled(v: boolean) {
    this.smooth = v;
    this.op1(Op.Smooth, v);
  }
  fillRect(x: number, y: number, w: number, h: number): void {
    this.op4(Op.FillRect, x, y, w, h);
  }
  drawImage(image: Baked, dx: number, dy: number, dw: number, dh: number): void;
  drawImage(image: Baked, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number): void;
  drawImage(image: Baked, a: number, b: number, c: number, d: number, dx?: number, dy?: number, dw?: number, dh?: number): void {
    if (dx === undefined) {
      this.op4(Op.Image, image, a, b, c);
      this.cur[this.len++] = d;
      return;
    }
    this.op4(Op.Part, image, a, b, c);
    const v = this.cur;
    v[this.len++] = d;
    v[this.len++] = dx;
    v[this.len++] = dy!;
    v[this.len++] = dw!;
    v[this.len++] = dh!;
  }

  /** Replays the Part op at index i of `a`. */
  private part(a: Value[], i: number): void {
    const n = (k: number) => a[i + k] as number;
    this.target.drawImage(a[i + 1] as Baked, n(2), n(3), n(4), n(5), n(6), n(7), n(8), n(9));
  }
  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    this.op4(Op.Transform, a, b, c, d);
    this.cur[this.len++] = e;
    this.cur[this.len++] = f;
  }
  save(): void {
    this.op0(Op.Save);
  }
  restore(): void {
    this.op0(Op.Restore);
  }
  beginPath(): void {
    this.op0(Op.Begin);
  }
  rect(x: number, y: number, w: number, h: number): void {
    this.op4(Op.Rect, x, y, w, h);
  }
  clip(): void {
    this.op0(Op.Clip);
  }
}
