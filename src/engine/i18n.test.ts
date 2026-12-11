// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { initialLanguage, msg, t } from "./i18n.ts";

describe("i18n", () => {
  it("returns English text with placeholders filled", () => {
    expect(t("Hello")).toBe("Hello");
    expect(t("{n} left of {m}", { n: 3, m: "ten" })).toBe("3 left of ten");
    expect(t("{missing} stays", {})).toBe("{missing} stays");
    expect(t(msg("Stone"))).toBe("Stone");
  });

  it("starts in a stored or browser language it knows, else English", () => {
    expect(initialLanguage(null, ["fr-FR", "en-GB"])).toBe("en");
    expect(initialLanguage("xx", [])).toBe("en");
  });
});
