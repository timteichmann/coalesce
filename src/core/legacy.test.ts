// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { STEPS, migrate, type Step } from "./legacy.ts";
import { STATE_VERSION } from "./state.ts";

describe("migrate", () => {
  it("has a step for every version up to the current one", () => {
    for (let v = 2; v <= STATE_VERSION; v++) expect(STEPS.some((s) => s.to === v), `step to ${v}`).toBe(true);
  });

  it("runs steps in order and stamps each version", () => {
    const steps: Step[] = [
      { to: 3, date: "2027-01-02", run: (r) => ({ ...r, c: (r["b"] as number) + 1 }) },
      { to: 2, date: "2027-01-01", run: (r) => ({ ...r, b: 1 }) },
    ];
    expect(migrate({ version: 1 }, steps)).toEqual({ version: 3, b: 1, c: 2 });
    expect(migrate({ version: 3, x: 1 }, steps)).toEqual({ version: 3, x: 1 });
  });

  it("leaves non-objects alone", () => {
    expect(migrate("nope")).toBe("nope");
    expect(migrate(null)).toBeNull();
  });

  it("moves a save onto the 60 × 60 map, keeping the start land in the middle", () => {
    const old = (x: number, y: number) => y * 128 + x;
    const plot = (px: number, py: number) => py * 64 + px;
    const out = migrate({
      version: 1,
      land: [plot(30, 30), plot(33, 33), plot(0, 0)],
      ground: { fire: [old(64, 62), old(5, 5)] },
      items: [[old(60, 60), "stone:1"], [old(127, 127), "stone:2"]],
      spawners: [{ kind: "quarry", x: 63, y: 63 }, { kind: "far", x: 2, y: 2 }],
      machines: [{ kind: "kiln", x: 34, y: 93 }],
      containers: [],
      era: 2,
    }) as Record<string, unknown>;
    expect(out["version"]).toBe(2);
    expect(out["land"]).toEqual([13 * 30 + 13, 16 * 30 + 16]);
    expect(out["ground"]).toEqual({ fire: [28 * 60 + 30] });
    expect(out["items"]).toEqual([[26 * 60 + 26, "stone:1"]]);
    expect(out["spawners"]).toEqual([{ kind: "quarry", x: 29, y: 29 }]);
    expect(out["machines"]).toEqual([{ kind: "kiln", x: 0, y: 59 }]);
    expect(out["era"]).toBe(2);
  });
});
