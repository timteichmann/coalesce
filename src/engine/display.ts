// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The display. The canvas always matches the screen's device pixels, so the
// world map can zoom freely and still look sharp (see the world renderer).
// The interface is drawn at a low logical resolution scaled up by the
// largest whole number that fits, so its pixels stay square and crisp in
// portrait and landscape alike. The logical size grows to fill the screen;
// UI anchors to its edges rather than to a fixed design box.

/** Shortest side the interface is designed for, in logical pixels. */
export const DESIGN_SHORT = 180;
/** Longest side the interface is designed for, in logical pixels. */
export const DESIGN_LONG = 320;

export interface Fit {
  /** Canvas size in device pixels. */
  readonly deviceW: number;
  readonly deviceH: number;
  /** Device pixels per logical (UI) pixel: a whole number ≥ 1. */
  readonly scale: number;
  /** Interface size in logical pixels (covers the canvas, rounding down). */
  readonly width: number;
  readonly height: number;
  readonly portrait: boolean;
}

/**
 * Fits the interface to a viewport of `cssW × cssH` CSS pixels at `dpr`.
 * The viewport is rounded to whole device pixels first: fractional ratios
 * otherwise give sizes like 1079.99 and a scale one too small.
 */
export function fit(cssW: number, cssH: number, dpr: number): Fit {
  const deviceW = Math.max(1, Math.round(cssW * dpr));
  const deviceH = Math.max(1, Math.round(cssH * dpr));
  const portrait = deviceH >= deviceW;
  const designW = portrait ? DESIGN_SHORT : DESIGN_LONG;
  const designH = portrait ? DESIGN_LONG : DESIGN_SHORT;
  const scale = Math.max(1, Math.floor(Math.min(deviceW / designW, deviceH / designH)));
  return {
    deviceW,
    deviceH,
    scale,
    width: Math.floor(deviceW / scale),
    height: Math.floor(deviceH / scale),
    portrait,
  };
}

/** Keeps a canvas sized to the window and tells listeners when the fit changes. */
export class Display {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  current: Fit;
  private readonly listeners = new Set<(fit: Fit) => void>();

  constructor(canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("canvas 2d context unavailable");
    this.canvas = canvas;
    this.ctx = ctx;
    this.current = this.measure();
    this.apply();
    const onResize = () => this.refresh();
    window.addEventListener("resize", onResize);
    window.visualViewport?.addEventListener("resize", onResize);
    // DPR changes (moving between screens, browser zoom) don't fire resize everywhere.
    this.watchDpr();
  }

  onResize(listener: (fit: Fit) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Re-measures; returns whether anything changed. */
  refresh(): boolean {
    const next = this.measure();
    const prev = this.current;
    if (
      next.deviceW === prev.deviceW &&
      next.deviceH === prev.deviceH &&
      next.scale === prev.scale
    ) {
      return false;
    }
    this.current = next;
    this.apply();
    for (const l of this.listeners) l(next);
    return true;
  }

  private measure(): Fit {
    const vv = window.visualViewport;
    const w = vv ? vv.width * vv.scale : window.innerWidth;
    const h = vv ? vv.height * vv.scale : window.innerHeight;
    return fit(w, h, window.devicePixelRatio || 1);
  }

  private apply(): void {
    const { deviceW, deviceH } = this.current;
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = deviceW;
    this.canvas.height = deviceH;
    this.canvas.style.width = `${deviceW / dpr}px`;
    this.canvas.style.height = `${deviceH / dpr}px`;
  }

  private watchDpr(): void {
    const query = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    query.addEventListener(
      "change",
      () => {
        this.refresh();
        this.watchDpr();
      },
      { once: true },
    );
  }
}
