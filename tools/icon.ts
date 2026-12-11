// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Icons from a pixel map. assets-src/branding/icon.txt holds the icon as
// rows of palette keys (full bleed, content inside the middle 80 % so it
// also works as a maskable icon). renderIcon() scales it by a whole number
// into PNG bytes; the PWA plugin uses it at build time.
// Usage: node tools/icon.ts <size> <out.png>   (size: a multiple of the map)

import { readFileSync, writeFileSync } from "node:fs";
import { parseRows } from "../src/engine/sprites.ts";
import { PALETTE } from "../src/engine/palette.ts";
import { encodePng } from "./png.ts";

export const ICON_SOURCE = new URL("../assets-src/branding/icon.txt", import.meta.url);

export function readIcon(): string[] {
  return readFileSync(ICON_SOURCE, "utf8").split("\n").filter((l) => l.trim() !== "");
}

/** The icon at `size` pixels square; `size` must be a whole multiple of the map. */
export function renderIcon(rows: readonly string[], size: number): Uint8Array {
  const p = parseRows("icon", rows);
  if (p.width !== p.height) throw new Error(`icon is ${p.width}×${p.height}, must be square`);
  if (size % p.width !== 0) throw new Error(`icon size ${size} is not a multiple of ${p.width}`);
  const k = size / p.width;
  const out = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const key = p.keys[Math.floor(y / k) * p.width + Math.floor(x / k)]!;
      if (key === ".") continue;
      const hex = PALETTE[key]!;
      const i = (y * size + x) * 4;
      out[i] = parseInt(hex.slice(1, 3), 16);
      out[i + 1] = parseInt(hex.slice(3, 5), 16);
      out[i + 2] = parseInt(hex.slice(5, 7), 16);
      out[i + 3] = 255;
    }
  }
  return encodePng(size, size, out);
}

if (import.meta.main) {
  const [size, file] = process.argv.slice(2);
  if (!size || !file) throw new Error("usage: node tools/icon.ts <size> <out.png>");
  writeFileSync(file, renderIcon(readIcon(), Number(size)));
  console.log(`wrote ${file}`);
}
