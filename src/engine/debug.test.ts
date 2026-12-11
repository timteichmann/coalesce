// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, describe, expect, it } from "vitest";
import { DEBUG, mark, measure, setProbeSink } from "./debug.ts";

describe("probe", () => {
  afterEach(() => setProbeSink(null));

  it("stays idle without a sink", () => {
    expect(mark()).toBe(0);
    measure("x", 0);
  });

  it("reports sections to the sink in debug builds", () => {
    const got: string[] = [];
    setProbeSink({ section: (name, ms) => got.push(`${name} ${ms >= 0}`) });
    measure("ground", mark());
    expect(got).toEqual(DEBUG ? ["ground true"] : []);
  });
});
