// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Choosing what a workbench makes: an overlay listing every merge it may
// be set to now (game/rules.ts benchMerges), one row each, "a + b = result",
// with "Nothing" on top to unset it. Below them, dimmed and not to be
// picked, the merges made by hand that wait for the frontier (benchLocked),
// under a line saying how to unlock them. Drag to scroll, tap a row to pick.

import { itemSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import { Reveal } from "../engine/reveal.ts";
import { ListPress, Scroller } from "../engine/scroller.ts";
import { MENU_SLIDE } from "../menu/menu.ts";
import { benchLocked, benchMerges } from "../game/rules.ts";
import type { World } from "../game/world.ts";
import { ARROW } from "../art/icons.ts";
import { framePanel, type EraStyle } from "./style.ts";
import type { Overlay } from "./overlay.ts";
import { CLOSE_SIZE, clip, ButtonPress, closeButton, inside, slot, textLines, type Hit } from "./widgets.ts";

const ROW = 24;
const HEADER = 26;

/** How strongly a locked merge is drawn. */
const LOCKED_ALPHA = 0.45;

/** A line of the list: a merge (a = -1 for "Nothing"), or the note above the locked ones. */
interface Entry {
  a: number;
  b: number;
  locked: boolean;
}

const NOTE: Entry = { a: -1, b: -1, locked: true };

interface Row {
  a: number;
  b: number;
  y: number;
}

export class BenchPicker implements Overlay {
  readonly modal = true;
  /** The workbench being set, or -1 when closed. */
  machine = -1;
  private readonly scroller = new Scroller();
  private readonly list = new ListPress(this.scroller);
  /** Coming in and going out. */
  readonly reveal = new Reveal();
  /** The workbench last shown, drawn while the picker goes out. */
  private last = -1;
  private contentH = 0;
  private viewH = 0;
  private rows: Row[] = [];
  private box = { x: 0, y: 0, w: 0, h: 0 };
  /** The close button, drawn this frame. */
  private head: Hit[] = [];
  private readonly button = new ButtonPress<Hit>();
  private readonly pick: (machine: number, a: number, b: number) => void;
  private readonly click: () => void;

  constructor(pick: (machine: number, a: number, b: number) => void, click: () => void) {
    this.pick = pick;
    this.click = click;
  }

  get open(): boolean {
    return this.machine >= 0;
  }

  close(): void {
    this.machine = -1;
    this.list.cancel();
  }

  back(): boolean {
    if (!this.open) return false;
    this.close();
    return true;
  }

  show(machine: number): void {
    this.machine = machine;
    this.last = machine;
    this.scroller.reset();
  }

  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    if (!this.button.press(this.head, p)) this.list.down(p);
    return true;
  }

  pointerMove(p: PointerAt): void {
    this.list.move(p);
  }

  pointerUp(p: PointerAt): void {
    if (this.button.pressing) {
      const b = this.button.release(p);
      if (b) {
        this.click();
        b.run();
      }
      return;
    }
    if (!this.list.up()) return;
    const b = this.box;
    if (!inside(b, p)) return;
    const hit = this.rows.find((r) => p.y >= r.y && p.y < r.y + ROW);
    if (!hit) return;
    this.click();
    this.pick(this.machine, hit.a, hit.b);
    this.machine = -1;
  }

  pointerCancel(): void {
    this.list.cancel();
    this.button.cancel();
  }

  wheel(_x: number, _y: number, steps: number): boolean {
    if (!this.open) return false;
    this.scroller.wheel(steps);
    return true;
  }

  /** Moves a glide and the coming in or going out on. */
  update(dt: number): void {
    this.scroller.update(dt);
    this.reveal.follow(this.open, dt);
  }

  /** Whether the list glides or the picker comes in or goes out. */
  get busy(): boolean {
    return this.scroller.busy || this.reveal.busy;
  }

  /** How far the list is scrolled, in whole pixels. */
  private get scroll(): number {
    return Math.round(this.scroller.pos);
  }

  draw(g: Gfx, style: EraStyle, w: World): void {
    this.rows = [];
    const r = this.reveal;
    const current = w.machines[this.open ? this.machine : this.last];
    if (!r.visible || !current) return;
    g.rect(0, 0, g.width, g.height, "0", 0.55 * r.t);
    // Springs up into place like the menu, and drops away as it shuts.
    g.layer(0, (1 - r.amount(true)) * MENU_SLIDE, r.alpha, () => this.drawList(g, style, w, current));
    if (!this.open) this.rows = [];
  }

  private drawList(g: Gfx, style: EraStyle, w: World, current: World["machines"][number]): void {
    const text = { key: style.text, shadow: style.shadow };
    // Picked from: "Nothing" and the merges allowed now. Then, if any, the line about the locked ones and those.
    const merges: [number, number][] = [[-1, -1], ...benchMerges(w)];
    const locked = benchLocked(w);
    const entries: Entry[] = merges.map(([a, b]) => ({ a, b, locked: false }));
    if (locked.length > 0) entries.push(NOTE, ...locked.map(([a, b]) => ({ a, b, locked: true })));
    const pw = Math.min(g.width - 8, 190);
    const px = Math.floor((g.width - pw) / 2);
    // As tall as the list, up to the screen; centred.
    const ph = Math.min(g.height - 8, HEADER + entries.length * ROW + 8);
    const py = Math.max(4, Math.floor((g.height - ph) / 2));
    framePanel(g, style, px, py, pw, ph);
    g.text(t("Workbench makes"), px + 8, py + 7, { ...text, width: pw - 8 - CLOSE_SIZE - 8 });
    this.head = [];
    closeButton(g, style, px + pw - 4, py + 4, this.head, () => (this.machine = -1));
    style.skin.divider(g, px + Math.floor(pw / 2), py + HEADER - 6, pw - 2 * (CLOSE_SIZE + 10));

    const top = py + HEADER;
    this.viewH = ph - HEADER - 6;
    this.contentH = entries.length * ROW;
    this.scroller.setRange(this.contentH, this.viewH);
    this.box = { x: px + 5, y: top, w: pw - 10, h: this.viewH };
    g.clip(px + 5, top, pw - 10, this.viewH, () => {
      entries.forEach((e, i) => {
        const y = top + i * ROW - this.scroll;
        if (y + ROW < top || y > top + this.viewH) return;
        if (e === NOTE) {
          textLines(g, t("Merge two of what these make to unlock them"), px + Math.floor(pw / 2), y + 2, pw - 16, { ...text, align: "center" });
          return;
        }
        const { a, b } = e;
        if (e.locked) {
          g.layer(0, 0, LOCKED_ALPHA, () => this.drawMerge(g, style, w, a, b, y, px, pw, false));
          return;
        }
        this.rows.push({ a, b, y });
        this.drawMerge(g, style, w, a, b, y, px, pw, current.a === a && current.b === b);
      });
    });
  }

  /** One merge as a card: "a + b → result", or "Nothing" for a = -1; the chosen one in the accent colour. */
  private drawMerge(g: Gfx, style: EraStyle, w: World, a: number, b: number, y: number, px: number, pw: number, chosen: boolean): void {
    const text = { key: style.text, shadow: style.shadow };
    g.panel(px + 6, y + 1, pw - 12, ROW - 2, chosen ? style.accent : style.panel, "raised");
    const left = px + 10;
    if (a < 0) {
      g.text(t("Nothing"), left + 2, y + 8, { ...text, width: pw - 20 });
      return;
    }
    const out = w.cat.merge(a, b);
    const item = (id: number, x: number) => {
      slot(g, style, x, y + 3, 18, 18);
      g.sprite(itemSprite(w.cat, id), x + 1, y + 4);
    };
    item(a, left);
    g.text("+", left + 23, y + 8, { ...text, align: "center" });
    item(b, left + 28);
    g.sprite(ARROW, left + 49, y + 9);
    if (out && "item" in out) {
      item(out.item, left + 60);
      g.text(clip(g, tr(w.cat.name[out.item]!), pw - 12 - (left + 82 - px)), left + 82, y + 8, { ...text, key: chosen ? style.text : style.accent });
    }
  }
}
