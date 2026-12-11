// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { MemoryStorage, openStorage } from "./storage.ts";

describe("storage", () => {
  it("falls back to memory without IndexedDB or localStorage", async () => {
    const s = await openStorage("test");
    expect(s.kind).toBe("memory");
  });

  it("stores, lists and deletes strings", async () => {
    const s = new MemoryStorage();
    expect(await s.get("a")).toBeNull();
    await s.set("a", "1");
    await s.set("b", "2");
    expect(await s.get("a")).toBe("1");
    expect((await s.keys()).sort()).toEqual(["a", "b"]);
    await s.delete("a");
    expect(await s.keys()).toEqual(["b"]);
  });
});
