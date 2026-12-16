// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, describe, expect, it, vi } from "vitest";
import { choiceSetting, toggleSetting } from "./setting.ts";

describe("toggleSetting", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("defaults, remembers and notifies", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    const s = toggleSetting("x", true);
    expect(s.get()).toBe(true);
    const seen: boolean[] = [];
    s.onChange((on) => seen.push(on));
    expect(s.toggle()).toBe(false);
    expect(store.get("coalesce.x")).toBe("0");
    expect(toggleSetting("x", true).get()).toBe(false);
    s.set(false);
    expect(seen).toEqual([false]);
  });

  it("works without storage", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    });
    const s = toggleSetting("y", false);
    s.set(true);
    expect(s.get()).toBe(true);
  });
});

describe("choiceSetting", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("defaults, steps round, remembers and notifies", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    const options = ["a", "b", "c"] as const;
    const s = choiceSetting("pick", options, "b");
    expect(s.get()).toBe("b");
    const seen: string[] = [];
    s.onChange((v) => seen.push(v));
    expect(s.next()).toBe("c");
    expect(s.next()).toBe("a");
    expect(store.get("coalesce.pick")).toBe("a");
    expect(choiceSetting("pick", options, "b").get()).toBe("a");
    s.set("a");
    expect(seen).toEqual(["c", "a"]);
  });

  it("reads an unknown stored value as the fallback", () => {
    vi.stubGlobal("localStorage", { getItem: () => "huge", setItem: () => {} });
    expect(choiceSetting("pick", ["a", "b"], "b").get()).toBe("b");
  });
});
