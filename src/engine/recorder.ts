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
} as const;
type Op = (typeof Op)[keyof typeof Op];

/** How many arguments follow each op code. */
const ARGS: readonly number[] = [1, 1, 1, 4, 5, 6, 0, 0, 0, 4, 0];

type Value = number | string | boolean | Baked | CanvasGradient | CanvasPattern;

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
  readonly stats = { presented: 0, unchanged: 0 };

  constructor(target: Draw2D) {
    this.target = target;
  }

  /** Values recorded for the current (or just ended) frame, for the perf overlay. */
  get size(): number {
    return this.len;
  }

  /** Forgets the last frame, so the next one is replayed (after a resize clears the canvas). */
  invalidate(): void {
    this.prevLen = -1;
  }

  /** Starts recording a frame. */
  begin(): void {
    this.len = 0;
  }

  /** Ends the frame; replays it if it differs. Returns whether it was presented. */
  end(): boolean {
    const same = this.skipUnchanged && this.len === this.prevLen && this.equalToPrev();
    if (same) {
      this.stats.unchanged++;
      return false;
    }
    this.replay();
    const t = this.prev;
    this.prev = this.cur;
    this.cur = t;
    this.prevLen = this.len;
    this.stats.presented++;
    return true;
  }

  private equalToPrev(): boolean {
    const a = this.cur;
    const b = this.prev;
    for (let i = 0; i < this.len; i++) if (a[i] !== b[i]) return false;
    return true;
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
  drawImage(image: Baked, dx: number, dy: number, dw: number, dh: number): void {
    this.op4(Op.Image, image, dx, dy, dw);
    this.cur[this.len++] = dh;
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
