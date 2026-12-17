// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryStorage } from "../engine/storage.ts";
import { SAVE_KEY, SaveManager, exportSave, importSave } from "./saves.ts";
import { STATE_VERSION, newState, parseState } from "./state.ts";

const opts = { seed: () => 7, now: () => new Date("2026-12-11T12:00:00Z") };

describe("SaveManager", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts fresh without a save", async () => {
    const m = new SaveManager(new MemoryStorage(), opts);
    expect(await m.load()).toEqual(newState(7));
  });

  it("saves after a pause, once for a burst of changes", async () => {
    const storage = new MemoryStorage();
    const set = vi.spyOn(storage, "set");
    const m = new SaveManager(storage, opts);
    let state = newState(1);
    for (let i = 0; i < 5; i++) {
      state = { ...state, rng: i };
      m.changed(() => state);
    }
    expect(set).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(400);
    expect(set).toHaveBeenCalledTimes(1);
    expect(JSON.parse((await storage.get(SAVE_KEY))!)).toEqual({ ...newState(1), rng: 4 });
  });

  it("resets to a new game, dropping pending changes", async () => {
    const storage = new MemoryStorage();
    const m = new SaveManager(storage, opts);
    await m.replace({ ...newState(3), tick: 99 });
    m.changed(() => ({ ...newState(3), tick: 100 }));
    await m.reset();
    await vi.advanceTimersByTimeAsync(1000);
    expect(await new SaveManager(storage, opts).load()).toEqual(newState(7));
  });

  it("flushes at once on demand", async () => {
    const storage = new MemoryStorage();
    const m = new SaveManager(storage, opts);
    m.changed(() => newState(3));
    await m.flush();
    expect(await new SaveManager(storage, opts).load()).toEqual(newState(3));
  });

  it("keeps an unreadable save aside and starts fresh", async () => {
    const storage = new MemoryStorage();
    await storage.set(SAVE_KEY, "{broken");
    const state = await new SaveManager(storage, opts).load();
    expect(state).toEqual(newState(7));
    expect(await storage.get("save.broken.2026-12-11T12:00:00.000Z")).toBe("{broken");
  });
});

describe("parseState", () => {
  it("repairs damage and drops unknown fields", () => {
    // No guide list: a save from before the guide (see game/legacy.ts).
    const { guide: _, ...unguided } = newState(1);
    expect(parseState({ version: STATE_VERSION, rng: "x", junk: 1 })).toEqual(unguided);
    expect(parseState({ version: STATE_VERSION, guide: ["era:one", 3, "era:one"] })?.guide).toEqual(["era:one"]);
    expect(
      parseState({
        version: STATE_VERSION,
        rng: 5,
        land: [3, 3, -1, "x"],
        items: [[7, "rock:1"], [-2, "rock:1"], ["a", "b"], [8, 9]],
        spawners: [{ kind: "pile", x: 2, y: "bad", stock: 3 }, { x: 1 }],
        currencies: { one: 12.7, two: -4 },
      }),
    ).toEqual({
      ...newState(5),
      guide: undefined,
      land: [3],
      items: [[7, "rock:1"]],
      spawners: [{ kind: "pile", x: 2, y: 0, stock: 3, timer: 0 }],
      currencies: { one: 12, two: 0 },
    });
    expect(parseState([])).toBeNull();
  });
});

describe("export and import", () => {
  it("round-trips a state", () => {
    const s = newState(42);
    expect(importSave(exportSave(s, new Date(0), "0.1.0"))).toEqual(s);
  });

  it("rejects files that aren't saves", () => {
    expect(() => importSave("hello")).toThrow("not a Coalesce save");
    expect(() => importSave(JSON.stringify({ tag: "other" }))).toThrow("not a Coalesce save");
    expect(() => importSave(JSON.stringify({ tag: "coalesce-save", state: 5 }))).toThrow("another version");
    expect(() => importSave(JSON.stringify({ tag: "coalesce-save", state: { version: STATE_VERSION, rng: 1, era: 0 }, junk: 1 }))).not.toThrow();
  });

  it("reads no save of another version", () => {
    expect(parseState({ ...newState(1), version: STATE_VERSION - 1 })).toBeNull();
    expect(parseState({ ...newState(1), version: undefined })).toBeNull();
  });
});
