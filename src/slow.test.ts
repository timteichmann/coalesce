// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { afterEach, describe, expect, it, vi } from "vitest";
import { warnIfSlow } from "./slow.ts";

describe("warnIfSlow", () => {
  afterEach(() => vi.restoreAllMocks());

  it("stays quiet within budget", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(warnIfSlow("thing", 5, 10)).toBe(false);
    expect(warn).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
  });

  it("warns over budget without throwing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    expect(warnIfSlow("thing", 15, 10)).toBe(true);
    expect(warn.mock.calls.length + log.mock.calls.length).toBe(1);
  });
});
