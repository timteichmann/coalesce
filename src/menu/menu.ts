// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The in-game menu: sound and music on or off, save export and import,
// and About. It is an overlay drawn over the map in the current era's
// style; while open it takes all input.

import { t } from "../engine/i18n.ts";
import type { Gfx } from "../engine/gfx.ts";
import type { PointerAt } from "../engine/input.ts";
import { musicSetting, soundSetting } from "../engine/setting.ts";
import type { EraStyle } from "../play/style.ts";

export const SOURCE_URL = "https://github.com/timteichmann/coalesce";

export interface MenuActions {
  exportSave(): void;
  /** Picks a save file and loads it; resolves with an error message, or null. */
  importSave(): Promise<string | null>;
  openSource(): void;
  /** Plays the button sound. */
  click(): void;
}

type Page = "main" | "confirm" | "about";

interface Button {
  x: number;
  y: number;
  w: number;
  h: number;
  run: () => void;
}

const BUTTON_W = 120;
const BUTTON_H = 18;
const GAP = 4;

export class Menu {
  open = false;
  private page: Page = "main";
  private buttons: Button[] = [];
  private message: string | null = null;
  private readonly actions: MenuActions;

  constructor(actions: MenuActions) {
    this.actions = actions;
  }

  show(): void {
    this.open = true;
    this.page = "main";
    this.message = null;
  }

  close(): void {
    this.open = false;
  }

  /** Takes a press while open; returns whether it was handled (always, while open). */
  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    for (const b of this.buttons) {
      if (p.x >= b.x && p.x < b.x + b.w && p.y >= b.y && p.y < b.y + b.h) {
        this.actions.click();
        b.run();
        return true;
      }
    }
    return true;
  }

  draw(g: Gfx, style: EraStyle): void {
    this.buttons = [];
    if (!this.open) return;
    g.rect(0, 0, g.width, g.height, "0", 0.55);
    const items = this.items();
    const lines = this.lines();
    const h = 22 + lines.length * 10 + (lines.length > 0 ? 4 : 0) + items.length * (BUTTON_H + GAP) + (this.message ? 12 : 0) + 6;
    const w = BUTTON_W + 20;
    const x = Math.floor((g.width - w) / 2);
    let y = Math.floor((g.height - h) / 2);
    g.panel(x, y, w, h, style.panel);
    const text = { key: style.text, shadow: style.shadow, align: "center" as const };
    g.text(this.title(), x + w / 2, y + 7, text);
    y += 22;
    for (const line of lines) {
      g.text(line, x + w / 2, y, { ...text, key: style.accent });
      y += 10;
    }
    if (lines.length > 0) y += 4;
    for (const it of items) {
      const bx = x + 10;
      g.panel(bx, y, BUTTON_W, BUTTON_H, style.accent);
      g.text(it.label, bx + BUTTON_W / 2, y + 6, text);
      this.buttons.push({ x: bx, y, w: BUTTON_W, h: BUTTON_H, run: it.run });
      y += BUTTON_H + GAP;
    }
    if (this.message) g.text(this.message, x + w / 2, y + 1, { ...text, key: style.accent });
  }

  private title(): string {
    return this.page === "about" ? t("About") : this.page === "confirm" ? t("Import save") : t("Menu");
  }

  private lines(): string[] {
    if (this.page === "confirm") return [t("This replaces your game.")];
    if (this.page === "about") {
      return [`Coalesce ${__APP_VERSION__}`, __APP_BUILD__, t("Free software: AGPL-3.0"), t("Name and logo reserved")];
    }
    return [];
  }

  private items(): { label: string; run: () => void }[] {
    if (this.page === "confirm") {
      return [
        {
          label: t("Choose file"),
          run: () => {
            void this.actions.importSave().then((err) => {
              this.message = err;
            });
          },
        },
        { label: t("Back"), run: () => this.go("main") },
      ];
    }
    if (this.page === "about") {
      return [
        { label: t("Source code"), run: () => this.actions.openSource() },
        { label: t("Back"), run: () => this.go("main") },
      ];
    }
    return [
      { label: soundSetting.get() ? t("Sound: on") : t("Sound: off"), run: () => void soundSetting.toggle() },
      { label: musicSetting.get() ? t("Music: on") : t("Music: off"), run: () => void musicSetting.toggle() },
      {
        label: t("Export save"),
        run: () => {
          this.actions.exportSave();
          this.message = t("Saved to your downloads");
        },
      },
      { label: t("Import save"), run: () => this.go("confirm") },
      { label: t("About"), run: () => this.go("about") },
      { label: t("Close"), run: () => this.close() },
    ];
  }

  private go(page: Page): void {
    this.page = page;
    this.message = null;
  }
}
