// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// The in-game menu: settings (sound, music, animations, pinch to zoom, interface size), saves (export, import,
// reset progress), play stats, the power log and About; also the list of every reached
// era's currency, opened from the counter in the top bar. It is an overlay drawn over the
// map in the current era's style; while open it takes all input.

import { t } from "../engine/i18n.ts";
import type { Gfx } from "../engine/gfx.ts";
import type { PowerSummary } from "../core/power.ts";
import type { Summary } from "../core/stats.ts";
import type { PointerAt } from "../engine/input.ts";
import type { Sprite } from "../engine/sprites.ts";
import { animationSetting, musicSetting, pinchZoomSetting, powerLogSetting, soundSetting, uiSizeSetting } from "../engine/setting.ts";
import { Reveal } from "../engine/reveal.ts";
import { buttonPanel, framePanel, labelText, type EraStyle } from "../play/style.ts";
import type { Overlay } from "../play/overlay.ts";
import { ButtonPress } from "../play/widgets.ts";

export const SOURCE_URL = "https://github.com/timteichmann/coalesce";

export interface MenuActions {
  exportSave(): void;
  /** Picks a save file and loads it; resolves with an error message, or null. */
  importSave(): Promise<string | null>;
  openSource(): void;
  /** Wipes the game and starts over (the page reloads). */
  resetProgress(): Promise<void>;
  /** Key numbers of the current run, or null without stats. */
  stats(): Summary | null;
  exportStats(): void;
  /** Key figures of the power log (this session), or null while there are none. */
  power?(): PowerSummary | null;
  exportPower?(): void;
  /** Plays the button sound. */
  click(): void;
  /** Tells the player how something went (a toast). */
  say(text: string): void;
}

/** One era's currency on the resources page. */
export interface Resource {
  coin: Sprite;
  name: string;
  amount: number;
}

export type MenuPage = "main" | "settings" | "saves" | "import" | "reset" | "stats" | "power" | "about" | "resources" | "declutter";

/** What Declutter would sell: how many items, what they pay per currency, and how many building materials it keeps. */
export interface DeclutterPreview {
  count: number;
  kept: number;
  money: Resource[];
}

/** Declutter's link to the game: preview and sell loose items up to a level. */
export interface DeclutterActions {
  /** The highest level that can be chosen. */
  max: number;
  preview(level: number, keep: boolean): DeclutterPreview;
  run(level: number, keep: boolean): void;
}

/** A label and value line; with a coin, the coin is drawn before the label. */
type Row = [label: string, value: string, coin?: Sprite];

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

/** The page each page's Back button leads to; pages without one close. */
const BACK_TO: Partial<Record<MenuPage, MenuPage>> = { import: "saves", reset: "saves", settings: "main", saves: "main", stats: "main", power: "main", about: "main" };

/** How far (logical pixels) a menu slides up as it comes in. */
export const MENU_SLIDE = 14;

export class Menu implements Overlay {
  open = false;
  readonly modal = true;
  /** Coming in and going out. */
  readonly reveal = new Reveal();
  private page: MenuPage = "main";
  private buttons: Button[] = [];
  private readonly button = new ButtonPress<Button>();
  private readonly actions: MenuActions;

  private readonly resources: () => Resource[];
  private readonly declutter: DeclutterActions | null;
  /** Declutter's choices, kept while the game runs: sell up to this level, and keep building materials. */
  private level = 1;
  private keep = true;

  constructor(actions: MenuActions, resources: () => Resource[] = () => [], declutter: DeclutterActions | null = null) {
    this.actions = actions;
    this.resources = resources;
    this.declutter = declutter;
  }

  show(page: MenuPage = "main"): void {
    this.open = true;
    this.page = page;
  }

  close(): void {
    this.open = false;
  }

  /** Moves the coming in or going out on. */
  update(dt: number): void {
    this.reveal.follow(this.open, dt);
  }

  get busy(): boolean {
    return this.reveal.busy;
  }

  pointerMove(): void {}

  /** The menu doesn't scroll; the wheel just stays off the map. */
  wheel(): boolean {
    return this.open;
  }

  /** A back press: up one page, as its Back button would, or shut from the top page. Returns whether it was open. */
  back(): boolean {
    if (!this.open) return false;
    const up = BACK_TO[this.page];
    if (up) this.go(up);
    else this.close();
    return true;
  }

  /** Takes a press while open; returns whether it was handled (always, while open). */
  pointerDown(p: PointerAt): boolean {
    if (!this.open) return false;
    this.button.press(this.buttons, p);
    return true;
  }

  /** A button fires when the finger lifts still on it. */
  pointerUp(p: PointerAt): void {
    const b = this.button.release(p);
    if (b) {
      this.actions.click();
      b.run();
    }
  }

  pointerCancel(): void {
    this.button.cancel();
  }

  draw(g: Gfx, style: EraStyle): void {
    this.buttons = [];
    const r = this.reveal;
    if (!r.visible) return;
    g.cover("0", 0.55 * r.t);
    // The panel springs up into place, and drops away as it shuts.
    g.layer(0, (1 - r.amount(true)) * MENU_SLIDE, r.alpha, () => this.drawPanel(g, style));
  }

  private drawPanel(g: Gfx, style: EraStyle): void {
    const items = this.items();
    const lines = this.lines();
    const rows = this.page === "stats" ? this.statRows() : this.page === "power" ? this.powerRows() : this.page === "resources" ? this.resourceRows() : this.page === "declutter" ? this.declutterRows() : [];
    const texts = lines.length + rows.length;
    const h = 24 + texts * 10 + (texts > 0 ? 4 : 0) + items.length * (BUTTON_H + GAP) + 6;
    const rowW = Math.max(0, ...rows.map(([l, v, coin]) => g.measureText(l) + g.measureText(v) + 12 + (coin ? coin.width + 3 : 0)));
    const lineW = Math.max(0, ...lines.map((l) => g.measureText(l) + 4));
    const w = Math.min(g.width - 4, Math.max(BUTTON_W, rowW, lineW) + 20);
    const x = Math.floor((g.width - w) / 2);
    let y = Math.floor((g.height - h) / 2);
    framePanel(g, style, x, y, w, h);
    const text = { key: style.text, shadow: style.shadow, align: "center" as const };
    g.text(this.title(), x + w / 2, y + 7, { ...text, width: w - 12 });
    style.skin.divider(g, x + w / 2, y + 16, Math.min(w - 24, 90));
    y += 24;
    for (const line of lines) {
      g.text(line, x + w / 2, y, { ...text, key: style.note, width: w - 8 });
      y += 10;
    }
    for (const [label, value, coin] of rows) {
      let lx = x + 10;
      if (coin) {
        g.sprite(coin, lx, y + 3 - Math.floor(coin.height / 2));
        lx += coin.width + 3;
      }
      const vw = g.measureText(value);
      g.text(label, lx, y, { ...text, align: "left", width: x + w - 10 - vw - 6 - lx });
      g.text(value, x + w - 10, y, { ...text, key: style.note, align: "right", width: w - 20 });
      y += 10;
    }
    if (texts > 0) y += 4;
    for (const it of items) {
      const bx = x + Math.floor((w - BUTTON_W) / 2);
      buttonPanel(g, style, bx, y, BUTTON_W, BUTTON_H);
      g.text(it.label, bx + BUTTON_W / 2, y + 6, { ...text, ...labelText(style), width: BUTTON_W - 8 });
      this.buttons.push({ x: bx, y, w: BUTTON_W, h: BUTTON_H, run: it.run });
      y += BUTTON_H + GAP;
    }
  }

  private title(): string {
    switch (this.page) {
      case "about":
        return t("About");
      case "settings":
        return t("Settings");
      case "saves":
        return t("Saves");
      case "import":
        return t("Import save");
      case "reset":
        return t("Reset progress");
      case "stats":
        return t("Play stats");
      case "power":
        return t("Power log");
      case "resources":
        return t("Resources");
      case "declutter":
        return t("Declutter");
      case "main":
        return t("Menu");
    }
  }

  private lines(): string[] {
    if (this.page === "declutter") return [t("Sells loose items on your land."), t("Jars and machines keep theirs.")];
    if (this.page === "power") return [t("Finds what drains the battery"), t("and what makes the game lag.")];
    if (this.page === "import") return [t("This replaces your game.")];
    if (this.page === "reset") return [t("This deletes your game"), t("and starts over from zero.")];
    if (this.page === "about") {
      return [`Coalesce ${__APP_VERSION__}`, "© 2026 Tim Teichmann", __APP_BUILD__, t("Free software: AGPL-3.0"), t("Name and logo reserved")];
    }
    return [];
  }

  /** One line per reached era: its coin, its currency and how much the player has. */
  private resourceRows(): Row[] {
    return this.resources().map((r) => [r.name, String(r.amount), r.coin]);
  }

  /** What Declutter would sell now: the item count, what it pays per currency, and the materials it keeps. */
  private declutterRows(): Row[] {
    if (!this.declutter) return [];
    const p = this.declutter.preview(this.level, this.keep);
    const rows: Row[] = [[t("Items"), String(p.count)]];
    for (const m of p.money) rows.push([m.name, String(m.amount), m.coin]);
    if (this.keep) rows.push([t("Materials kept"), String(p.kept)]);
    return rows;
  }

  /** Label and value per line of the stats page: the numbers a pace estimate needs. */
  private statRows(): Row[] {
    const s = this.actions.stats();
    if (!s) return [[t("No stats yet"), ""]];
    const minutes = s.activeMs / 60_000;
    const rate = (n: number) => (minutes > 0 ? t("{n} at {r}/min", { n, r: (n / minutes).toFixed(1) }) : String(n));
    const secs = (ms: number) => t("{n} s", { n: (ms / 1000).toFixed(1) });
    const rows: Row[] = [
      [t("Play time"), clock(s.activeMs)],
      [t("Sessions"), String(s.sessions)],
      [t("Merges"), rate(s.merges)],
      [t("Spawner taps"), rate(s.taps)],
      [t("Time per merge"), secs(s.mergeGap)],
      [t("Time per tap"), secs(s.tapGap)],
      [t("Drag time"), secs(s.mergeHold)],
      [t("Drag distance"), t("{n} tiles", { n: s.mergeDist.toFixed(1) })],
      [t("Land bought"), String(s.count.plot ?? 0)],
    ];
    const era = s.eras.length;
    if (era > 0) rows.push([t("Era {n} reached", { n: era + 1 }), clock(s.eras[era - 1]!)]);
    return rows;
  }

  /** This session's power figures: how much the game kept the phone busy, and what for. */
  private powerRows(): Row[] {
    const p = this.actions.power?.() ?? null;
    if (!p || p.seconds < 1) return [[powerLogSetting.get() ? t("Nothing logged yet") : t("Logging is off"), ""]];
    const rows: Row[] = [
      [t("Logged this session"), clock(p.seconds * 1000)],
      [t("Awake"), t("{n}%", { n: Math.round(p.awake * 100) })],
      [t("Frames per second"), p.fps.toFixed(0)],
      [t("Work per frame"), t("{n} ms", { n: p.work.toFixed(1) })],
      [t("Slow frames"), t("{n}/min", { n: p.janks.toFixed(1) })],
    ];
    if (p.awakeFor) rows.push([t("Awake most for"), p.awakeFor]);
    if (p.busiest) rows.push([t("Most work in"), p.busiest]);
    return rows;
  }

  private items(): { label: string; run: () => void }[] {
    const back = (page: MenuPage) => ({ label: t("Back"), run: () => this.go(page) });
    switch (this.page) {
      case "import":
        return [
          {
            label: t("Choose file"),
            run: () => {
              void this.actions.importSave().then((err) => {
                if (err) this.actions.say(err);
              });
            },
          },
          back("saves"),
        ];
      case "reset":
        return [{ label: t("Delete and start over"), run: () => void this.actions.resetProgress() }, back("saves")];
      case "saves":
        return [
          {
            label: t("Export save"),
            run: () => {
              this.actions.exportSave();
              this.actions.say(t("Saved to your downloads"));
            },
          },
          { label: t("Import save"), run: () => this.go("import") },
          { label: t("Reset progress"), run: () => this.go("reset") },
          back("main"),
        ];
      case "stats":
        return [
          {
            label: t("Export stats as CSV"),
            run: () => {
              this.actions.exportStats();
              this.actions.say(t("Saved to your downloads"));
            },
          },
          back("main"),
        ];
      case "power":
        return [
          { label: powerLogSetting.get() ? t("Logging: on") : t("Logging: off"), run: () => void powerLogSetting.toggle() },
          {
            label: t("Export log as CSV"),
            run: () => {
              this.actions.exportPower?.();
              this.actions.say(t("Saved to your downloads"));
            },
          },
          back("main"),
        ];
      case "settings":
        return [
          { label: soundSetting.get() ? t("Sound: on") : t("Sound: off"), run: () => void soundSetting.toggle() },
          { label: musicSetting.get() ? t("Music: on") : t("Music: off"), run: () => void musicSetting.toggle() },
          { label: animationSetting.get() ? t("Animations: on") : t("Animations: off"), run: () => void animationSetting.toggle() },
          { label: pinchZoomSetting.get() ? t("Pinch to zoom: on") : t("Pinch to zoom: off"), run: () => void pinchZoomSetting.toggle() },
          { label: uiSizeLabel(), run: () => void uiSizeSetting.next() },
          back("main"),
        ];
      case "about":
        return [{ label: t("Source code"), run: () => this.actions.openSource() }, back("main")];
      case "resources":
        return [{ label: t("Close"), run: () => this.close() }];
      case "declutter": {
        const d = this.declutter;
        if (!d) return [{ label: t("Close"), run: () => this.close() }];
        const count = d.preview(this.level, this.keep).count;
        return [
          // Each press steps the level up, from the highest back round to 0.
          { label: t("Up to level {n}", { n: this.level }), run: () => (this.level = this.level >= d.max ? 0 : this.level + 1) },
          { label: this.keep ? t("Keep materials: on") : t("Keep materials: off"), run: () => (this.keep = !this.keep) },
          {
            label: count > 0 ? t("Sell {n} items", { n: count }) : t("Nothing to sell"),
            run: () => {
              if (count === 0) return;
              d.run(this.level, this.keep);
              this.close();
            },
          },
          { label: t("Close"), run: () => this.close() },
        ];
      }
      case "main":
        return [
          { label: t("Settings"), run: () => this.go("settings") },
          { label: t("Saves"), run: () => this.go("saves") },
          { label: t("Play stats"), run: () => this.go("stats") },
          { label: t("Power log"), run: () => this.go("power") },
          { label: t("About"), run: () => this.go("about") },
          { label: t("Close"), run: () => this.close() },
        ];
    }
  }

  private go(page: MenuPage): void {
    this.page = page;
  }
}

/** The interface size button's text. */
function uiSizeLabel(): string {
  switch (uiSizeSetting.get()) {
    case "small":
      return t("Interface size: small");
    case "normal":
      return t("Interface size: normal");
    case "large":
      return t("Interface size: large");
  }
}

/** Ms as m:ss, or h:mm:ss from an hour on. */
export function clock(ms: number): string {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = String(total % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
}
