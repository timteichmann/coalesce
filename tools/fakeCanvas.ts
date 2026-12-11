// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A software canvas: just enough of Canvas 2D, in plain TypeScript, for the
// game to draw in tests without a browser. Fills and nearest-neighbour
// image draws, globalAlpha, axis-aligned transforms (scale, translate,
// mirror), rectangular clips, and image data. A pixel is covered when its
// centre lies inside the shape, like a real canvas without smoothing.
// Smoothed scaling is drawn nearest-neighbour too: shots compare layout and
// colour, not filtering.

import { setCanvasFactory } from "../src/engine/bake.ts";

type Matrix = [number, number, number, number, number, number];

interface State {
  fillStyle: string;
  globalAlpha: number;
  imageSmoothingEnabled: boolean;
  transform: Matrix;
  clip: [number, number, number, number] | null;
}

function parseColour(s: string): [number, number, number, number] {
  let m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(s);
  if (m) return [parseInt(m[1]!, 16), parseInt(m[2]!, 16), parseInt(m[3]!, 16), 1];
  m = /^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/.exec(s);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
  throw new Error(`fake canvas: unsupported colour "${s}"`);
}

export class FakeCanvas {
  width: number;
  height: number;
  data: Uint8ClampedArray;
  private ctx: FakeContext | null = null;

  constructor(width: number, height: number) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.data = new Uint8ClampedArray(this.width * this.height * 4);
  }

  getContext(kind: string): FakeContext | null {
    if (kind !== "2d") return null;
    return (this.ctx ??= new FakeContext(this));
  }

  /** Resizes and clears, like assigning width/height on a real canvas. */
  resize(width: number, height: number): void {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.data = new Uint8ClampedArray(this.width * this.height * 4);
    this.ctx?.reset();
  }

  pixel(x: number, y: number): [number, number, number, number] {
    const i = (y * this.width + x) * 4;
    return [this.data[i]!, this.data[i + 1]!, this.data[i + 2]!, this.data[i + 3]!];
  }
}

function freshState(): State {
  return { fillStyle: "#000000", globalAlpha: 1, imageSmoothingEnabled: true, transform: [1, 0, 0, 1, 0, 0], clip: null };
}

export class FakeContext {
  readonly canvas: FakeCanvas;
  private s: State = freshState();
  private stack: State[] = [];
  private path: [number, number, number, number][] = [];

  constructor(canvas: FakeCanvas) {
    this.canvas = canvas;
  }

  reset(): void {
    this.s = freshState();
    this.stack = [];
    this.path = [];
  }

  get fillStyle(): string {
    return this.s.fillStyle;
  }
  set fillStyle(v: string) {
    if (typeof v !== "string") throw new Error("fake canvas: only colour fill styles");
    this.s.fillStyle = v;
  }
  get globalAlpha(): number {
    return this.s.globalAlpha;
  }
  set globalAlpha(v: number) {
    if (Number.isFinite(v) && v >= 0 && v <= 1) this.s.globalAlpha = v;
  }
  get imageSmoothingEnabled(): boolean {
    return this.s.imageSmoothingEnabled;
  }
  set imageSmoothingEnabled(v: boolean) {
    this.s.imageSmoothingEnabled = v;
  }

  save(): void {
    this.stack.push({ ...this.s, transform: [...this.s.transform] as Matrix });
  }
  restore(): void {
    const prev = this.stack.pop();
    if (prev) this.s = prev;
  }

  setTransform(a: number, b: number, c: number, d: number, e: number, f: number): void {
    if (b !== 0 || c !== 0) throw new Error("fake canvas: only axis-aligned transforms");
    this.s.transform = [a, b, c, d, e, f];
  }
  resetTransform(): void {
    this.s.transform = [1, 0, 0, 1, 0, 0];
  }
  translate(x: number, y: number): void {
    const t = this.s.transform;
    t[4] += t[0] * x;
    t[5] += t[3] * y;
  }
  scale(x: number, y: number): void {
    const t = this.s.transform;
    t[0] *= x;
    t[3] *= y;
  }

  beginPath(): void {
    this.path = [];
  }
  rect(x: number, y: number, w: number, h: number): void {
    this.path.push(this.toDevice(x, y, w, h));
  }
  clip(): void {
    let box: [number, number, number, number] = this.s.clip ?? [0, 0, this.canvas.width, this.canvas.height];
    for (const r of this.path) box = intersect(box, r);
    this.s.clip = box;
  }

  clearRect(x: number, y: number, w: number, h: number): void {
    const [x0, y0, x1, y1] = this.cover(this.toDevice(x, y, w, h));
    for (let py = y0; py < y1; py++) this.canvas.data.fill(0, (py * this.canvas.width + x0) * 4, (py * this.canvas.width + x1) * 4);
  }

  fillRect(x: number, y: number, w: number, h: number): void {
    const [r, g, b, a] = parseColour(this.s.fillStyle);
    const alpha = a * this.s.globalAlpha;
    if (alpha <= 0) return;
    const [x0, y0, x1, y1] = this.cover(this.toDevice(x, y, w, h));
    for (let py = y0; py < y1; py++) for (let px = x0; px < x1; px++) this.blend(px, py, r, g, b, alpha);
  }

  drawImage(img: FakeCanvas, ...args: number[]): void {
    if (!(img instanceof FakeCanvas)) throw new Error("fake canvas: can only draw fake canvases");
    let sx = 0, sy = 0, sw = img.width, sh = img.height, dx: number, dy: number, dw: number, dh: number;
    if (args.length === 2) [dx, dy] = args as [number, number], (dw = img.width), (dh = img.height);
    else if (args.length === 4) [dx, dy, dw, dh] = args as [number, number, number, number];
    else if (args.length === 8) [sx, sy, sw, sh, dx, dy, dw, dh] = args as [number, number, number, number, number, number, number, number];
    else throw new Error("fake canvas: bad drawImage arguments");
    if (dw === 0 || dh === 0) return;
    const t = this.s.transform;
    // Device-space position of the destination's top-left and its size (may be negative when mirrored).
    const ox = t[0] * dx + t[4];
    const oy = t[3] * dy + t[5];
    const ow = t[0] * dw;
    const oh = t[3] * dh;
    const [x0, y0, x1, y1] = this.cover([Math.min(ox, ox + ow), Math.min(oy, oy + oh), Math.max(ox, ox + ow), Math.max(oy, oy + oh)]);
    const ga = this.s.globalAlpha;
    for (let py = y0; py < y1; py++) {
      const v = (py + 0.5 - oy) / oh;
      const srcY = Math.floor(sy + v * sh);
      if (srcY < 0 || srcY >= img.height) continue;
      for (let px = x0; px < x1; px++) {
        const u = (px + 0.5 - ox) / ow;
        const srcX = Math.floor(sx + u * sw);
        if (srcX < 0 || srcX >= img.width) continue;
        const i = (srcY * img.width + srcX) * 4;
        const a = (img.data[i + 3]! / 255) * ga;
        if (a > 0) this.blend(px, py, img.data[i]!, img.data[i + 1]!, img.data[i + 2]!, a);
      }
    }
  }

  getImageData(x: number, y: number, w: number, h: number): { width: number; height: number; data: Uint8ClampedArray } {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const sx = x + px, sy = y + py;
        if (sx < 0 || sy < 0 || sx >= this.canvas.width || sy >= this.canvas.height) continue;
        const si = (sy * this.canvas.width + sx) * 4;
        out.set(this.canvas.data.subarray(si, si + 4), (py * w + px) * 4);
      }
    }
    return { width: w, height: h, data: out };
  }

  putImageData(img: { width: number; height: number; data: Uint8ClampedArray }, x: number, y: number): void {
    for (let py = 0; py < img.height; py++) {
      for (let px = 0; px < img.width; px++) {
        const dx = x + px, dy = y + py;
        if (dx < 0 || dy < 0 || dx >= this.canvas.width || dy >= this.canvas.height) continue;
        const si = (py * img.width + px) * 4;
        this.canvas.data.set(img.data.subarray(si, si + 4), (dy * this.canvas.width + dx) * 4);
      }
    }
  }

  private toDevice(x: number, y: number, w: number, h: number): [number, number, number, number] {
    const t = this.s.transform;
    const ax = t[0] * x + t[4], bx = t[0] * (x + w) + t[4];
    const ay = t[3] * y + t[5], by = t[3] * (y + h) + t[5];
    return [Math.min(ax, bx), Math.min(ay, by), Math.max(ax, bx), Math.max(ay, by)];
  }

  /** Pixel range whose centres lie in a device rect, clipped. */
  private cover(r: [number, number, number, number]): [number, number, number, number] {
    const box = intersect(r, this.s.clip ?? [0, 0, this.canvas.width, this.canvas.height]);
    const x0 = Math.max(0, Math.ceil(box[0] - 0.5));
    const y0 = Math.max(0, Math.ceil(box[1] - 0.5));
    const x1 = Math.min(this.canvas.width, Math.ceil(box[2] - 0.5));
    const y1 = Math.min(this.canvas.height, Math.ceil(box[3] - 0.5));
    return [x0, y0, Math.max(x0, x1), Math.max(y0, y1)];
  }

  private blend(px: number, py: number, r: number, g: number, b: number, a: number): void {
    const d = this.canvas.data;
    const i = (py * this.canvas.width + px) * 4;
    const da = d[i + 3]! / 255;
    const oa = a + da * (1 - a);
    if (oa <= 0) return;
    d[i] = (r * a + d[i]! * da * (1 - a)) / oa;
    d[i + 1] = (g * a + d[i + 1]! * da * (1 - a)) / oa;
    d[i + 2] = (b * a + d[i + 2]! * da * (1 - a)) / oa;
    d[i + 3] = oa * 255;
  }
}

function intersect(a: [number, number, number, number], b: [number, number, number, number]): [number, number, number, number] {
  return [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
}

/** Makes bake() and surface() use software canvases. */
export function installFakeCanvas(): void {
  setCanvasFactory((w, h) => new FakeCanvas(w, h));
}
