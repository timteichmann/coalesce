// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Keeps the screen on while the game is open, through the Screen Wake Lock
// API. The browser drops the lock whenever the page is hidden, so it is
// asked for again when the page comes back, and on input in case an
// earlier request was refused (battery saver, page not yet focused).
// Browsers without the API, or that refuse, simply let the screen sleep.

export interface WakeLockHost {
  /** `navigator.wakeLock`, if there is one. */
  readonly wakeLock?: { request(type: "screen"): Promise<{ readonly released: boolean; addEventListener(type: "release", cb: () => void): void }> };
  hidden(): boolean;
  onVisible(cb: () => void): void;
}

export class ScreenAwake {
  private held = false;
  private pending = false;
  private readonly host: WakeLockHost;

  constructor(host: WakeLockHost) {
    this.host = host;
    host.onVisible(() => this.request());
  }

  get active(): boolean {
    return this.held;
  }

  /** Asks for the lock unless it is held, being asked for, or the page is hidden. */
  request(): void {
    const api = this.host.wakeLock;
    if (!api || this.held || this.pending || this.host.hidden()) return;
    this.pending = true;
    api.request("screen").then(
      (lock) => {
        this.pending = false;
        if (lock.released) return;
        this.held = true;
        lock.addEventListener("release", () => (this.held = false));
      },
      () => (this.pending = false),
    );
  }
}

/** The real host: the browser's navigator and document. */
export function browserWakeLockHost(): WakeLockHost {
  return {
    wakeLock: (navigator as Partial<Navigator>).wakeLock,
    hidden: () => document.hidden,
    onVisible: (cb) => document.addEventListener("visibilitychange", () => !document.hidden && cb()),
  };
}
