// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { MemoryStorage } from "../engine/storage.ts";
import { MAX_SEGMENTS, PowerLog, SEGMENT, summarizePower } from "./power.ts";

describe("PowerLog", () => {
  it("keeps rows across sessions", async () => {
    const storage = new MemoryStorage();
    const a = await PowerLog.open(storage);
    expect(a.session).toBe(1);
    a.add({ visible_s: 60, awake_s: 6 }, 1000);
    await a.flush();
    const b = await PowerLog.open(storage);
    expect(b.session).toBe(2);
    expect(b.rows).toEqual([{ at: 1000, session: 1, visible_s: 60, awake_s: 6 }]);
    b.add({ visible_s: 30, awake_s: 3, tiles_ms: 4 }, 2000);
    expect(b.csv(["v"])).toBe("# v\n# one row per minute of visible play; at_s = when it ended (s since 1970)\n" +
      "# awake_*_s = seconds the loop ran because of *; *_ms = total ms in a probed part (bake runs inside ground and items_layer, items_layer inside tiles, diff inside replay)\n" +
      "session,at_s,visible_s,awake_s,tiles_ms\n1,1,60,6,\n2,2,30,3,4\n");
  });

  it("drops the oldest segments past the cap", async () => {
    const storage = new MemoryStorage();
    const log = await PowerLog.open(storage);
    const total = (MAX_SEGMENTS + 2) * SEGMENT + 7;
    for (let i = 0; i < total; i++) log.add({ n: i }, i);
    await log.flush();
    expect(log.rows.length).toBe((MAX_SEGMENTS - 1) * SEGMENT + 7);
    expect(log.rows.at(-1)!["n"]).toBe(total - 1);
    const again = await PowerLog.open(storage);
    expect(again.rows.map((r) => r["n"])).toEqual(log.rows.map((r) => r["n"]));
    expect((await storage.keys()).filter((k) => k.startsWith("power.")).length).toBe(MAX_SEGMENTS);
  });

  it("starts over when a segment is damaged", async () => {
    const storage = new MemoryStorage();
    const log = await PowerLog.open(storage);
    for (let i = 0; i < SEGMENT + 1; i++) log.add({ n: i }, i);
    await log.flush();
    await storage.set("power.0", "[1,2");
    const again = await PowerLog.open(storage);
    expect(again.rows).toEqual([]);
    again.add({ n: 1 }, 1);
    await again.flush();
    expect((await PowerLog.open(storage)).rows.length).toBe(1);
    expect((await storage.keys()).filter((k) => k.startsWith("power.")).length).toBe(1);
  });
});

describe("summarizePower", () => {
  it("adds rows up and names the top part and reason", () => {
    const s = summarizePower([
      { visible_s: 60, awake_s: 30, frames: 1800, work_ms: 3600, janks: 2, gap_max_ms: 99, tiles_ms: 900, tiles_max_ms: 9, sim_ms: 100, awake_input_s: 20, awake_animals_s: 10 },
      { visible_s: 60, awake_s: 0, frames: 0, work_ms: 0, janks: 0, sim_ms: 1000, awake_animals_s: 0 },
    ]);
    expect(s).toEqual({ seconds: 120, awake: 0.25, fps: 60, work: 2, janks: 1, busiest: "sim", awakeFor: "input" });
    expect(summarizePower([])).toMatchObject({ seconds: 0, awake: 0, busiest: "" });
  });
});
