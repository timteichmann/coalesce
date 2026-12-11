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
});
