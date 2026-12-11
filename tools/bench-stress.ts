// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Runs the ?stress world benchmark in headless Chromium with the CPU
// throttled, at several zoom levels, and prints frame rate, our own draw
// time (recording) and the canvas replay time per frame.
// Usage: npm run bench:stress [-- <counts, e.g. 3000,10000> <throttle> <mode>]
// Headless Chromium here renders in software, so raster costs are far from
// a phone's; compare runs with each other, and check phones with ?perf.

import { withGame } from "./browser.ts";

const counts = (process.argv[2] ?? "3000").split(",").map(Number);
const throttle = Number(process.argv[3] ?? 4);
const mode = process.argv[4] ?? "both";
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

await withGame(async (browser, url) => {
  for (const n of counts) {
    const page = await browser.newPage();
    await page.send("Emulation.setCPUThrottlingRate", { rate: throttle });
    await page.goto(`${url}?stress=${n}&nosleep&mode=${mode}`);
    await page.waitFor("window.__game?.stress", 30000);
    await page.eval(`(() => {
      const s = __game.stress, rec = __game.recorder;
      const draw = s.draw.bind(s), end = rec.end.bind(rec);
      window.__bench = { draw: [], replay: [], frames: 0, t0: 0 };
      s.draw = (f) => { const a = performance.now(); draw(f); __bench.draw.push(performance.now() - a); };
      rec.end = () => { const a = performance.now(); const v = end(); __bench.replay.push(performance.now() - a); return v; };
      const tick = () => { __bench.frames++; requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    })()`);
    for (const z of [3, 1.5, 0.7, 0.35, 0.2]) {
      await page.eval(`__game.stress.setZoom(${z})`);
      await sleep(1500); // let caches fill
      await page.eval(`Object.assign(__bench, { draw: [], replay: [], frames: 0, t0: performance.now() })`);
      await sleep(3000);
      const r = await page.eval<{ fps: number; draw: number; replay: number; draws: number }>(`(() => {
        const avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
        const s = (performance.now() - __bench.t0) / 1000;
        return { fps: __bench.frames / s, draw: avg(__bench.draw), replay: avg(__bench.replay), draws: __game.stress.draws };
      })()`);
      console.log(
        `items ${String(n).padStart(6)}  zoom ${z.toFixed(2).padStart(5)}  draws ${String(r.draws).padStart(6)}  ` +
          `fps ${r.fps.toFixed(1).padStart(5)}  draw ${r.draw.toFixed(2).padStart(6)} ms  replay ${r.replay.toFixed(2).padStart(7)} ms`,
      );
    }
    if (page.errors.length > 0) console.error("errors:", page.errors);
  }
});
