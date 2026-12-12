// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { BackGuard, type HistoryHost } from "./back.ts";

/** A history as a stack of guard entries; `back()` pops one like the browser. */
function fakeHistory(): HistoryHost & { depth: number; back(): void } {
  let pop: () => void = () => {};
  const h = {
    depth: 0,
    push: () => void h.depth++,
    onPop: (cb: () => void) => void (pop = cb),
    back: () => {
      if (h.depth === 0) throw new Error("left the page");
      h.depth--;
      pop();
    },
  };
  return h;
}

describe("the back guard", () => {
  it("is put up on the first input, once", () => {
    const h = fakeHistory();
    const guard = new BackGuard(h, () => true);
    expect(h.depth).toBe(0);
    guard.arm();
    guard.arm();
    expect(h.depth).toBe(1);
    expect(guard.armed).toBe(true);
  });

  it("hands a back press to the game and goes back up when it was used", () => {
    const h = fakeHistory();
    let presses = 0;
    const guard = new BackGuard(h, () => (presses++, true));
    guard.arm();
    h.back();
    h.back();
    expect(presses).toBe(2);
    expect(h.depth).toBe(1);
  });

  it("stays down when unused, so the next back leaves, until the next input", () => {
    const h = fakeHistory();
    const guard = new BackGuard(h, () => false);
    guard.arm();
    h.back();
    expect(h.depth).toBe(0);
    expect(guard.armed).toBe(false);
    expect(() => h.back()).toThrow("left the page");
    guard.arm();
    expect(h.depth).toBe(1);
  });
});
