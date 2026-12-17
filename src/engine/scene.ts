// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Scenes and the manager that switches between them with a short fade.
// A scene updates at a fixed step and draws once per presented frame;
// during a fade, input is held back so a tap can't land on a scene that
// is leaving.

import type { Fit } from "./display.ts";
import type { Draw2D, Gfx } from "./gfx.ts";
import type { InputHandler, PointerAt } from "./input.ts";
import { INK } from "./palette.ts";
import { commitSheets } from "./sheet.ts";

export interface Frame {
  /** The raw context in device pixels, for the freely zooming world. */
  readonly ctx: Draw2D;
  /** The interface layer in logical pixels. */
  readonly gfx: Gfx;
  readonly fit: Fit;
}

export interface Scene extends InputHandler {
  enter?(fit: Fit): void;
  exit?(): void;
  resize?(fit: Fit): void;
  /** Advances by one fixed step of `dt` seconds. */
  update(dt: number): void;
  draw(frame: Frame): void;
  /** True while something moves on its own, so the loop must not sleep. */
  animating?(): boolean;
  /** What keeps it animating, a short name for the power log (null: nothing); defaults to "scene" while animating(). */
  busyReason?(): string | null;
  /** Seconds until something will move on its own again (Infinity: never). */
  wakeIn?(): number;
  /** What the last wakeIn() waits for, a short name for the power log. */
  wakeSource?(): string;
  /** What the last drawn frame showed, a short name for the power log's repaint split (e.g. "pan", "drag"). */
  paintKind?(): string;
  /** The loop slept this many seconds that update() didn't see; a clock that must not lose time catches up. */
  resumed?(seconds: number): void;
  /** Figures for the ?perf overlay and log (items, draws…); read twice a second. */
  perfGauges?(): Record<string, number>;
  /** Takes a back press: true if it was used, false to let the next one leave the game. */
  back?(): boolean;
}

/** Seconds for each half of a scene fade. */
export const FADE = 0.18;

export class SceneManager implements InputHandler {
  private current: Scene | null = null;
  private next: Scene | null = null;
  /** Fade progress: counts up to FADE while leaving, then down to 0 while entering. */
  private fade = 0;
  private leaving = false;
  private fit: Fit;

  constructor(fit: Fit) {
    this.fit = fit;
  }

  get scene(): Scene | null {
    return this.current;
  }

  get fading(): boolean {
    return this.leaving || this.fade > 0;
  }

  /** Switches scenes; the first switch is immediate, later ones fade. */
  go(scene: Scene): void {
    if (!this.current) {
      this.current = scene;
      scene.enter?.(this.fit);
      return;
    }
    this.next = scene;
    this.leaving = true;
  }

  resize(fit: Fit): void {
    this.fit = fit;
    this.current?.resize?.(fit);
  }

  update(dt: number): void {
    if (this.leaving) {
      this.fade += dt;
      if (this.fade >= FADE && this.next) {
        this.fade = FADE;
        this.current?.exit?.();
        this.current = this.next;
        this.next = null;
        this.leaving = false;
        this.current.enter?.(this.fit);
      }
    } else if (this.fade > 0) {
      this.fade = Math.max(0, this.fade - dt);
    }
    this.current?.update(dt);
  }

  draw(frame: Frame): void {
    // Sprites placed on sheets last frame draw from them from now on.
    commitSheets();
    this.current?.draw(frame);
    if (this.fade > 0) {
      const g = frame.gfx;
      g.begin(frame.fit.scale, frame.fit.width, frame.fit.height);
      g.cover(INK, Math.min(1, this.fade / FADE));
    }
  }

  animating(): boolean {
    return this.fading || (this.current?.animating?.() ?? false);
  }

  /** What keeps the loop awake, for the power log; null when it may sleep. */
  busyReason(): string | null {
    if (this.fading) return "scene_fade";
    const c = this.current;
    if (!c) return null;
    if (c.busyReason) return c.busyReason();
    return c.animating?.() ? "scene" : null;
  }

  wakeIn(): number {
    return this.current?.wakeIn?.() ?? Infinity;
  }

  wakeSource(): string {
    return this.current?.wakeSource?.() ?? "scene";
  }

  paintKind(): string {
    if (this.fading) return "scene_fade";
    return this.current?.paintKind?.() ?? "other";
  }

  resumed(seconds: number): void {
    this.current?.resumed?.(seconds);
  }

  /** A back press goes to the scene; during a fade it is swallowed. */
  back(): boolean {
    if (this.fading) return true;
    return this.current?.back?.() ?? false;
  }

  pointerDown(p: PointerAt): boolean | void {
    if (this.fading) return true;
    return this.current?.pointerDown?.(p);
  }
  pointerMove(p: PointerAt): void {
    if (!this.fading) this.current?.pointerMove?.(p);
  }
  pointerUp(p: PointerAt): void {
    if (!this.fading) this.current?.pointerUp?.(p);
  }
  pointerCancel(): void {
    this.current?.pointerCancel?.();
  }
  pinchStart(): void {
    if (!this.fading) this.current?.pinchStart?.();
  }
  pinch(cx: number, cy: number, ratio: number, panX: number, panY: number): void {
    if (!this.fading) this.current?.pinch?.(cx, cy, ratio, panX, panY);
  }
  wheel(cx: number, cy: number, steps: number): void {
    if (!this.fading) this.current?.wheel?.(cx, cy, steps);
  }
}
