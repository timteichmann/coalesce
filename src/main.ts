// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Boot. For now this only proves the page loads; the display, input,
// storage, scenes and loop are wired in here as the engine grows.

const canvas = document.getElementById("game");
if (!(canvas instanceof HTMLCanvasElement)) throw new Error("missing #game canvas");
const ctx = canvas.getContext("2d");
if (ctx) {
  canvas.width = 1;
  canvas.height = 1;
  ctx.fillStyle = "#14121c";
  ctx.fillRect(0, 0, 1, 1);
}
console.info(`Coalesce ${__APP_VERSION__} (${__APP_BUILD__})`);
