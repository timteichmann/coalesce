// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The look of bars and menus per era: every era dresses its interface in
// its own materials (stone and hide first, later wood, brass, glass...).

import { BRONZE_SKIN, CLAY_SKIN, PLAIN_SKIN, STONE_SKIN, type Skin } from "../art/ui.ts";
import type { Gfx } from "../engine/gfx.ts";

export interface EraStyle {
  /** Panel colour (a palette key; shading uses its ramp). */
  readonly panel: string;
  /** Text colour and its drop shadow. */
  readonly text: string;
  readonly shadow: string;
  /** Accent for highlights and buttons. */
  readonly accent: string;
  /** Item whose sprite stands for the era's currency. */
  readonly coin: string;
  /** Colour of the mist over the wild beyond the land (a palette key). */
  readonly fog: string;
  /** Details that dress panels, buttons and dividers in the era's materials. */
  readonly skin: Skin;
}

const STYLES: Readonly<Record<string, EraStyle>> = {
  stone: { panel: "c", text: "g", shadow: "a", accent: "l", coin: "shell:0", fog: "5", skin: STONE_SKIN },
  // Fired clay and brick; a warm grey wood smoke over the wild.
  fire: { panel: "j", text: "n", shadow: "h", accent: "z", coin: "clay:2", fog: "4", skin: CLAY_SKIN },
  // Oak boards bound in bronze, a patina-green accent; a warm haze from the furnaces over the wild.
  bronze: { panel: "i", text: "B", shadow: "h", accent: "M", coin: "bronze:1", fog: "e", skin: BRONZE_SKIN },
};

const FALLBACK: EraStyle = { panel: "2", text: "6", shadow: "0", accent: "4", coin: "shell:0", fog: "5", skin: PLAIN_SKIN };

export function eraStyle(eraId: string): EraStyle {
  return STYLES[eraId] ?? FALLBACK;
}

/** A panel, bar or card in the era's look. */
export function framePanel(g: Gfx, style: EraStyle, x: number, y: number, w: number, h: number, alpha = 1): void {
  g.panel(x, y, w, h, style.panel, "raised", alpha, style.skin.frame);
}

/** A button's face in the era's look. */
export function buttonPanel(g: Gfx, style: EraStyle, x: number, y: number, w: number, h: number): void {
  g.panel(x, y, w, h, style.accent, "raised", 1, style.skin.button);
}
