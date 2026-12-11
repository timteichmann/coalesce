// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The look of bars and menus per era: every era dresses its interface in
// its own materials (stone and hide first, later wood, brass, glass...).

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
}

const STYLES: Readonly<Record<string, EraStyle>> = {
  stone: { panel: "c", text: "g", shadow: "a", accent: "l", coin: "shell:0", fog: "5" },
  // Fired clay and brick; a warm grey wood smoke over the wild.
  fire: { panel: "j", text: "n", shadow: "h", accent: "r", coin: "clay:2", fog: "4" },
};

const FALLBACK: EraStyle = { panel: "2", text: "6", shadow: "0", accent: "4", coin: "shell:0", fog: "5" };

export function eraStyle(eraId: string): EraStyle {
  return STYLES[eraId] ?? FALLBACK;
}
