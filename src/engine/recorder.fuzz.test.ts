// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The frame recorder must put down exactly the pixels a full repaint would,
// however frames change. Random frame sequences, changed between frames
// the ways a game changes them (draws moved, recoloured, faded, added,
// removed, reordered, clipped or transformed otherwise, images replaced by
// ones that declare what changed), are drawn through the recorder and
// directly, and every frame's pixels compared.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FakeCanvas, installFakeCanvas } from "../../tools/fakeCanvas.ts";
import { bake, derive, setCanvasFactory, type Baked } from "./bake.ts";
import type { Draw2D } from "./gfx.ts";
import { Recorder } from "./recorder.ts";
import { random, randomInt, type Seeded } from "./rng.ts";

const W = 48;
const H = 40;
const COLOURS = ["#ff0000", "#00ff00", "#0000ff", "#ffff00", "#ff00ff", "#00ffff", "#808080", "#ffffff"];

type Thing =
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill: string; alpha: number }
  | { kind: "image"; img: number; x: number; y: number; scale: number; alpha: number; flip: boolean }
  | { kind: "part"; img: number; sx: number; x: number; y: number; scale: number }
  | { kind: "clip"; x: number; y: number; w: number; h: number; inner: Thing[] };

interface World {
  things: Thing[];
  /** Camera: scale and offset of everything but the background. */
  zoom: number;
  ox: number;
  oy: number;
  images: Baked[];
}

function paintImage(rng: Seeded, w: number, h: number): Baked {
  return bake(w, h, (ctx) => {
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = COLOURS[randomInt(rng, COLOURS.length)]!;
      ctx.fillRect(randomInt(rng, w), randomInt(rng, h), 1 + randomInt(rng, w), 1 + randomInt(rng, h));
    }
  });
}

/** A copy of `from` with a random rectangle painted over, declared to the recorder (or, now and then, a new image declared nothing). */
function changeImage(rng: Seeded, from: Baked): Baked {
  const w = from.width;
  const h = from.height;
  const x = randomInt(rng, w);
  const y = randomInt(rng, h);
  const rw = 1 + randomInt(rng, w - x);
  const rh = 1 + randomInt(rng, h - y);
  const img = bake(w, h, (ctx) => {
    ctx.drawImage(from as unknown as CanvasImageSource, 0, 0, w, h);
    ctx.fillStyle = COLOURS[randomInt(rng, COLOURS.length)]!;
    ctx.fillRect(x, y, rw, rh);
  });
  if (random(rng) < 0.9) derive(img, from, [x, y, rw, rh]);
  return img;
}

function newThing(rng: Seeded, depth: number): Thing {
  const r = random(rng);
  const x = randomInt(rng, 40) - 8;
  const y = randomInt(rng, 34) - 8;
  if (r < 0.4) return { kind: "rect", x, y, w: 1 + randomInt(rng, 12), h: 1 + randomInt(rng, 12), fill: COLOURS[randomInt(rng, COLOURS.length)]!, alpha: random(rng) < 0.7 ? 1 : 0.5 };
  if (r < 0.65) return { kind: "image", img: randomInt(rng, 3), x, y, scale: 1 + randomInt(rng, 2), alpha: random(rng) < 0.8 ? 1 : 0.5, flip: random(rng) < 0.2 };
  if (r < 0.85 || depth > 0) return { kind: "part", img: randomInt(rng, 3), sx: randomInt(rng, 3) * 2, x, y, scale: 1 + randomInt(rng, 2) };
  const inner: Thing[] = [];
  for (let k = randomInt(rng, 4); k > 0; k--) inner.push(newThing(rng, depth + 1));
  return { kind: "clip", x, y, w: 4 + randomInt(rng, 20), h: 4 + randomInt(rng, 20), inner };
}

/** Changes the world the way a frame might: one to a few edits. */
function edit(rng: Seeded, w: World): void {
  for (let n = 1 + randomInt(rng, 3); n > 0; n--) {
    const list = w.things.length > 0 && random(rng) < 0.3 ? pickClip(rng, w.things) ?? w.things : w.things;
    const i = randomInt(rng, Math.max(1, list.length));
    const t = list[i];
    const r = random(rng);
    if (r < 0.15 || !t) list.splice(randomInt(rng, list.length + 1), 0, newThing(rng, list === w.things ? 0 : 1));
    else if (r < 0.27) list.splice(i, 1);
    else if (r < 0.35 && list.length > 1) {
      const j = randomInt(rng, list.length);
      [list[i], list[j]] = [list[j]!, list[i]!];
    } else if (r < 0.6) {
      t.x += randomInt(rng, 5) - 2;
      t.y += randomInt(rng, 5) - 2;
    } else if (r < 0.7) {
      if (t.kind === "rect") t.fill = COLOURS[randomInt(rng, COLOURS.length)]!;
      else if (t.kind === "image") t.alpha = t.alpha === 1 ? 0.5 : random(rng) < 0.2 ? 0 : 1;
      else if (t.kind === "part") t.sx = randomInt(rng, 3) * 2;
      else t.w = Math.max(1, t.w + randomInt(rng, 7) - 3);
    } else if (r < 0.8) {
      const k = randomInt(rng, w.images.length);
      w.images[k] = changeImage(rng, w.images[k]!);
    } else if (r < 0.85) {
      w.zoom = w.zoom === 1 ? 2 : 1;
    } else if (r < 0.9) {
      w.ox += randomInt(rng, 3) - 1;
    }
    // else: nothing this time (an unchanged frame).
  }
}

function pickClip(rng: Seeded, list: Thing[]): Thing[] | null {
  const clips = list.filter((t) => t.kind === "clip");
  return clips.length > 0 ? (clips[randomInt(rng, clips.length)] as Extract<Thing, { kind: "clip" }>).inner : null;
}

function drawThing(ctx: Draw2D, w: World, t: Thing): void {
  const z = w.zoom;
  const tf = (flip = false, cx = 0) => ctx.setTransform(flip ? -z : z, 0, 0, z, w.ox + (flip ? 2 * cx * z : 0), w.oy);
  switch (t.kind) {
    case "rect":
      tf();
      ctx.globalAlpha = t.alpha;
      ctx.fillStyle = t.fill;
      ctx.fillRect(t.x, t.y, t.w, t.h);
      break;
    case "image": {
      const img = w.images[t.img]!;
      tf(t.flip, t.x + (img.width * t.scale) / 2);
      ctx.globalAlpha = t.alpha;
      ctx.drawImage(img, t.x, t.y, img.width * t.scale, img.height * t.scale);
      break;
    }
    case "part": {
      tf();
      ctx.globalAlpha = 1;
      ctx.drawImage(w.images[t.img]!, t.sx, 0, 2, 2, t.x, t.y, 2 * t.scale, 2 * t.scale);
      break;
    }
    case "clip":
      ctx.save();
      tf();
      ctx.beginPath();
      ctx.rect(t.x, t.y, t.w, t.h);
      ctx.clip();
      for (const u of t.inner) drawThing(ctx, w, u);
      ctx.restore();
      break;
  }
}

function drawWorld(ctx: Draw2D, w: World): void {
  // Every frame covers the canvas first, as the game's do.
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = "#102030";
  ctx.fillRect(0, 0, W, H);
  for (const t of w.things) drawThing(ctx, w, t);
}

describe("Recorder, randomly", () => {
  beforeAll(installFakeCanvas);
  afterAll(() => setCanvasFactory(null));

  it.each([1, 2, 3, 4, 5, 6, 7, 8])("gives every frame the pixels of a full repaint (seed %i)", (seed) => {
    const rng: Seeded = { rng: seed * 7919 };
    const world: World = { things: [], zoom: 1, ox: 0, oy: 0, images: [paintImage(rng, 6, 2), paintImage(rng, 4, 4), paintImage(rng, 5, 3)] };
    for (let k = 0; k < 12; k++) world.things.push(newThing(rng, 0));
    const canvas = new FakeCanvas(W, H);
    const rec = new Recorder(canvas.getContext("2d") as unknown as Draw2D);
    rec.setSize(W, H);
    let partial = 0;
    for (let f = 0; f < 400; f++) {
      if (f > 0) edit(rng, world);
      const before = rec.stats.painted;
      rec.begin();
      drawWorld(rec, world);
      rec.end();
      const share = rec.stats.painted - before;
      if (share > 0 && share < 1) partial++;
      const direct = new FakeCanvas(W, H);
      drawWorld(direct.getContext("2d") as unknown as Draw2D, world);
      if (!canvas.data.every((v, i) => v === direct.data[i])) throw new Error(`frame ${f} differs from a full repaint`);
    }
    // Most changed frames should repaint only part of the canvas, or this tests little.
    expect(partial).toBeGreaterThan(100);
  });
});
