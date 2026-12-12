// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Catches the browser's back (on Android also the edge-swipe gesture) so a
// stray swipe doesn't leave the game. A guard entry sits on top of the page's
// history; back pops it, and the game gets the press instead. If the game
// used it (closed a panel, or said that one more back leaves), the guard goes
// back on top. If not, it stays off, so the next back leaves for real, and is
// put back on the next input. Browsers only honour history entries added after
// the player has touched the page, so the guard is first put up on input.

export interface HistoryHost {
  /** Adds an entry on top of the page's history, at the same address. */
  push(): void;
  onPop(cb: () => void): void;
}

export class BackGuard {
  private up = false;
  private readonly host: HistoryHost;

  /** `back` takes a back press; true keeps the guard up, false lets the next back leave. */
  constructor(host: HistoryHost, back: () => boolean) {
    this.host = host;
    host.onPop(() => {
      this.up = false;
      if (back()) this.arm();
    });
  }

  get armed(): boolean {
    return this.up;
  }

  /** Puts the guard up unless it is; call on input. */
  arm(): void {
    if (this.up) return;
    this.up = true;
    this.host.push();
  }
}

/** The real host: the window's history. */
export function browserHistoryHost(): HistoryHost {
  return {
    push: () => history.pushState({ coalesceBack: true }, ""),
    onPop: (cb) => window.addEventListener("popstate", cb),
  };
}
