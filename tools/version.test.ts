// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { nextVersion } from "./version.ts";

describe("nextVersion", () => {
  it("starts at zero without tags", () => {
    expect(nextVersion("0.1.0", [])).toBe("0.1.0");
  });

  it("adds one to the highest patch of the same x.y", () => {
    expect(nextVersion("0.1.0", ["v0.1.0", "v0.1.9", "v0.1.10", "v0.1.2"])).toBe("0.1.11");
  });

  it("ignores other versions and odd tags", () => {
    expect(nextVersion("0.2.0", ["v0.1.7", "v1.2.3", "v0.2.x", "v0.2.3-rc", "nightly"])).toBe("0.2.0");
  });

  it("rejects a version without x.y", () => {
    expect(() => nextVersion("latest", [])).toThrow();
  });
});
