// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The look of bars and menus per era: every era dresses its interface in
// its own materials (stone and hide first, later wood, brass, glass...).

import { BRONZE_SKIN, CLASSICAL_SKIN, MEDIEVAL_SKIN, CLAY_SKIN, DIGITAL_SKIN, ELECTRIC_SKIN, INDUSTRIAL_SKIN, IRON_SKIN, PLAIN_SKIN, STEAM_SKIN, STONE_SKIN, type Skin } from "../art/ui.ts";
import type { Gfx } from "../engine/gfx.ts";

export interface EraStyle {
  /** Panel colour (a palette key; shading uses its ramp). */
  readonly panel: string;
  /** Text colour and its drop shadow. */
  readonly text: string;
  readonly shadow: string;
  /** Accent for highlights and buttons. */
  readonly accent: string;
  /** Body text: the accent's hue, light enough to read on the panel. */
  readonly note: string;
  /** Button faces (the accent unless it can't carry a readable label). */
  readonly face: string;
  /** Button labels and their shadow: dark and engraved on light faces, light on dark ones. */
  readonly label: string;
  readonly labelShadow: string;
  /** Colour of the mist over the wild beyond the land (a palette key). */
  readonly fog: string;
  /** Details that dress panels, buttons and dividers in the era's materials. */
  readonly skin: Skin;
}

// Text reads at least 4.5 : 1 against what it sits on (style.test.ts checks).
const STYLES: Readonly<Record<string, EraStyle>> = {
  // Hide and stone, light wooden buttons with dark burnt-in labels.
  stone: { panel: "c", text: "g", shadow: "a", accent: "l", note: "m", face: "l", label: "a", labelShadow: "m", fog: "5", skin: STONE_SKIN },
  // Fired clay and brick; a warm grey wood smoke over the wild.
  fire: { panel: "j", text: "n", shadow: "h", accent: "z", note: "A", face: "z", label: "h", labelShadow: "A", fog: "4", skin: CLAY_SKIN },
  // Oak boards bound in bronze, a patina-green accent; a warm haze from the furnaces over the wild.
  bronze: { panel: "i", text: "B", shadow: "h", accent: "M", note: "O", face: "N", label: "0", labelShadow: "O", fog: "e", skin: BRONZE_SKIN },
  // Hammered iron bound in straps, a cold steel-blue accent; grey forge smoke over the wild.
  iron: { panel: "2", text: "6", shadow: "0", accent: "U", note: "V", face: "U", label: "0", labelShadow: "V", fog: "3", skin: IRON_SKIN },
  // Purple cloth edged in gold, a gold accent; a warm dusty haze over the wild.
  classical: { panel: "Y", text: "B", shadow: "X", accent: "y", note: "A", face: "y", label: "*", labelShadow: "w", fog: "e", skin: CLASSICAL_SKIN },
  // Heraldic blue cloth hemmed with stitches, gold fleurs, red buttons; grey peat smoke over the wild.
  medieval: { panel: "R", text: "B", shadow: "Q", accent: "q", note: "t", face: "q", label: "B", labelShadow: "o", fog: "4", skin: MEDIEVAL_SKIN },
  // Dark green enamel lined with brass, cogs at the corners, brass buttons; coal smoke over the wild.
  steam: { panel: "K", text: "B", shadow: "J", accent: "z", note: "P", face: "z", label: "v", labelShadow: "A", fog: "3", skin: STEAM_SKIN },
  // Dark slate strung with copper wire, bulbs at the corners, buttons lit like lamps; a pale haze over the wild.
  electric: { panel: "γ", text: "B", shadow: "α", accent: "A", note: "B", face: "A", label: "v", labelShadow: "B", fog: "5", skin: ELECTRIC_SKIN },
  // Bare concrete edged in warning stripes, bolts at the corners, moulded red buttons; grey smog over the wild.
  industrial: { panel: "μ", text: "B", shadow: "κ", accent: "A", note: "B", face: "s", label: "0", labelShadow: "t", fog: "4", skin: INDUSTRIAL_SKIN },
  // A dark board with green traces, soldered at the corners, keys lit green; a violet glow over the wild.
  digital: { panel: "1", text: "I", shadow: "0", accent: "H", note: "H", face: "H", label: "C", labelShadow: "I", fog: "9", skin: DIGITAL_SKIN },
};

const FALLBACK: EraStyle = { panel: "2", text: "6", shadow: "0", accent: "4", note: "5", face: "4", label: "0", labelShadow: "5", fog: "5", skin: PLAIN_SKIN };

export function eraStyle(eraId: string): EraStyle {
  return STYLES[eraId] ?? FALLBACK;
}

/** A panel, bar or card in the era's look. */
export function framePanel(g: Gfx, style: EraStyle, x: number, y: number, w: number, h: number, alpha = 1): void {
  g.panel(x, y, w, h, style.panel, "raised", alpha, style.skin.frame);
}

/** A button's face in the era's look. */
export function buttonPanel(g: Gfx, style: EraStyle, x: number, y: number, w: number, h: number): void {
  g.panel(x, y, w, h, style.face, "button", 1, style.skin.button);
}

/** Text options for a label on a button face. */
export function labelText(style: EraStyle): { key: string; shadow: string } {
  return { key: style.label, shadow: style.labelShadow };
}

/** A card that floats over the world (menu, info, lesson): a panel with a soft shadow cast down and to the right. */
export function cardPanel(g: Gfx, style: EraStyle, x: number, y: number, w: number, h: number, alpha = 1): void {
  g.rect(x + 2, y + 3, w, h, "0", 0.35 * alpha);
  framePanel(g, style, x, y, w, h, alpha);
}
