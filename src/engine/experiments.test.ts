// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { parseExperiments } from "./experiments.ts";

describe("parseExperiments", () => {
  it("reads switches with or without values", () => {
    expect(parseExperiments("?perf&noskip=1&nosheet")).toEqual({
      nobitmap: false,
      noskip: true,
      nodamage: false,
      nosleep: false,
      noaudio: false,
      nolayer: false,
      nosheet: true,
      noreshuffle: false,
      perf: true,
    });
    expect(parseExperiments("").perf).toBe(false);
  });
});
