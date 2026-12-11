// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Build configuration. The version comes from APP_VERSION (set by the deploy
// workflow) or package.json; the build stamp names the commit, with a "+"
// when the tree had uncommitted changes, so About always says what it runs.

import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";
import { pwa } from "./tools/pwa.ts";

const pkg = JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as { version: string };

function git(args: string): string {
  try {
    return execSync(`git ${args}`, { stdio: ["ignore", "pipe", "ignore"] }).toString().trim();
  } catch {
    return "";
  }
}

function buildStamp(): string {
  const hash = git("rev-parse --short HEAD") || "unknown";
  const dirty = git("status --porcelain") !== "" ? "+" : "";
  const date = new Date().toISOString().slice(0, 16).replace("T", " ");
  return `${hash}${dirty} ${date} UTC`;
}

const [major, minor] = pkg.version.split(".");
const version = process.env.APP_VERSION || `${major}.${minor}.0-dev`;

// Debug tools (the ?perf overlay, profiler and log; see src/engine/debug.ts)
// are built in unless COALESCE_DEBUG=0. To ship without them, set it in
// the deploy workflow or change the default here.
const debug = (process.env.COALESCE_DEBUG ?? "1") !== "0";

const banner =
  "/*! Coalesce | SPDX-FileCopyrightText: 2026 Tim Teichmann | SPDX-License-Identifier: AGPL-3.0-only */";

export default defineConfig({
  base: "./",
  plugins: [
    pwa(
      {
        name: "Coalesce",
        shortName: "Coalesce",
        description: "Merge and build your way from the stone age to the singularity.",
        colour: "#13151f",
      },
      version,
    ),
  ],
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_BUILD__: JSON.stringify(buildStamp()),
    __DEBUG__: JSON.stringify(debug),
  },
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: { postBanner: banner },
    },
  },
  test: {
    testTimeout: 0,
    hookTimeout: 0,
    silent: false,
  },
});
