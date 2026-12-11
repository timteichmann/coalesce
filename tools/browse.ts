// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Opens the game in headless Chromium on a phone-sized screen, takes a
// screenshot to shots/browse.png and prints console errors.
// Usage: npm run browse [-- --landscape]

import { mkdirSync } from "node:fs";
import { withGame } from "./browser.ts";

const landscape = process.argv.includes("--landscape");

await withGame(async (browser, url) => {
  const page = await browser.newPage(landscape ? { width: 915, height: 412 } : { width: 412, height: 915 });
  await page.goto(url);
  await page.waitFor("document.getElementById('game')?.width > 1");
  await new Promise((r) => setTimeout(r, 500));
  mkdirSync("shots", { recursive: true });
  await page.screenshot("shots/browse.png");
  console.log("wrote shots/browse.png");
  for (const line of page.logs) console.log(line);
  if (page.errors.length > 0) {
    console.error(`${page.errors.length} error(s):`);
    for (const e of page.errors) console.error(e);
    process.exitCode = 1;
  }
});
