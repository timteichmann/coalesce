// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The boot screen, shown while the save loads: a blank screen in the colour
// of the installed app's splash screen, so the splash leads straight into
// the game.

import type { Fit } from "../engine/display.ts";
import { colour } from "../engine/palette.ts";
import type { Frame, Scene } from "../engine/scene.ts";

export class BootScene implements Scene {
  update(): void {}

  draw({ ctx, fit }: Frame): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colour("0");
    ctx.fillRect(0, 0, fit.deviceW, fit.deviceH);
  }

  resize(_fit: Fit): void {}
}
