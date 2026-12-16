// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A player setting kept in localStorage under "coalesce.<name>", with a
// getter, a setter and change listeners. Storage errors (private modes)
// are ignored: the setting then lasts only for the session.

import { UI_SIZES, type UiSize } from "./display.ts";

export interface Toggle {
  get(): boolean;
  set(on: boolean): void;
  toggle(): boolean;
  onChange(listener: (on: boolean) => void): () => void;
}

export function toggleSetting(name: string, fallback: boolean): Toggle {
  const key = `coalesce.${name}`;
  let value = fallback;
  try {
    const stored = globalThis.localStorage?.getItem(key);
    if (stored === "1") value = true;
    else if (stored === "0") value = false;
  } catch {
    // Keep the default.
  }
  const listeners = new Set<(on: boolean) => void>();
  const set = (on: boolean) => {
    if (on === value) return;
    value = on;
    try {
      globalThis.localStorage?.setItem(key, on ? "1" : "0");
    } catch {
      // Session only.
    }
    for (const l of listeners) l(on);
  };
  return {
    get: () => value,
    set,
    toggle: () => {
      set(!value);
      return value;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export interface Choice<T extends string> {
  get(): T;
  set(value: T): void;
  /** Moves to the next option, from the last back round to the first; returns the new value. */
  next(): T;
  onChange(listener: (value: T) => void): () => void;
}

/** A setting with one of a few named options; a stored value that isn't one of them reads as the fallback. */
export function choiceSetting<T extends string>(name: string, options: readonly T[], fallback: T): Choice<T> {
  const key = `coalesce.${name}`;
  let value = fallback;
  try {
    const stored = globalThis.localStorage?.getItem(key);
    const known = options.find((o) => o === stored);
    if (known !== undefined) value = known;
  } catch {
    // Keep the default.
  }
  const listeners = new Set<(value: T) => void>();
  const set = (next: T) => {
    if (next === value) return;
    value = next;
    try {
      globalThis.localStorage?.setItem(key, next);
    } catch {
      // Session only.
    }
    for (const l of listeners) l(next);
  };
  return {
    get: () => value,
    set,
    next: () => {
      set(options[(options.indexOf(value) + 1) % options.length]!);
      return value;
    },
    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/** Sound effects on or off. */
export const soundSetting = toggleSetting("sound", true);
/** Music on or off. */
export const musicSetting = toggleSetting("music", true);
/** Idle animations on or off: items that hop now and then, and the glint on top items. */
export const animationSetting = toggleSetting("animations", true);
/** Whether spreading or closing two fingers zooms; off, two fingers only move your land. */
export const pinchZoomSetting = toggleSetting("pinchZoom", true);
/** The power log (what drains the battery and causes lag) on or off; on by default. */
export const powerLogSetting = toggleSetting("powerLog", true);
/** How large the interface is drawn; "normal" caps it in CSS pixels so it doesn't grow on big screens (see the display). */
export const uiSizeSetting = choiceSetting<UiSize>("uiSize", UI_SIZES, "normal");
