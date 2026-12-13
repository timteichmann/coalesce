// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// URL switches that turn single optimisations off, to compare their effect
// on a real phone without a new build: ?nobitmap, ?noskip, ?nodamage,
// ?nosleep, ?noaudio, ?nolayer, ?nosheet, ?noreshuffle. ?perf shows the performance overlay. Several combine:
// ?perf&noskip.

export interface Experiments {
  /** Bake into plain canvases instead of ImageBitmaps. */
  readonly nobitmap: boolean;
  /** Present every frame, even unchanged ones. */
  readonly noskip: boolean;
  /** Repaint the whole canvas when anything changed, not just what changed. */
  readonly nodamage: boolean;
  /** Never let the loop sleep. */
  readonly nosleep: boolean;
  /** Keep audio off entirely. */
  readonly noaudio: boolean;
  /** Draw the ground and still items live every frame instead of from cached layers. */
  readonly nolayer: boolean;
  /** Draw sprites from their own images instead of sprite sheets. */
  readonly nosheet: boolean;
  /** Pick other bobbing items only when the items layer repaints anyway, not every few seconds too. */
  readonly noreshuffle: boolean;
  /** Show the performance overlay. */
  readonly perf: boolean;
}

export function parseExperiments(search: string): Experiments {
  const q = new URLSearchParams(search);
  return {
    nobitmap: q.has("nobitmap"),
    noskip: q.has("noskip"),
    nodamage: q.has("nodamage"),
    nosleep: q.has("nosleep"),
    noaudio: q.has("noaudio"),
    nolayer: q.has("nolayer"),
    nosheet: q.has("nosheet"),
    noreshuffle: q.has("noreshuffle"),
    perf: q.has("perf"),
  };
}

export const experiments: Experiments = parseExperiments(typeof location === "undefined" ? "" : location.search);
