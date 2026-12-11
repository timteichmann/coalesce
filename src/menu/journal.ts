// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The Journal: everything the player has discovered, grouped by era. Each
// chain shows all seven levels, those not found yet as dark silhouettes;
// recipes (merges of two different items) appear once they have been made.
// Drag to scroll, tap an entry to read its name.

import { itemSprite, spawnerSprite } from "../art/index.ts";
import type { Gfx } from "../engine/gfx.ts";
import { t, tr } from "../engine/i18n.ts";
import type { PointerAt } from "../engine/input.ts";
import type { Sprite } from "../engine/sprites.ts";
import { LEVELS } from "../game/content.ts";
import type { MergeResult, RecipeInfo } from "../game/catalog.ts";
import type { World } from "../game/world.ts";
import type { EraStyle } from "../play/style.ts";

const CELL = 18;
const RECIPE_W = 78;
const HEADER = 16;
const FOOTER = 14;
/** Logical pixels a press may move and still be a tap. */
const SLOP = 3;

interface Entry {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export class Journal {
  open = false;
  /** Something new was found since the journal was last opened. */
  unseen = false;
  private scroll = 0;
  private contentH = 0;
  private viewH = 0;
  private entries: Entry[] = [];
  private closeBox = { x: 0, y: 0, w: 0, h: 0 };
  private press: { y: number; scroll: number; moved: boolean; start: PointerAt } | null = null;
  private label: string | null = null;
  private readonly click: () => void;

  constructor(click: () => void) {
    this.click = click;
  }

  show(): void {
    this.open = true;
    this.unseen = false;
    this.label = null;
  }

  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    const c = this.closeBox;
    if (p.x >= c.x && p.x < c.x + c.w && p.y >= c.y && p.y < c.y + c.h) {
      this.click();
      this.open = false;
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
    const hit = this.entries.find((e) => p.x >= e.x && p.x < e.x + e.w && p.y >= e.y && p.y < e.y + e.h);
    this.label = hit ? hit.label : null;
    if (hit) this.click();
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

  draw(g: Gfx, style: EraStyle, world: World): void {
    this.entries = [];
    if (!this.open) return;
    const cat = world.cat;
    const text = { key: style.text, shadow: style.shadow };
    const px = 3;
    const py = 16;
    const pw = g.width - 6;
    const ph = g.height - py - 3;
    g.panel(px, py, pw, ph, style.panel);
    g.text(t("Journal"), px + 7, py + 5, text);
    // Close button.
    const cb = { x: px + pw - 17, y: py + 2, w: 15, h: 13 };
    this.closeBox = cb;
    g.panel(cb.x, cb.y, cb.w, cb.h, style.accent);
    g.text("×", cb.x + cb.w / 2, cb.y + 3, { ...text, align: "center" });

    const top = py + HEADER;
    const viewH = ph - HEADER - FOOTER - 2;
    this.viewH = viewH;
    const left = px + 4;
    const innerW = pw - 8;
    let y = 0;
    g.clip(left, top, innerW, viewH, () => {
      for (let era = 0; era <= world.era; era++) {
        const chains = cat.chains.filter((c) => c.era === era);
        const recipes = cat.recipes.filter((r) => r.era === era);
        let found = 0;
        for (const c of chains) for (let l = 0; l < LEVELS; l++) found += world.discovered[c.first + l]!;
        const made = recipes.filter((r) => world.recipes.has(r.key));

        // Era header with progress.
        const sy = top + y - this.scroll;
        g.text(tr(cat.eras[era]!.name), left + 2, sy + 2, { ...text, key: style.accent });
        g.text(`${found}/${chains.length * LEVELS}`, left + innerW - 2, sy + 2, { ...text, key: style.accent, align: "right" });
        y += 13;

        // Chains: seven levels per row.
        const rowW = LEVELS * CELL;
        const cx = left + Math.floor((innerW - rowW) / 2);
        for (const c of chains) {
          const ry = top + y - this.scroll;
          for (let l = 0; l < LEVELS; l++) {
            const id = c.first + l;
            const x = cx + l * CELL;
            if (ry > top - CELL && ry < top + viewH) this.cell(g, style, itemSprite(cat, id), world.discovered[id] === 1, x, ry);
            this.entries.push({
              x,
              y: ry,
              w: CELL,
              h: CELL,
              label: world.discovered[id] ? `${tr(cat.name[id]!)}, ${t("level {n}", { n: l })}` : t("Not found yet"),
            });
          }
          y += CELL;
        }

        // Recipes found, in as many columns as fit.
        y += 4;
        g.text(t("Recipes {n}/{m}", { n: made.length, m: recipes.length }), left + 2, top + y - this.scroll, { ...text, key: style.accent });
        y += 12;
        const cols = Math.max(1, Math.floor(innerW / RECIPE_W));
        const colX = left + Math.floor((innerW - cols * RECIPE_W) / 2);
        made.forEach((r, i) => {
          const rx = colX + (i % cols) * RECIPE_W;
          const ry = top + y + Math.floor(i / cols) * CELL - this.scroll;
          if (ry > top - CELL && ry < top + viewH) this.recipe(g, style, world, r, rx, ry);
          this.entries.push({ x: rx, y: ry, w: RECIPE_W, h: CELL, label: this.recipeLabel(world, r) });
        });
        y += Math.ceil(made.length / cols) * CELL + 8;
      }
    });
    this.contentH = y;
    this.setScroll(this.scroll);
    // Only entries inside the visible area can be tapped.
    this.entries = this.entries.filter((e) => e.y + e.h > top && e.y < top + viewH);

    // Scroll bar.
    if (this.contentH > viewH) {
      const barH = Math.max(10, (viewH * viewH) / this.contentH);
      const barY = top + ((viewH - barH) * this.scroll) / (this.contentH - viewH);
      g.rect(px + pw - 4, barY, 2, barH, style.accent);
    }
    // Footer: the tapped entry.
    const fy = py + ph - FOOTER;
    g.rect(px + 2, fy - 1, pw - 4, 1, style.shadow, 0.5);
    g.text(this.label ?? t("Tap an entry to read it"), px + pw / 2, fy + 3, { ...text, align: "center", key: this.label ? style.text : style.accent });
  }

  private cell(g: Gfx, style: EraStyle, s: Sprite, known: boolean, x: number, y: number): void {
    g.rect(x + 1, y + 1, CELL - 2, CELL - 2, style.shadow, 0.25);
    if (known) g.sprite(s, x + 1, y + 1);
    else {
      g.sprite(s, x + 1, y + 1, { variant: "ink", alpha: 0.45 });
      g.text("?", x + CELL / 2, y + 6, { key: style.accent, align: "center" });
    }
  }

  private outSprite(world: World, out: MergeResult): Sprite {
    return "item" in out ? itemSprite(world.cat, out.item) : (spawnerSprite(world.cat, out.spawner) ?? itemSprite(world.cat, 0));
  }

  private recipe(g: Gfx, style: EraStyle, world: World, r: RecipeInfo, x: number, y: number): void {
    const text = { key: style.text, shadow: style.shadow, align: "center" as const };
    g.sprite(itemSprite(world.cat, r.a), x, y + 1);
    g.text("+", x + 20, y + 5, text);
    g.sprite(itemSprite(world.cat, r.b), x + 24, y + 1);
    g.text("→", x + 47, y + 5, text);
    g.sprite(this.outSprite(world, r.out), x + 55, y + 1);
  }

  private recipeLabel(world: World, r: RecipeInfo): string {
    const cat = world.cat;
    const out = "item" in r.out ? tr(cat.name[r.out.item]!) : tr(cat.spawners[r.out.spawner]!.name);
    return `${tr(cat.name[r.a]!)} + ${tr(cat.name[r.b]!)} → ${out}`;
  }
}
