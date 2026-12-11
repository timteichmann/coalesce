// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { readIcon, renderIcon } from "./icon.ts";
import { manifest, serviceWorker } from "./pwa.ts";

describe("icon", () => {
  it("parses as a square pixel map in palette keys", () => {
    const rows = readIcon();
    expect(rows.length).toBe(rows[0]!.length);
    const png = renderIcon(rows, rows.length * 6);
    expect([...png.subarray(1, 4)].map((c) => String.fromCharCode(c)).join("")).toBe("PNG");
  });

  it("only scales by whole numbers", () => {
    const rows = readIcon();
    expect(() => renderIcon(rows, rows.length * 6 + 1)).toThrow(/not a multiple/);
  });
});

describe("pwa", () => {
  it("writes a manifest with any and maskable icons", () => {
    const m = JSON.parse(manifest({ name: "N", shortName: "S", description: "D", colour: "#000000" })) as {
      start_url: string;
      icons: { purpose: string }[];
    };
    expect(m.start_url).toBe("./");
    expect(m.icons.map((i) => i.purpose)).toContain("maskable");
  });

  it("writes a worker that caches this version's files and parses", () => {
    const src = serviceWorker("1.2.3", ["assets/index-abc.js", "icon-32.png"]);
    expect(src).toContain('"coalesce-1.2.3"');
    expect(src).toContain('"assets/index-abc.js"');
    expect(() => new Function(src)).not.toThrow();
  });
});
