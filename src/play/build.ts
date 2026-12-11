// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The build bar: the machines the player may buy, each with its price,
// along the bottom in portrait and down the right side in landscape. It
// appears once the first machine is unlocked. Slots are as big as the
// machine's own sprite (2 × 2 machines get wider slots rather than being
// squashed); the bar scrolls when they don't all fit. Dragging a slot
// out onto the map places the machine (the scene does that part).

import { machineSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { SMALL } from "../engine/font.ts";
import type { PointerAt } from "../engine/input.ts";
import { machinePrice, machineUnlocked } from "../game/rules.ts";
import type { World } from "../game/world.ts";
import { framePanel, type EraStyle } from "./style.ts";

/** Thickness of the bar in logical pixels: a 32 px sprite, padding and the price below. */
export const BAR = 48;
const PAD = 3;

interface Slot {
  kind: number;
  /** Offset along the bar, before scrolling, and length along it. */
  at: number;
  len: number;
}

export class BuildBar {
  /** Pixels scrolled along the bar. */
  scroll = 0;
  vertical = false;
  /** Where the bar is on screen, set by layout(). */
  x = 0;
  y = 0;
  w = 0;
  h = 0;
  private slots: Slot[] = [];
  private length = 0;

  /** The machine kinds on offer: every unlocked one, in content order. */
  static kinds(w: World): number[] {
    const out: number[] = [];
    for (let k = 0; k < w.cat.machines.length; k++) if (machineUnlocked(w, k)) out.push(k);
    return out;
  }

  /** Places the bar for a screen of the given logical size, below a top bar of `top` pixels. */
  layout(w: World, width: number, height: number, top: number): void {
    this.vertical = width > height;
    if (this.vertical) {
      this.x = width - BAR;
      this.y = top;
      this.w = BAR;
      this.h = height - top;
    } else {
      this.x = 0;
      this.y = height - BAR;
      this.w = width;
      this.h = BAR;
    }
    this.slots = [];
    let at = PAD;
    for (const kind of BuildBar.kinds(w)) {
      const size = w.cat.machines[kind]!.size * 16;
      const len = this.vertical ? size + 10 : size + 6;
      this.slots.push({ kind, at, len });
      at += len + PAD;
    }
    this.length = at;
    this.scrollBy(0);
  }

  get visible(): boolean {
    return this.slots.length > 0;
  }

  contains(p: PointerAt): boolean {
    return this.visible && p.x >= this.x && p.x < this.x + this.w && p.y >= this.y && p.y < this.y + this.h;
  }

  /** The machine kind under a point on the bar, or -1. */
  kindAt(p: PointerAt): number {
    if (!this.contains(p)) return -1;
    const along = (this.vertical ? p.y - this.y : p.x - this.x) + this.scroll;
    for (const s of this.slots) if (along >= s.at && along < s.at + s.len) return s.kind;
    return -1;
  }

  scrollBy(delta: number): void {
    const room = this.vertical ? this.h : this.w;
    this.scroll = Math.max(0, Math.min(this.length - room, this.scroll + delta));
  }

  draw(g: Gfx, style: EraStyle, w: World): void {
    if (!this.visible) return;
    framePanel(g, style, this.x - (this.vertical ? 0 : 1), this.y, this.w + (this.vertical ? 1 : 2), this.h + 1);
    g.clip(this.x + 1, this.y + 1, this.w - 2, this.h - 2, () => {
      for (const s of this.slots) {
        const kind = w.cat.machines[s.kind]!;
        const price = machinePrice(w, s.kind);
        const afford = w.currencies[kind.era]! >= price;
        const size = kind.size * 16;
        const along = s.at - this.scroll;
        const sx = this.vertical ? this.x + Math.floor((this.w - size) / 2) : this.x + along + 3;
        const sy = this.vertical ? this.y + along : this.y + 3 + (32 - size);
        g.panel(sx - 2, sy - 2, size + 4, size + 4, style.shadow, "inset");
        const sprite = machineSprite(w.cat, s.kind);
        if (sprite) g.sprite(sprite, sx, sy, { alpha: afford ? 1 : 0.45 });
        const label = String(price);
        const ty = this.vertical ? sy + size + 2 : this.y + this.h - 8;
        g.text(label, sx + size / 2, ty, { key: afford ? style.text : style.accent, shadow: style.shadow, align: "center", font: SMALL });
      }
    });
  }
}
