// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { ScreenAwake, type WakeLockHost } from "./wakelock.ts";

function fakeHost(refuse = false) {
  let hidden = false;
  let visible: (() => void) | null = null;
  const locks: { released: boolean; release: () => void }[] = [];
  let requests = 0;
  const host: WakeLockHost = {
    wakeLock: {
      request: () => {
        requests++;
        if (refuse) return Promise.reject(new Error("NotAllowedError"));
        let onRelease = () => {};
        const lock = {
          released: false,
          addEventListener: (_: "release", cb: () => void) => void (onRelease = cb),
          release: () => {
            lock.released = true;
            onRelease();
          },
        };
        locks.push(lock);
        return Promise.resolve(lock);
      },
    },
    hidden: () => hidden,
    onVisible: (cb) => void (visible = cb),
  };
  return {
    host,
    locks,
    requests: () => requests,
    hide: () => {
      hidden = true;
      locks.forEach((l) => l.released || l.release());
    },
    show: () => {
      hidden = false;
      visible?.();
    },
  };
}

const settle = () => new Promise((r) => setTimeout(r, 0));

describe("ScreenAwake", () => {
  it("holds the lock once and asks again after the page was hidden", async () => {
    const f = fakeHost();
    const awake = new ScreenAwake(f.host);
    awake.request();
    awake.request();
    await settle();
    expect(awake.active).toBe(true);
    awake.request();
    expect(f.requests()).toBe(1);
    f.hide();
    expect(awake.active).toBe(false);
    awake.request();
    expect(f.requests()).toBe(1);
    f.show();
    await settle();
    expect(awake.active).toBe(true);
    expect(f.requests()).toBe(2);
  });

  it("lets a refusal pass and tries again on the next request", async () => {
    const f = fakeHost(true);
    const awake = new ScreenAwake(f.host);
    awake.request();
    await settle();
    expect(awake.active).toBe(false);
    awake.request();
    expect(f.requests()).toBe(2);
  });

  it("does nothing without the API", () => {
    const awake = new ScreenAwake({ hidden: () => false, onVisible: () => {} });
    awake.request();
    expect(awake.active).toBe(false);
  });
});
