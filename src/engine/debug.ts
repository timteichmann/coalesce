// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The debug switch and the frame probe.
// DEBUG is a build-time constant (__DEBUG__, see vite.config.ts): when it is
// false, the ?perf tools are left out of the build, and every probe call
// below folds to nothing.
// The probe times named parts of a frame. Code marks a start and measures
// a section; the times go to whatever sink is set (the ?perf overlay), and
// without a sink no clock is even read. Sections may nest (bake runs inside
// ground); each is timed on its own, so nested times are not extra cost.

// Outside Vite (Node tools that import engine code) it isn't defined: on.
export const DEBUG: boolean = typeof __DEBUG__ === "undefined" ? true : __DEBUG__;

/** Receives section times, in ms. */
export interface ProbeSink {
  section(name: string, ms: number): void;
}

let sink: ProbeSink | null = null;

/** Sets where section times go (null: nowhere, the probe is idle). */
export function setProbeSink(s: ProbeSink | null): void {
  sink = DEBUG ? s : null;
}

/** Start of a section: pass it to measure(). 0 while the probe is idle. */
export function mark(): number {
  return DEBUG && sink ? performance.now() : 0;
}

/** Ends section `name` that started at `since` (from mark()). */
export function measure(name: string, since: number): void {
  if (DEBUG && sink) sink.section(name, performance.now() - since);
}
