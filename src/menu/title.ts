// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The title screen. For now it shows the name, the version and the palette,
// which makes it a quick visual check of the engine on a real phone.

import type { Fit } from "../engine/display.ts";
import { RAMPS, colour } from "../engine/palette.ts";
import type { Frame, Scene } from "../engine/scene.ts";

export class TitleScene implements Scene {
  update(): void {}

  draw({ ctx, gfx, fit }: Frame): void {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = colour("0");
    ctx.fillRect(0, 0, fit.deviceW, fit.deviceH);
    gfx.begin(fit.scale, fit.width, fit.height);
    const cx = Math.floor(gfx.width / 2);
    const top = Math.floor(gfx.height / 2) - 60;
    gfx.panel(cx - 60, top, 120, 30, "Y", "raised");
    gfx.text("Coalesce", cx, top + 10, { key: "#", shadow: "X", align: "center" });
    // Palette swatches: one row per ramp, with a soft shadow beneath.
    const sw = 8;
    const left = cx - Math.floor((sw * 7) / 2);
    const y0 = top + 42;
    gfx.shadow(cx, y0 + RAMPS.length * sw + 3, sw * 7 + 6, 6, 0.3);
    RAMPS.forEach((ramp, r) => {
      for (let i = 0; i < ramp.keys.length; i++) gfx.rect(left + i * sw, y0 + r * sw, sw, sw, ramp.keys[i]!);
    });
    gfx.text(__APP_VERSION__, cx, gfx.height - 12, { key: "3", align: "center" });
  }

  resize(_fit: Fit): void {}
}
