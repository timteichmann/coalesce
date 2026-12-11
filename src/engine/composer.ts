// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Generative music as plain data. A theme names a key, a scale, a tempo, a
// chord progression and how dense the parts are; compose() turns one bar of
// it into note events. The lead plays a short motif that comes back with
// small variations (a moved note, a changed rhythm, a rest), and leaves
// regular breathing space so the music never drones. Seeded and free of Web
// Audio, so it runs and is tested headless; audio.ts renders the events.

import { random, randomInt, type Seeded } from "./rng.ts";

export interface Theme {
  /** MIDI note of the key's root. */
  readonly root: number;
  /** Scale steps in semitones above the root (e.g. a pentatonic). */
  readonly scale: readonly number[];
  readonly bpm: number;
  /** Beats per bar. */
  readonly beats: number;
  /** Chord roots as scale degrees, one per bar, looping. */
  readonly chords: readonly number[];
  /** 0..1: how much of the lead's time is notes rather than rests. */
  readonly density: number;
  /** Whether a soft drum keeps time. */
  readonly drum: boolean;
}

export type Voice = "lead" | "pad" | "bass" | "drum";

export interface NoteEvent {
  /** Start in beats from the bar's start. */
  readonly at: number;
  /** Length in beats. */
  readonly length: number;
  readonly midi: number;
  readonly voice: Voice;
  /** 0..1 */
  readonly velocity: number;
}

/** The state that carries across bars: the motif and the random generator. */
export interface ComposerState extends Seeded {
  /** Scale degrees of the motif; -1 is a rest. Eight eighth-notes long. */
  motif: number[];
  bar: number;
}

const MOTIF_STEPS = 8;

export function newComposer(seed: number, theme: Theme): ComposerState {
  const s: ComposerState = { rng: seed >>> 0, motif: [], bar: 0 };
  s.motif = makeMotif(s, theme);
  return s;
}

function makeMotif(s: Seeded, theme: Theme): number[] {
  const out: number[] = [];
  let deg = randomInt(s, theme.scale.length);
  for (let i = 0; i < MOTIF_STEPS; i++) {
    if (i > 0 && random(s) > theme.density) {
      out.push(-1);
      continue;
    }
    // Mostly steps, sometimes small leaps.
    const r = random(s);
    deg += r < 0.35 ? 1 : r < 0.7 ? -1 : r < 0.85 ? 2 : -2;
    deg = Math.max(0, Math.min(theme.scale.length * 2 - 1, deg));
    out.push(deg);
  }
  return out;
}

/** MIDI note of a scale degree (degrees beyond the scale climb octaves). */
export function degreeNote(theme: Theme, degree: number, octave = 0): number {
  const n = theme.scale.length;
  const oct = Math.floor(degree / n);
  const step = theme.scale[((degree % n) + n) % n]!;
  return theme.root + step + 12 * (oct + octave);
}

/** The notes of the next bar. */
export function compose(s: ComposerState, theme: Theme): NoteEvent[] {
  const events: NoteEvent[] = [];
  const bar = s.bar++;
  const chord = theme.chords[bar % theme.chords.length]!;
  const phrase = bar % 8;

  // Every 8 bars the motif varies a little; every 32 it is made anew.
  if (bar > 0 && bar % 32 === 0) s.motif = makeMotif(s, theme);
  else if (bar > 0 && bar % 8 === 0) {
    const i = randomInt(s, MOTIF_STEPS);
    s.motif[i] = random(s) < 0.3 ? -1 : Math.max(0, (s.motif[i]! < 0 ? chord : s.motif[i]!) + (random(s) < 0.5 ? 1 : -1));
  }

  // Pad: the chord, held for the bar, softly.
  for (const d of [0, 2, 4]) {
    events.push({ at: 0, length: theme.beats, midi: degreeNote(theme, chord + d, -1), voice: "pad", velocity: 0.35 });
  }
  // Bass: the chord root on the first beat, and halfway in some bars.
  events.push({ at: 0, length: theme.beats / 2, midi: degreeNote(theme, chord, -2), voice: "bass", velocity: 0.6 });
  if (bar % 2 === 1) events.push({ at: theme.beats / 2, length: theme.beats / 2, midi: degreeNote(theme, chord + 4, -2), voice: "bass", velocity: 0.45 });

  // Lead: the motif in phrases of three bars playing and one resting.
  if (phrase % 4 !== 3) {
    const step = theme.beats / MOTIF_STEPS;
    for (let i = 0; i < MOTIF_STEPS; i++) {
      const deg = s.motif[i]!;
      if (deg < 0) continue;
      // Let a note ring until the next note.
      let len = 1;
      while (i + len < MOTIF_STEPS && s.motif[i + len] === -1) len++;
      const accent = i === 0 ? 0.75 : 0.55 + random(s) * 0.15;
      events.push({ at: i * step, length: len * step, midi: degreeNote(theme, deg + chord), voice: "lead", velocity: accent });
    }
  }

  if (theme.drum) {
    for (let b = 0; b < theme.beats; b++) {
      events.push({ at: b, length: 0.25, midi: b === 0 ? 45 : 50, voice: "drum", velocity: b === 0 ? 0.55 : 0.3 });
    }
  }
  return events;
}
