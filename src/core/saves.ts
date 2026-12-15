// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Saving and loading the game. Changes are saved shortly after they happen
// (debounced), and at once when the page is hidden or unloaded: mobile
// browsers kill background tabs without warning. A save that can't be read
// is kept under another key, never silently destroyed. Saves export and
// import as a tagged JSON file so players can back up or move devices.

import { t } from "../engine/i18n.ts";
import type { Storage } from "../engine/storage.ts";
import { STATE_VERSION, newState, parseState, type GameState } from "./state.ts";

export const SAVE_KEY = "save";
const BROKEN_PREFIX = "save.broken.";
const TAG = "coalesce-save";

export interface SaveOptions {
  debounceMs?: number;
  /** Seed for a fresh game when there is no usable save. */
  seed?: () => number;
  now?: () => Date;
}

export class SaveManager {
  private readonly storage: Storage;
  private readonly debounceMs: number;
  private readonly seed: () => number;
  private readonly now: () => Date;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private source: (() => GameState) | null = null;
  private writing: Promise<void> = Promise.resolve();

  constructor(storage: Storage, opts: SaveOptions = {}) {
    this.storage = storage;
    this.debounceMs = opts.debounceMs ?? 400;
    this.seed = opts.seed ?? (() => (Math.random() * 2 ** 32) >>> 0);
    this.now = opts.now ?? (() => new Date());
  }

  /** Loads the save, or starts fresh (keeping an unreadable save aside). */
  async load(): Promise<GameState> {
    const text = await this.storage.get(SAVE_KEY);
    if (text === null) return newState(this.seed());
    const state = decode(text);
    if (state) return state;
    await this.storage.set(BROKEN_PREFIX + this.now().toISOString(), text);
    return newState(this.seed());
  }

  /** Notes that the state changed; it is saved after a short pause. */
  changed(source: () => GameState): void {
    this.source = source;
    if (this.timer !== null) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, this.debounceMs);
  }

  /** Saves pending changes now. */
  flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    const source = this.source;
    if (!source) return this.writing;
    this.source = null;
    const text = JSON.stringify(source());
    this.writing = this.writing.then(() => this.storage.set(SAVE_KEY, text)).catch((e: unknown) => {
      console.warn("save failed", e);
    });
    return this.writing;
  }

  /** Flushes when the page is hidden or unloaded. */
  attach(doc: Document, win: Window): void {
    doc.addEventListener("visibilitychange", () => {
      if (doc.visibilityState === "hidden") void this.flush();
    });
    win.addEventListener("pagehide", () => void this.flush());
  }

  /** Replaces the save with a new game (progress reset). */
  async reset(): Promise<void> {
    await this.replace(newState(this.seed()));
  }

  /** Replaces the save with a state (after an import). */
  async replace(state: GameState): Promise<void> {
    this.source = () => state;
    await this.flush();
  }
}

function decode(text: string): GameState | null {
  try {
    return parseState(JSON.parse(text));
  } catch {
    return null;
  }
}

/** The save as a tagged JSON file. */
export function exportSave(state: GameState, at: Date, appVersion: string): string {
  return JSON.stringify({ tag: TAG, format: STATE_VERSION, app: appVersion, savedAt: at.toISOString(), state }, null, 1);
}

/** Reads an exported save file; throws with a reason when it isn't one. */
export function importSave(text: string): GameState {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error(t("This is not a Coalesce save."));
  }
  if (typeof file !== "object" || file === null || (file as { tag?: unknown }).tag !== TAG) {
    throw new Error(t("This is not a Coalesce save."));
  }
  const raw = (file as { state?: unknown }).state;
  if ((raw as { version?: unknown } | undefined)?.version !== STATE_VERSION) throw new Error(t("This save is from another version of the game."));
  const state = parseState(raw);
  if (!state) throw new Error(t("The save file is damaged."));
  return state;
}
