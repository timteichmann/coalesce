// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

import { describe, expect, it } from "vitest";
import { Camera } from "./camera.ts";

function camera() {
  const c = new Camera();
  c.setView(1000, 2000);
  c.setBounds({ x: 0, y: 0, w: 320, h: 320 });
  c.x = 160;
  c.y = 160;
  c.zoom = 4;
  return c;
}

describe("Camera", () => {
  it("maps between world and screen", () => {
    const c = camera();
    expect(c.toScreenX(160)).toBe(500);
    expect(c.toScreenY(170)).toBe(1040);
    expect(c.toWorldX(c.toScreenX(37.5))).toBeCloseTo(37.5);
  });

  it("keeps the point under the fingers fixed while zooming", () => {
    const c = camera();
    const wx = c.toWorldX(800);
    const wy = c.toWorldY(300);
    c.zoomAt(800, 300, 1.7);
    expect(c.zoom).toBeCloseTo(6.8);
    expect(c.toScreenX(wx)).toBeCloseTo(800);
    expect(c.toScreenY(wy)).toBeCloseTo(300);
  });

  it("clamps zoom and keeps the centre on the map", () => {
    const c = camera();
    c.zoomAt(500, 1000, 1000);
    expect(c.zoom).toBe(c.maxZoom);
    c.zoomAt(500, 1000, 0.00001);
    expect(c.zoom).toBe(c.minZoom);
    c.pan(1e6, -1e6);
    expect(c.x).toBe(0);
    expect(c.y).toBe(320);
  });

  it("pans with the drag direction", () => {
    const c = camera();
    c.pan(40, 0);
    expect(c.x).toBe(150);
  });

  it("zooms out on positive wheel steps", () => {
    const c = camera();
    c.wheel(500, 1000, 1);
    expect(c.zoom).toBeLessThan(4);
  });

  it("reports the visible world rectangle", () => {
    const c = camera();
    expect(c.visible()).toEqual({ x: 35, y: -90, w: 250, h: 500 });
  });

  it("with an overhang, shows at most that share of the view past the bounds", () => {
    const cam = new Camera();
    cam.setView(400, 800);
    cam.zoom = 2; // 200 × 400 world pixels visible
    cam.overhang = 0.25;
    cam.setBounds({ x: 0, y: 0, w: 1000, h: 1000 });
    cam.pan(1e6, 1e6); // drag far right and down: the view goes up and left
    expect(cam.visible().x).toBe(-50);
    expect(cam.visible().y).toBe(-100);
    cam.pan(-1e6, -1e6);
    expect(cam.visible().x + cam.visible().w).toBe(1050);
    expect(cam.visible().y + cam.visible().h).toBe(1100);
    // Bounds narrower than half the view: held in the middle.
    cam.setBounds({ x: 0, y: 0, w: 60, h: 1000 });
    cam.pan(300, 0);
    expect(cam.x).toBe(30);
  });
});
