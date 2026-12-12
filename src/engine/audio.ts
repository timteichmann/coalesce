// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// All sound, synthesised; there are no audio files. The audio context
// starts on the first tap (a browser rule); until then, and in tests,
// everything here does nothing.
// - Sound effects are rendered once into buffers, three slightly different
//   takes each so repeats don't grate, and levelled to a target peak.
//   Playing one is just starting a buffer.
// - Music is rendered a few bars ahead in an OfflineAudioContext, reverb
//   included, and the chunks are queued back to back, so the real-time
//   audio thread only plays buffers. A quiet ambience loops beneath it.
// - Sound and music each have a bus whose gain follows its setting.

import { compose, newComposer, type ComposerState, type NoteEvent, type Theme } from "./composer.ts";
import { musicSetting, soundSetting } from "./setting.ts";

export type Sfx = "tap" | "spawn" | "pick" | "drop" | "merge" | "swap" | "sell" | "buy" | "error" | "button" | "spawner" | "found" | "top";

const RATE = 44100;
/** Bars rendered per music chunk. */
const CHUNK_BARS = 4;
/** Seconds of reverb tail rendered after each chunk. */
const TAIL = 2.5;
/** Start rendering the next chunk when less than this much is queued. */
const AHEAD = 6;
/** Music bus gain when on: music sits under the sound effects. */
const MUSIC_LEVEL = 0.55;

type Ctx = BaseAudioContext;

const midiHz = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Peak to level each sound effect to, so they sit together. */
const LEVELS: Record<Sfx, number> = {
  tap: 0.32,
  spawn: 0.3,
  pick: 0.18,
  drop: 0.3,
  merge: 0.38,
  swap: 0.22,
  sell: 0.3,
  buy: 0.36,
  error: 0.26,
  button: 0.2,
  spawner: 0.42,
  found: 0.4,
  top: 0.44,
};

function env(ctx: Ctx, at: number, attack: number, hold: number, release: number, peak: number): GainNode {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(peak, at + attack);
  g.gain.setValueAtTime(peak, at + attack + hold);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release);
  return g;
}

function tone(ctx: Ctx, out: AudioNode, type: OscillatorType, hz: number, at: number, attack: number, hold: number, release: number, peak: number, toHz?: number): void {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(hz, at);
  if (toHz) o.frequency.exponentialRampToValueAtTime(toHz, at + attack + hold + release);
  const g = env(ctx, at, attack, hold, release, peak);
  o.connect(g).connect(out);
  o.start(at);
  o.stop(at + attack + hold + release + 0.05);
}

let noiseBuffer: AudioBuffer | null = null;
function noise(ctx: Ctx): AudioBuffer {
  if (noiseBuffer) return noiseBuffer;
  const b = ctx.createBuffer(1, RATE * 2, RATE);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return (noiseBuffer = b);
}

function burst(ctx: Ctx, out: AudioNode, at: number, length: number, freq: number, q: number, peak: number, toFreq?: number): void {
  const src = ctx.createBufferSource();
  src.buffer = noise(ctx);
  const f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(freq, at);
  if (toFreq) f.frequency.exponentialRampToValueAtTime(toFreq, at + length);
  f.Q.value = q;
  const g = env(ctx, at, 0.004, 0, length, peak);
  src.connect(f).connect(g).connect(out);
  src.start(at, Math.random());
  src.stop(at + length + 0.05);
}

/** Builds one take of a sound effect into an offline context's destination. */
function buildSfx(ctx: Ctx, name: Sfx, detune: number): number {
  const out = ctx.destination;
  const k = 2 ** (detune / 12);
  switch (name) {
    case "tap":
      tone(ctx, out, "triangle", 330 * k, 0, 0.004, 0.01, 0.18, 0.6);
      tone(ctx, out, "sine", 660 * k, 0, 0.004, 0, 0.12, 0.25);
      return 0.3;
    case "spawn":
      tone(ctx, out, "sine", 420 * k, 0, 0.005, 0.01, 0.12, 0.7, 880 * k);
      burst(ctx, out, 0, 0.05, 2500, 1.5, 0.15);
      return 0.25;
    case "pick":
      burst(ctx, out, 0, 0.14, 600, 2, 0.6, 1800);
      return 0.2;
    case "drop":
      tone(ctx, out, "sine", 190 * k, 0, 0.003, 0.01, 0.14, 0.8, 95 * k);
      burst(ctx, out, 0, 0.03, 1600, 1, 0.25);
      return 0.25;
    case "merge":
      tone(ctx, out, "sine", 523 * k, 0, 0.004, 0.02, 0.6, 0.55);
      tone(ctx, out, "sine", 784 * k, 0.05, 0.004, 0.02, 0.55, 0.4);
      tone(ctx, out, "triangle", 1046 * k, 0.09, 0.004, 0, 0.4, 0.15);
      return 0.8;
    case "swap":
      burst(ctx, out, 0, 0.03, 2200, 3, 0.6);
      burst(ctx, out, 0.06, 0.03, 1800, 3, 0.5);
      return 0.15;
    case "sell":
      for (let i = 0; i < 4; i++) burst(ctx, out, i * 0.045 + Math.random() * 0.015, 0.04, 3200 + Math.random() * 900, 6, 0.6);
      tone(ctx, out, "sine", 988 * k, 0.12, 0.004, 0, 0.25, 0.25);
      return 0.45;
    case "buy":
      [523, 659, 784, 1046].forEach((hz, i) => tone(ctx, out, "triangle", hz * k, i * 0.08, 0.005, 0.03, 0.35, 0.45));
      return 0.75;
    case "error":
      tone(ctx, out, "triangle", 220 * k, 0, 0.01, 0.05, 0.12, 0.5);
      tone(ctx, out, "triangle", 185 * k, 0.12, 0.01, 0.05, 0.16, 0.5);
      return 0.4;
    case "button":
      tone(ctx, out, "sine", 880 * k, 0, 0.002, 0, 0.05, 0.6);
      return 0.08;
    case "spawner":
      [392, 523, 659, 784].forEach((hz, i) => tone(ctx, out, "sine", hz * k, i * 0.06, 0.005, 0.04, 0.7, 0.4));
      burst(ctx, out, 0, 0.3, 900, 0.8, 0.12, 300);
      return 1.1;
    case "found":
      // A quick rising bell run with a shimmer on top: something new.
      [659, 784, 988, 1319].forEach((hz, i) => tone(ctx, out, "triangle", hz * k, i * 0.055, 0.003, 0.02, 0.45, 0.4));
      tone(ctx, out, "sine", 2637 * k, 0.2, 0.003, 0, 0.5, 0.12);
      burst(ctx, out, 0.18, 0.25, 6000, 2, 0.06);
      return 0.9;
    case "top":
      // A chain's top item: a warm chord swelling under a bright run.
      [262, 330, 392, 523].forEach((hz) => tone(ctx, out, "sine", hz * k, 0, 0.06, 0.15, 1.0, 0.25));
      [784, 988, 1175, 1568, 1976].forEach((hz, i) => tone(ctx, out, "triangle", hz * k, 0.08 + i * 0.06, 0.003, 0.02, 0.5, 0.32));
      burst(ctx, out, 0.3, 0.4, 7000, 2, 0.06);
      return 1.4;
  }
}

/** A stereo impulse response: decaying noise, a little different per side. */
function impulse(seconds: number, decay: number): AudioBuffer {
  const length = Math.floor(RATE * seconds);
  const b = new AudioBuffer({ numberOfChannels: 2, length, sampleRate: RATE });
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay;
  }
  return b;
}

/** Renders one bar's events into an offline context at time `at` (seconds). */
function renderEvents(ctx: Ctx, dry: AudioNode, wet: AudioNode, events: readonly NoteEvent[], at: number, beat: number): void {
  for (const e of events) {
    const t0 = at + e.at * beat;
    const len = e.length * beat;
    const hz = midiHz(e.midi);
    switch (e.voice) {
      case "lead": {
        const g = env(ctx, t0, 0.008, len * 0.2, len * 1.4 + 0.3, 0.16 * e.velocity);
        const f = ctx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 2400;
        for (const [type, mult, amp] of [["triangle", 1, 1], ["sine", 2, 0.3]] as const) {
          const o = ctx.createOscillator();
          o.type = type;
          o.frequency.value = hz * mult;
          const a = ctx.createGain();
          a.gain.value = amp;
          o.connect(a).connect(f);
          o.start(t0);
          o.stop(t0 + len * 1.6 + 0.4);
        }
        f.connect(g);
        g.connect(dry);
        g.connect(wet);
        break;
      }
      case "pad": {
        const g = env(ctx, t0, 0.9, Math.max(0, len - 1.2), 1.4, 0.035 * e.velocity);
        const f = ctx.createBiquadFilter();
        f.type = "lowpass";
        f.frequency.value = 900;
        for (const d of [-6, 6]) {
          const o = ctx.createOscillator();
          o.type = "sawtooth";
          o.frequency.value = hz;
          o.detune.value = d;
          o.connect(f);
          o.start(t0);
          o.stop(t0 + len + 1.6);
        }
        f.connect(g);
        g.connect(dry);
        g.connect(wet);
        break;
      }
      case "bass": {
        const g = env(ctx, t0, 0.01, len * 0.3, len * 0.8, 0.22 * e.velocity);
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.value = hz;
        o.connect(g).connect(dry);
        o.start(t0);
        o.stop(t0 + len * 1.2 + 0.1);
        break;
      }
      case "drum": {
        const g = env(ctx, t0, 0.002, 0.01, 0.22, 0.32 * e.velocity);
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(hz * 1.6, t0);
        o.frequency.exponentialRampToValueAtTime(hz * 0.8, t0 + 0.2);
        o.connect(g);
        g.connect(dry);
        g.connect(wet);
        o.start(t0);
        o.stop(t0 + 0.3);
        burst(ctx, dry, t0, 0.04, 1200, 1, 0.05 * e.velocity);
        break;
      }
    }
  }
}

class AudioEngine {
  private ctx: AudioContext | null = null;
  private sfxBus: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private buffers = new Map<Sfx, AudioBuffer[]>();
  private reverb: AudioBuffer | null = null;
  private theme: Theme | null = null;
  private composer: ComposerState | null = null;
  private queuedUntil = 0;
  private rendering = false;
  private sources: AudioBufferSourceNode[] = [];
  private ambience: AudioBufferSourceNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  disabled = false;
  /** Running counts for the power log: effects played, music chunks rendered and the ms their rendering took. */
  readonly stats = { sfx: 0, musicChunks: 0, musicMs: 0 };

  constructor() {
    soundSetting.onChange((on) => this.fade(this.sfxBus, on ? 1 : 0));
    musicSetting.onChange((on) => {
      this.fade(this.musicBus, on ? MUSIC_LEVEL : 0);
      if (on) this.startMusic();
      else this.stopMusic();
    });
  }

  /** Call from a user gesture: starts audio the first time. */
  unlock(): void {
    if (this.disabled || typeof AudioContext === "undefined") return;
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    const ctx = new AudioContext({ latencyHint: "interactive", sampleRate: RATE });
    this.ctx = ctx;
    const master = ctx.createDynamicsCompressor();
    master.threshold.value = -10;
    master.connect(ctx.destination);
    this.sfxBus = ctx.createGain();
    this.musicBus = ctx.createGain();
    this.sfxBus.gain.value = soundSetting.get() ? 1 : 0;
    this.musicBus.gain.value = musicSetting.get() ? MUSIC_LEVEL : 0;
    this.sfxBus.connect(master);
    this.musicBus.connect(master);
    void this.prepareSfx();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) void ctx.suspend();
      else void ctx.resume();
    });
    if (musicSetting.get()) this.startMusic();
  }

  /** Whether the audio output is running (it keeps the audio hardware busy even when silent). */
  get running(): boolean {
    return this.ctx?.state === "running";
  }

  /** Sets the music theme (e.g. per era); takes effect from the next chunk. */
  setTheme(theme: Theme): void {
    if (this.theme === theme) return;
    this.theme = theme;
    this.composer = newComposer((Math.random() * 2 ** 32) >>> 0, theme);
    // Audio may have started before there was anything to play.
    if (this.ctx && musicSetting.get()) this.startMusic();
  }

  /** Plays a sound effect, `semitones` higher or lower. */
  play(name: Sfx, semitones = 0): void {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus || !soundSetting.get()) return;
    const takes = this.buffers.get(name);
    if (!takes || takes.length === 0) return;
    const src = ctx.createBufferSource();
    src.buffer = takes[Math.floor(Math.random() * takes.length)]!;
    src.playbackRate.value = 2 ** (semitones / 12);
    src.connect(this.sfxBus);
    src.start();
    this.stats.sfx++;
  }

  private fade(bus: GainNode | null, to: number): void {
    if (!bus || !this.ctx) return;
    const now = this.ctx.currentTime;
    bus.gain.cancelScheduledValues(now);
    bus.gain.setValueAtTime(bus.gain.value, now);
    bus.gain.linearRampToValueAtTime(to, now + 0.25);
  }

  private async prepareSfx(): Promise<void> {
    const names = Object.keys(LEVELS) as Sfx[];
    for (const name of names) {
      const takes: AudioBuffer[] = [];
      for (const detune of [-0.25, 0, 0.25]) {
        const probe = new OfflineAudioContext(1, RATE, RATE);
        const seconds = buildSfx(probe, name, 0);
        const ctx = new OfflineAudioContext(1, Math.ceil(RATE * (seconds + 0.1)), RATE);
        buildSfx(ctx, name, detune);
        const buf = await ctx.startRendering();
        level(buf, LEVELS[name]);
        takes.push(buf);
      }
      this.buffers.set(name, takes);
    }
  }

  private startMusic(): void {
    if (!this.ctx || !this.theme || this.timer) return;
    this.queuedUntil = this.ctx.currentTime + 0.3;
    this.reverb ??= impulse(2.4, 2.2);
    void this.startAmbience();
    this.timer = setInterval(() => void this.fill(), 1000);
    void this.fill();
  }

  private stopMusic(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const now = this.ctx?.currentTime ?? 0;
    for (const s of this.sources) s.stop(now + 0.3);
    this.sources = [];
    this.ambience?.stop(now + 0.3);
    this.ambience = null;
  }

  /** Renders and queues the next chunk when the queue runs low. */
  private async fill(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || !this.theme || !this.composer || this.rendering) return;
    if (this.queuedUntil - ctx.currentTime > AHEAD) return;
    this.rendering = true;
    try {
      const theme = this.theme;
      const beat = 60 / theme.bpm;
      const barSeconds = beat * theme.beats;
      const seconds = barSeconds * CHUNK_BARS;
      const off = new OfflineAudioContext(2, Math.ceil(RATE * (seconds + TAIL)), RATE);
      const dry = off.createGain();
      const wet = off.createConvolver();
      wet.buffer = this.reverb;
      const wetGain = off.createGain();
      wetGain.gain.value = 0.35;
      dry.connect(off.destination);
      wet.connect(wetGain).connect(off.destination);
      for (let b = 0; b < CHUNK_BARS; b++) renderEvents(off, dry, wet, compose(this.composer, theme), b * barSeconds, beat);
      const began = performance.now();
      const buf = await off.startRendering();
      this.stats.musicMs += performance.now() - began;
      this.stats.musicChunks++;
      if (!this.timer || !this.musicBus) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.musicBus);
      const at = Math.max(this.queuedUntil, ctx.currentTime + 0.05);
      src.start(at);
      this.queuedUntil = at + seconds;
      this.sources.push(src);
      src.onended = () => {
        this.sources = this.sources.filter((s) => s !== src);
      };
    } finally {
      this.rendering = false;
    }
  }

  /** A quiet wind bed, rendered once and looped. */
  private async startAmbience(): Promise<void> {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus || this.ambience) return;
    const seconds = 8;
    const off = new OfflineAudioContext(2, RATE * seconds, RATE);
    for (let c = 0; c < 2; c++) {
      const src = off.createBufferSource();
      src.buffer = noise(off);
      src.loop = true;
      const f = off.createBiquadFilter();
      f.type = "lowpass";
      f.frequency.value = 500;
      const g = off.createGain();
      // Slow swells, the same at both ends so the loop is seamless.
      g.gain.setValueAtTime(0.018 + 0.012 * Math.sin(c), 0);
      for (let i = 1; i <= 8; i++) g.gain.linearRampToValueAtTime(0.018 + 0.012 * Math.sin((i / 8) * Math.PI * 2 + c), (i / 8) * seconds);
      const merger = off.createChannelMerger(2);
      src.connect(f).connect(g).connect(merger, 0, c);
      merger.connect(off.destination);
      src.start(0, c);
    }
    const buf = await off.startRendering();
    if (!this.timer || !this.musicBus) return;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    src.connect(this.musicBus);
    src.start();
    this.ambience = src;
  }
}

/** Scales a buffer so its peak is `target`. */
function level(buf: AudioBuffer, target: number): void {
  let peak = 0;
  for (let c = 0; c < buf.numberOfChannels; c++) for (const v of buf.getChannelData(c)) peak = Math.max(peak, Math.abs(v));
  if (peak === 0) return;
  const k = target / peak;
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const d = buf.getChannelData(c);
    for (let i = 0; i < d.length; i++) d[i]! *= k;
  }
}

export const audio = new AudioEngine();
