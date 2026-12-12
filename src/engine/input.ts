// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Input through Pointer Events (touch, mouse, pen) and the mouse wheel.
// One finger taps and drags; a second finger cancels that and starts a
// pinch, which pans and zooms the map. A pinch only pans until the fingers
// spread or close by more than PINCH_DEAD_ZONE, so a two-finger pan doesn't
// drift the zoom; past that it zooms smoothly on from the edge of the dead
// zone, for the rest of the gesture. After a pinch nothing new starts
// until every finger is up, so a leftover finger never jumps into a drag.
// Positions come in two forms: logical (interface) pixels for UI hit tests,
// and device pixels for the freely zooming world.

export interface PointerAt {
  /** Logical (interface) pixels. */
  readonly x: number;
  readonly y: number;
  /** Device pixels. */
  readonly dx: number;
  readonly dy: number;
  /** From a mouse (not a finger or pen). */
  readonly mouse?: boolean;
}

export interface InputHandler {
  /** Returns true when it handled the press, so nothing beneath sees it. */
  pointerDown?(p: PointerAt): boolean | void;
  pointerMove?(p: PointerAt): void;
  pointerUp?(p: PointerAt): void;
  /** The press ended without a release, e.g. a second finger came down. */
  pointerCancel?(): void;
  /** Two fingers came down: a pinch starts. */
  pinchStart?(): void;
  /**
   * A pinch step: zoom by `ratio` about the device-pixel point (cx, cy),
   * after panning by (panX, panY) device pixels.
   */
  pinch?(cx: number, cy: number, ratio: number, panX: number, panY: number): void;
  /** Mouse wheel at a device-pixel point; positive `steps` zooms out. */
  wheel?(cx: number, cy: number, steps: number): void;
}

/** Device pixels a press may move and still count as a tap, everywhere: on the map and in lists alike. */
export const TAP_SLOP = 12;

/** Whether a press from `start` has moved past TAP_SLOP to `p`. */
export function beyondTap(start: PointerAt, p: PointerAt): boolean {
  return Math.hypot(p.dx - start.dx, p.dy - start.dy) > TAP_SLOP;
}

type Mode = "idle" | "press" | "pinch" | "drain";

/** How far the finger spread must change (as a fraction) before a pinch starts zooming. */
export const PINCH_DEAD_ZONE = 0.5;

/** The gesture state machine, free of the DOM so it can be tested. */
export class Gestures {
  private readonly points = new Map<number, { x: number; y: number }>();
  private mode: Mode = "idle";
  private primary = -1;
  private last = { cx: 0, cy: 0, dist: 1 };
  /** Finger spread when the pinch began, and whether it has left the dead zone. */
  private startDist = 1;
  private zooming = false;
  /** Whether the press in progress comes from a mouse. */
  private mouse = false;
  private readonly handler: () => InputHandler | null;
  private readonly scale: () => number;

  constructor(handler: () => InputHandler | null, scale: () => number) {
    this.handler = handler;
    this.scale = scale;
  }

  down(id: number, x: number, y: number, mouse = false): void {
    this.points.set(id, { x, y });
    if (this.mode === "idle" && this.points.size === 1) {
      this.mode = "press";
      this.primary = id;
      this.mouse = mouse;
      this.handler()?.pointerDown?.(this.at(x, y));
    } else if ((this.mode === "press" || this.mode === "drain") && this.points.size === 2) {
      if (this.mode === "press") this.handler()?.pointerCancel?.();
      this.mode = "pinch";
      this.startPinch();
    }
  }

  move(id: number, x: number, y: number): void {
    const p = this.points.get(id);
    if (!p) return;
    p.x = x;
    p.y = y;
    if (this.mode === "press" && id === this.primary) {
      this.handler()?.pointerMove?.(this.at(x, y));
    } else if (this.mode === "pinch") {
      const now = this.measure();
      if (!this.zooming && this.startDist > 0) {
        const spread = now.dist / this.startDist;
        const edge = 1 + PINCH_DEAD_ZONE;
        if (spread > edge || spread < 1 / edge) {
          // Leaving the dead zone: zoom on from its edge, so the view doesn't jump.
          this.zooming = true;
          this.last.dist = this.startDist * (spread > 1 ? edge : 1 / edge);
        }
      }
      const ratio = this.zooming && this.last.dist > 0 ? now.dist / this.last.dist : 1;
      this.handler()?.pinch?.(now.cx, now.cy, ratio, now.cx - this.last.cx, now.cy - this.last.cy);
      this.last = now;
    }
  }

  up(id: number, x: number, y: number): void {
    if (!this.points.delete(id)) return;
    if (this.mode === "press" && id === this.primary) {
      this.handler()?.pointerUp?.(this.at(x, y));
    }
    this.settle();
  }

  cancel(id: number): void {
    if (!this.points.delete(id)) return;
    if (this.mode === "press" && id === this.primary) this.handler()?.pointerCancel?.();
    this.settle();
  }

  wheel(x: number, y: number, deltaY: number): void {
    const steps = Math.max(-3, Math.min(3, deltaY / 100));
    if (steps !== 0) this.handler()?.wheel?.(x, y, steps);
  }

  /** Whether a finger is down. */
  get active(): boolean {
    return this.points.size > 0;
  }

  private settle(): void {
    if (this.points.size === 0) this.mode = "idle";
    else if (this.mode !== "drain") this.mode = this.points.size >= 2 ? "pinch" : "drain";
    if (this.mode === "pinch") this.startPinch();
  }

  private startPinch(): void {
    this.last = this.measure();
    this.startDist = this.last.dist;
    this.zooming = false;
    this.handler()?.pinchStart?.();
  }

  private at(dx: number, dy: number): PointerAt {
    const s = this.scale();
    return { x: dx / s, y: dy / s, dx, dy, mouse: this.mouse };
  }

  private measure(): { cx: number; cy: number; dist: number } {
    const [a, b] = [...this.points.values()];
    if (!a || !b) return { cx: a?.x ?? 0, cy: a?.y ?? 0, dist: 1 };
    return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, dist: Math.hypot(a.x - b.x, a.y - b.y) };
  }
}

/** Wires a canvas's pointer and wheel events to a gesture machine. */
export class Input {
  readonly gestures: Gestures;
  /** performance.now() of the last input, for the loop's sleep. */
  lastInput = 0;
  private readonly onActivity: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    handler: () => InputHandler | null,
    scale: () => number,
    onActivity: () => void,
  ) {
    this.onActivity = onActivity;
    this.gestures = new Gestures(handler, scale);
    const pos = (e: PointerEvent | WheelEvent) => {
      const r = canvas.getBoundingClientRect();
      const ratio = canvas.width / (r.width || 1);
      return [(e.clientX - r.left) * ratio, (e.clientY - r.top) * ratio] as const;
    };
    canvas.addEventListener("pointerdown", (e) => {
      this.touch();
      canvas.setPointerCapture?.(e.pointerId);
      const [x, y] = pos(e);
      this.gestures.down(e.pointerId, x, y, e.pointerType === "mouse");
      e.preventDefault();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!this.gestures.active) return;
      this.touch();
      const [x, y] = pos(e);
      this.gestures.move(e.pointerId, x, y);
    });
    canvas.addEventListener("pointerup", (e) => {
      this.touch();
      const [x, y] = pos(e);
      this.gestures.up(e.pointerId, x, y);
    });
    canvas.addEventListener("pointercancel", (e) => {
      this.touch();
      this.gestures.cancel(e.pointerId);
    });
    canvas.addEventListener(
      "wheel",
      (e) => {
        this.touch();
        const [x, y] = pos(e);
        const unit = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
        this.gestures.wheel(x, y, e.deltaY * unit);
        e.preventDefault();
      },
      { passive: false },
    );
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private touch(): void {
    this.lastInput = performance.now();
    this.onActivity();
  }
}
