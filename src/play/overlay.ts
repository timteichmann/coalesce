// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// What lies over the map and takes input while it is open: the info card,
// the menu, the journal, the workbench picker and the build drawer. The scene keeps them
// in one stack, topmost first, and treats them all alike: a press goes to
// the topmost open one that takes it, a back press shuts the topmost, and
// a modal one keeps the map from zooming and its press from reaching the
// map at all.

import type { PointerAt } from "../engine/input.ts";
import type { Reveal } from "../engine/reveal.ts";

export interface Overlay {
  readonly open: boolean;
  /** While open, it takes every press, and the map doesn't zoom or pan. */
  readonly modal: boolean;
  /** Its coming in and going out. */
  readonly reveal: Reveal;
  /** Whether it is moving on its own (a list gliding, coming in or going out), so the loop must not sleep. */
  readonly busy: boolean;
  /** A press while open: whether it takes it (then the rest of the press comes to it too). */
  pointerDown(p: PointerAt): boolean;
  pointerMove(p: PointerAt): void;
  pointerUp(p: PointerAt): void;
  pointerCancel(): void;
  /** Mouse wheel at logical (x, y) while open: whether it took it. */
  wheel(x: number, y: number, steps: number): boolean;
  /** A back press: shuts its topmost part (a menu page, or itself). Returns whether it was open. */
  back(): boolean;
  update(dt: number): void;
}
