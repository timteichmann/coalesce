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
// grows, a mark appears), only the pixels those draws touch are repainted.
// Each frame's draws are resolved once into what decides their pixels (the
// call, its arguments, transform, alpha, fill or smoothing, and clip) and
// the device box they can touch; draws that can't show (off the canvas,
// clipped away, transparent) are left out. The draws of the two frames are
// then lined up like a text diff: in order, equal with equal, so draws
// added, removed or changed anywhere stand out. The boxes of those, where
// they were and where they are now, are merged into a few rectangles and
// the whole frame is replayed clipped to each, skipping draws outside it.
// A pixel outside them is touched by the same draws in the same order as
// last frame, so it already holds what a full repaint would put there. The
// browser then rasters a few small rectangles instead of the whole canvas,
// which is what kept phones busy and hot.
// A cached image that replaces another can say where it differs (see
// derive in bake.ts): drawn where the other was, only those parts repaint.
// Frames that mostly change, or that can't be lined up (a clip that isn't
// one plain rectangle, saves left open), are repainted whole.

import { changeOf, type Baked } from "./bake.ts";
import { mark, measure } from "./debug.ts";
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
/** How far ahead (draws in both frames together) lining up looks for the next equal pair before giving up on a frame. */
const LOOKAHEAD = 48;
/** Most draw comparisons lining up may make in one frame before giving up on it (repainting it whole). */
const COMPARE_BUDGET = 40_000;
/** Numbers kept per resolved draw: transform a–f, alpha, and the clip's x0, y0, x1, y1 (exact device pixels). */
const NUM = 11;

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
  /** The clip in exact device pixels (no clip: all of the plane). */
  cx0 = -Infinity;
  cy0 = -Infinity;
  cx1 = Infinity;
  cy1 = Infinity;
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
    this.unclip();
    this.depth = 0;
    return this;
  }

  private unclip(): void {
    this.cx0 = this.cy0 = -Infinity;
    this.cx1 = this.cy1 = Infinity;
  }

  /** Narrows the clip to an exact device rectangle. */
  clip(x0: number, y0: number, x1: number, y1: number): void {
    this.cx0 = Math.max(this.cx0, x0);
    this.cy0 = Math.max(this.cy0, y0);
    this.cx1 = Math.min(this.cx1, x1);
    this.cy1 = Math.min(this.cy1, y1);
  }

  /** Copies another state's values (not its stack or clip: frames start with neither). */
  copy(o: State): this {
    this.setTransform(o.a, o.b, o.c, o.d, o.e, o.f);
    this.alpha = o.alpha;
    this.fill = o.fill;
    this.smooth = o.smooth;
    this.unclip();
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
    const i = this.depth++ * 13;
    s[i] = this.a;
    s[i + 1] = this.b;
    s[i + 2] = this.c;
    s[i + 3] = this.d;
    s[i + 4] = this.e;
    s[i + 5] = this.f;
    s[i + 6] = this.alpha;
    s[i + 7] = this.fill;
    s[i + 8] = this.smooth;
    s[i + 9] = this.cx0;
    s[i + 10] = this.cy0;
    s[i + 11] = this.cx1;
    s[i + 12] = this.cy1;
  }

  /** Like a canvas, restoring with nothing saved does nothing. */
  restore(): void {
    if (this.depth === 0) return;
    const s = this.stack;
    const i = --this.depth * 13;
    this.setTransform(s[i] as number, s[i + 1] as number, s[i + 2] as number, s[i + 3] as number, s[i + 4] as number, s[i + 5] as number);
    this.alpha = s[i + 6] as number;
    this.fill = s[i + 7]!;
    this.smooth = s[i + 8] as boolean;
    this.cx0 = s[i + 9] as number;
    this.cy0 = s[i + 10] as number;
    this.cx1 = s[i + 11] as number;
    this.cy1 = s[i + 12] as number;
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

/** A frame's draws resolved against the state they run in (see Recorder.resolve). */
class Resolved {
  /** Draws in the frame, shown or not. */
  n = 0;
  /** Index of each draw's op in the frame's values. */
  readonly at: number[] = [];
  /** NUM numbers per draw (see NUM). */
  readonly num: number[] = [];
  /** The fill a rectangle is drawn with, or whether an image is smoothed. */
  readonly style: Value[] = [];
  /** Device box each draw can touch, clipped and on the canvas, four numbers each (all 0 for a draw that can't show). */
  readonly box: number[] = [];
  /** The draws that can show, in order. */
  readonly vis: number[] = [];
  visN = 0;
  /** True when the frame can't be lined up draw by draw (an odd clip, saves left open). */
  odd = false;
  /** Marks for lining up: 1 for a shown draw left unmatched. */
  readonly loose: number[] = [];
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
  /** The current and the previous frame's draws, resolved. */
  private curR = new Resolved();
  private prevR = new Resolved();
  /** Scratch states: the current frame's end state, and one for mapping boxes. */
  private readonly sb = new State();
  private readonly sm = new State();
  private readonly want = new State();
  private readonly has = new State();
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
    // Comparing with the last frame and finding what changed, apart from the canvas calls (probe "diff").
    const diff = mark();
    const same = this.skipUnchanged && this.len === this.prevLen && this.equalToPrev();
    if (same) {
      measure("diff", diff);
      this.stats.unchanged++;
      return false;
    }
    this.resolve();
    const rects = this.skipUnchanged && this.repaintChanged ? this.findDamage() : -1;
    measure("diff", diff);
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
    const r = this.prevR;
    this.prevR = this.curR;
    this.curR = r;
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

  /** After a clipped replay the target is back in the frame's start state; this moves it to its end state `s`. */
  private settle(s: State): void {
    const t = this.target;
    t.setTransform(s.a, s.b, s.c, s.d, s.e, s.f);
    t.globalAlpha = s.alpha;
    t.fillStyle = s.fill as Draw2D["fillStyle"];
    t.imageSmoothingEnabled = s.smooth;
  }

  /**
   * Resolves the current frame's draws (see Resolved) from its start state,
   * leaving its end state in `sb`.
   */
  private resolve(): void {
    const r = this.curR;
    const s = this.sb.copy(this.curStart);
    const v = this.cur;
    r.n = 0;
    r.visN = 0;
    r.odd = false;
    // The path a clip takes: one plain rectangle, in exact device pixels.
    let paths = 0;
    let p0 = 0;
    let p1 = 0;
    let p2 = 0;
    let p3 = 0;
    let i = 0;
    while (i < this.len) {
      const op = v[i] as Op;
      switch (op) {
        case Op.Restore:
          // A restore past this frame's saves would pop the repaint clip.
          if (s.depth === 0) r.odd = true;
          s.restore();
          break;
        case Op.Begin:
          paths = 0;
          break;
        case Op.Rect: {
          // Only an axis-aligned rectangle stays one under the transform.
          if (s.b !== 0 || s.c !== 0) r.odd = true;
          const x = v[i + 1] as number;
          const y = v[i + 2] as number;
          const xa = s.a * x + s.e;
          const xb = s.a * (x + (v[i + 3] as number)) + s.e;
          const ya = s.d * y + s.f;
          const yb = s.d * (y + (v[i + 4] as number)) + s.f;
          p0 = Math.min(xa, xb);
          p1 = Math.min(ya, yb);
          p2 = Math.max(xa, xb);
          p3 = Math.max(ya, yb);
          paths++;
          break;
        }
        case Op.Clip:
          // A clip must be one rectangle, undone by a restore within the frame.
          if (paths !== 1 || s.depth === 0) r.odd = true;
          else s.clip(p0, p1, p2, p3);
          break;
        case Op.FillRect:
        case Op.Image:
        case Op.Part: {
          const k = r.n++;
          r.at[k] = i;
          const n = k * NUM;
          const num = r.num;
          num[n] = s.a;
          num[n + 1] = s.b;
          num[n + 2] = s.c;
          num[n + 3] = s.d;
          num[n + 4] = s.e;
          num[n + 5] = s.f;
          num[n + 6] = s.alpha;
          num[n + 7] = s.cx0;
          num[n + 8] = s.cy0;
          num[n + 9] = s.cx1;
          num[n + 10] = s.cy1;
          r.style[k] = op === Op.FillRect ? s.fill : s.smooth;
          const p = op === Op.Image ? i + 2 : op === Op.Part ? i + 6 : i + 1;
          const b = k * 4;
          s.box(v[p] as number, v[p + 1] as number, v[p + 2] as number, v[p + 3] as number, r.box, b);
          if (this.clipBox(r.box, b, s.cx0, s.cy0, s.cx1, s.cy1) && s.alpha > 0) r.vis[r.visN++] = k;
          break;
        }
        default:
          s.apply(op, v, i);
      }
      i += 1 + ARGS[op]!;
    }
    if (s.depth !== 0) r.odd = true;
  }

  /** Narrows box `at` of `out` to a clip (exact device pixels, widened a pixel) and the canvas; true if anything is left, else sets it to all 0. */
  private clipBox(out: number[], at: number, cx0: number, cy0: number, cx1: number, cy1: number): boolean {
    const x0 = Math.max(out[at]!, Math.floor(cx0) - 1, 0);
    const y0 = Math.max(out[at + 1]!, Math.floor(cy0) - 1, 0);
    const x1 = Math.min(out[at + 2]!, Math.ceil(cx1) + 1, this.width);
    const y1 = Math.min(out[at + 3]!, Math.ceil(cy1) + 1, this.height);
    if (x1 > x0 && y1 > y0) {
      out[at] = x0;
      out[at + 1] = y0;
      out[at + 2] = x1;
      out[at + 3] = y1;
      return true;
    }
    out[at] = out[at + 1] = out[at + 2] = out[at + 3] = 0;
    return false;
  }

  /**
   * Whether draw k of the previous frame and draw j of the current one put
   * the same pixels down: 0 no, 1 yes, 2 yes but for the parts its image
   * declares changed from the one drawn before (see derive in bake.ts).
   */
  private same(k: number, j: number): number {
    const A = this.prevR;
    const B = this.curR;
    const a = this.prev;
    const b = this.cur;
    const ia = A.at[k]!;
    const ib = B.at[j]!;
    const op = b[ib] as Op;
    if (a[ia] !== op || A.style[k] !== B.style[j]) return 0;
    const na = k * NUM;
    const nb = j * NUM;
    for (let n = 0; n < NUM; n++) if (A.num[na + n] !== B.num[nb + n]) return 0;
    const args = ARGS[op]!;
    const first = op === Op.FillRect ? 1 : 2;
    for (let m = first; m <= args; m++) if (a[ia + m] !== b[ib + m]) return 0;
    if (op === Op.FillRect || a[ia + 1] === b[ib + 1]) return 1;
    return changeOf(b[ib + 1])?.from === a[ia + 1] ? 2 : 0;
  }

  /**
   * Lines the previous frame's shown draws up with the current one's (see
   * the head of this file) and collects the boxes of those left unmatched,
   * and the declared changes of images that replaced another, into
   * `damage`, merged into rectangles. Returns how many, or -1 when the
   * whole frame must be repainted.
   */
  private findDamage(): number {
    const A = this.prevR;
    const B = this.curR;
    if (this.prevLen < 0 || this.width <= 0 || this.height <= 0 || A.odd || B.odd) return -1;
    const N = A.visN;
    const M = B.visN;
    const av = A.vis;
    const bv = B.vis;
    const al = A.loose;
    const bl = B.loose;
    for (let x = 0; x < N; x++) al[x] = 0;
    for (let y = 0; y < M; y++) bl[y] = 0;
    let count = 0;
    let budget = COMPARE_BUDGET;
    let i = 0;
    let j = 0;
    while (i < N && j < M) {
      let r = this.same(av[i]!, bv[j]!);
      budget--;
      if (r === 0) {
        // The nearest equal pair ahead, fewest draws passed over first.
        let p = 0;
        let q = 0;
        for (let d = 1; d <= LOOKAHEAD && r === 0; d++) {
          for (p = 0; p <= d; p++) {
            q = d - p;
            if (i + p >= N || j + q >= M) continue;
            budget--;
            r = this.same(av[i + p]!, bv[j + q]!);
            if (r !== 0) break;
          }
        }
        if (budget < 0) return -1;
        if (r === 0) {
          // Nothing equal near: both differ.
          al[i++] = 1;
          bl[j++] = 1;
          continue;
        }
        while (p-- > 0) al[i++] = 1;
        while (q-- > 0) bl[j++] = 1;
      }
      if (r === 2) count = this.changedParts(bv[j]!, count);
      i++;
      j++;
    }
    while (i < N) al[i++] = 1;
    while (j < M) bl[j++] = 1;
    for (let x = 0; x < N; x++) if (al[x] === 1) count = this.push(A.box, av[x]! * 4, count);
    for (let y = 0; y < M; y++) if (bl[y] === 1) count = this.push(B.box, bv[y]! * 4, count);
    count = this.clampBoxes(count);
    count = this.mergeBoxes(count);
    const dmg = this.damage;
    let area = 0;
    for (let r = 0; r < count; r++) {
      const q = r * 4;
      area += (dmg[q + 2]! - dmg[q]!) * (dmg[q + 3]! - dmg[q + 1]!);
    }
    if (!(area <= FULL_SHARE * this.width * this.height)) return -1;
    return count;
  }

  /** Adds box `at` of `boxes` to the damage; returns the new count. */
  private push(boxes: readonly number[], at: number, count: number): number {
    const d = this.damage;
    const o = count * 4;
    d[o] = boxes[at]!;
    d[o + 1] = boxes[at + 1]!;
    d[o + 2] = boxes[at + 2]!;
    d[o + 3] = boxes[at + 3]!;
    return count + 1;
  }

  /** Adds the device boxes of the parts current draw j's image declares changed (see derive); returns the new count. */
  private changedParts(j: number, count: number): number {
    const B = this.curR;
    const v = this.cur;
    const i = B.at[j]!;
    const img = v[i + 1] as Baked;
    const rects = changeOf(img)!.rects;
    const n = j * NUM;
    const num = B.num;
    const s = this.sm;
    s.setTransform(num[n]!, num[n + 1]!, num[n + 2]!, num[n + 3]!, num[n + 4]!, num[n + 5]!);
    // Image pixels to user space: the source rectangle onto the destination.
    const part = v[i] === Op.Part;
    const sx = part ? (v[i + 2] as number) : 0;
    const sy = part ? (v[i + 3] as number) : 0;
    const sw = part ? (v[i + 4] as number) : img.width;
    const sh = part ? (v[i + 5] as number) : img.height;
    const d = part ? i + 6 : i + 2;
    const dx = v[d] as number;
    const dy = v[d + 1] as number;
    const kx = (v[d + 2] as number) / sw;
    const ky = (v[d + 3] as number) / sh;
    const dmg = this.damage;
    for (let r = 0; r + 3 < rects.length; r += 4) {
      const x0 = Math.max(rects[r]!, sx);
      const y0 = Math.max(rects[r + 1]!, sy);
      const x1 = Math.min(rects[r]! + rects[r + 2]!, sx + sw);
      const y1 = Math.min(rects[r + 1]! + rects[r + 3]!, sy + sh);
      if (!(x1 > x0 && y1 > y0)) continue;
      const o = count * 4;
      s.box(dx + (x0 - sx) * kx, dy + (y0 - sy) * ky, (x1 - x0) * kx, (y1 - y0) * ky, dmg, o);
      if (this.clipBox(dmg, o, num[n + 7]!, num[n + 8]!, num[n + 9]!, num[n + 10]!)) count++;
    }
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
    const boxes = this.curR.box;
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
