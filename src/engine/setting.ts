// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A player setting kept in localStorage under "coalesce.<name>", with a
// getter, a setter and change listeners. Storage errors (private modes)
// are ignored: the setting then lasts only for the session.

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
