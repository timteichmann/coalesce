// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Choosing what a workbench makes: an overlay listing every merge it may
// be set to now (game/rules.ts benchMerges), one row each, "a + b = result",
// with "Nothing" on top to unset it. Drag to scroll, tap a row to pick.

import { itemSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { benchMerges } from "../game/rules.ts";
import type { World } from "../game/world.ts";
import { buttonPanel, framePanel, type EraStyle } from "./style.ts";

const ROW = 20;
const HEADER = 21;
const SLOP = 3;

interface Row {
  a: number;
  b: number;
  y: number;
}

export class BenchPicker {
  /** The workbench being set, or -1 when closed. */
  machine = -1;
  private scroll = 0;
  private contentH = 0;
  private viewH = 0;
  private rows: Row[] = [];
  private box = { x: 0, y: 0, w: 0, h: 0 };
  private closeBox = { x: 0, y: 0, w: 0, h: 0 };
  private press: { y: number; scroll: number; moved: boolean; start: PointerAt } | null = null;
  private readonly pick: (machine: number, a: number, b: number) => void;
  private readonly click: () => void;

  constructor(pick: (machine: number, a: number, b: number) => void, click: () => void) {
    this.pick = pick;
    this.click = click;
  }

  get open(): boolean {
    return this.machine >= 0;
  }

  show(machine: number): void {
    this.machine = machine;
    this.scroll = 0;
  }

  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    const c = this.closeBox;
    if (p.x >= c.x && p.x < c.x + c.w && p.y >= c.y && p.y < c.y + c.h) {
      this.click();
      this.machine = -1;
      return true;
    }
    this.press = { y: p.y, scroll: this.scroll, moved: false, start: p };
    return true;
  }

  pointerMove(p: PointerAt): void {
    const pr = this.press;
    if (!pr) return;
    if (Math.abs(p.y - pr.start.y) > SLOP || Math.abs(p.x - pr.start.x) > SLOP) pr.moved = true;
    if (pr.moved) this.setScroll(pr.scroll - (p.y - pr.y));
  }

  pointerUp(p: PointerAt): void {
    const pr = this.press;
    this.press = null;
    if (!pr || pr.moved) return;
    const b = this.box;
    if (p.x < b.x || p.x >= b.x + b.w || p.y < b.y || p.y >= b.y + b.h) return;
    const hit = this.rows.find((r) => p.y >= r.y && p.y < r.y + ROW);
    if (!hit) return;
    this.click();
    this.pick(this.machine, hit.a, hit.b);
    this.machine = -1;
  }

  pointerCancel(): void {
    this.press = null;
  }

  wheel(steps: number): void {
    this.setScroll(this.scroll + steps * 30);
  }

  private setScroll(v: number): void {
    this.scroll = Math.max(0, Math.min(Math.max(0, this.contentH - this.viewH), v));
  }

  draw(g: Gfx, style: EraStyle, w: World): void {
    this.rows = [];
    if (!this.open) return;
    const text = { key: style.text, shadow: style.shadow };
    g.rect(0, 0, g.width, g.height, "0", 0.55);
    const pw = Math.min(g.width - 8, 170);
    const px = Math.floor((g.width - pw) / 2);
    const py = 16;
    const ph = g.height - py - 4;
    framePanel(g, style, px, py, pw, ph);
    g.text(t("Workbench makes"), px + 8, py + 7, text);
    const cb = { x: px + pw - 21, y: py + 4, w: 15, h: 13 };
    this.closeBox = cb;
    buttonPanel(g, style, cb.x, cb.y, cb.w, cb.h);
    g.text("×", cb.x + cb.w / 2, cb.y + 3, { ...text, align: "center" });

    const merges: [number, number][] = [[-1, -1], ...benchMerges(w)];
    const top = py + HEADER;
    this.viewH = ph - HEADER - 6;
    this.contentH = merges.length * ROW;
    this.setScroll(this.scroll);
    this.box = { x: px + 5, y: top, w: pw - 10, h: this.viewH };
    const current = w.machines[this.machine]!;
    g.clip(px + 5, top, pw - 10, this.viewH, () => {
      merges.forEach(([a, b], i) => {
        const y = top + i * ROW - this.scroll;
        if (y + ROW < top || y > top + this.viewH) return;
        this.rows.push({ a, b, y });
        const chosen = current.a === a && current.b === b;
        if (chosen) g.rect(px + 5, y, pw - 10, ROW, style.accent, 0.35);
        const left = px + 9;
        if (a < 0) {
          g.text(t("Nothing"), left, y + 6, text);
          return;
        }
        const out = w.cat.merge(a, b);
        g.sprite(itemSprite(w.cat, a), left, y + 2);
        g.text("+", left + 21, y + 6, { ...text, align: "center" });
        g.sprite(itemSprite(w.cat, b), left + 26, y + 2);
        g.text("=", left + 47, y + 6, { ...text, align: "center" });
        if (out && "item" in out) {
          g.sprite(itemSprite(w.cat, out.item), left + 52, y + 2);
          g.text(tr(w.cat.name[out.item]!), left + 72, y + 6, { ...text, key: style.accent });
        }
      });
    });
  }
}
