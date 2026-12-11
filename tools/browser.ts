// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// A small headless-Chromium driver over the DevTools Protocol, using only
// Node built-ins (its WebSocket, child_process, fs). Each launch uses a
// fresh profile. Positions for taps and drags are in the game's logical
// pixels and converted with the page's current UI scale.
// In containers Chromium needs --no-sandbox; set CHROMIUM to pick a binary.
// withGame() starts the Vite dev server and a browser for a tool.

import { spawn, type ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

type Json = Record<string, unknown>;

const CANDIDATES = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable"];

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

class Connection {
  private readonly ws: WebSocket;
  private nextId = 1;
  private readonly pending = new Map<number, { resolve: (v: Json) => void; reject: (e: Error) => void }>();
  private readonly listeners = new Set<(method: string, params: Json, sessionId?: string) => void>();

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.addEventListener("message", (e) => {
      const msg = JSON.parse(String(e.data)) as { id?: number; result?: Json; error?: { message: string }; method?: string; params?: Json; sessionId?: string };
      if (msg.id !== undefined) {
        const p = this.pending.get(msg.id);
        if (!p) return;
        this.pending.delete(msg.id);
        if (msg.error) p.reject(new Error(msg.error.message));
        else p.resolve(msg.result ?? {});
      } else if (msg.method) {
        for (const l of this.listeners) l(msg.method, msg.params ?? {}, msg.sessionId);
      }
    });
  }

  static open(url: string): Promise<Connection> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      ws.addEventListener("open", () => resolve(new Connection(ws)), { once: true });
      ws.addEventListener("error", () => reject(new Error(`cannot connect to ${url}`)), { once: true });
    });
  }

  send(method: string, params: Json = {}, sessionId?: string): Promise<Json> {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }

  on(listener: (method: string, params: Json, sessionId?: string) => void): void {
    this.listeners.add(listener);
  }

  close(): void {
    this.ws.close();
  }
}

export interface PageOptions {
  /** CSS pixels. */
  width?: number;
  height?: number;
  dpr?: number;
  mobile?: boolean;
}

export class Page {
  readonly errors: string[] = [];
  readonly logs: string[] = [];
  private readonly conn: Connection;
  private readonly session: string;

  constructor(conn: Connection, session: string) {
    this.conn = conn;
    this.session = session;
    conn.on((method, params, sessionId) => {
      if (sessionId !== session) return;
      if (method === "Runtime.consoleAPICalled") {
        const p = params as { type: string; args: { value?: unknown; description?: string }[] };
        const text = p.args.map((a) => (a.value !== undefined ? String(a.value) : (a.description ?? ""))).join(" ");
        this.logs.push(`${p.type}: ${text}`);
        if (p.type === "error") this.errors.push(text);
      } else if (method === "Runtime.exceptionThrown") {
        const d = (params as { exceptionDetails: { text: string; exception?: { description?: string } } }).exceptionDetails;
        this.errors.push(d.exception?.description ?? d.text);
      }
    });
  }

  send(method: string, params: Json = {}): Promise<Json> {
    return this.conn.send(method, params, this.session);
  }

  async goto(url: string): Promise<void> {
    const r = (await this.send("Page.navigate", { url })) as { errorText?: string };
    if (r.errorText) throw new Error(`cannot load ${url}: ${r.errorText}`);
    await this.waitFor("document.readyState === 'complete'");
  }

  /** Evaluates an expression in the page; awaits it if it is a promise. */
  async eval<T = unknown>(expression: string): Promise<T> {
    const r = (await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true })) as {
      result: { value?: T };
      exceptionDetails?: { text: string; exception?: { description?: string } };
    };
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result.value as T;
  }

  /** Polls a condition (a plain expression, not a promise) until true. */
  async waitFor(expression: string, timeoutMs = 15000): Promise<void> {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      if (await this.eval<boolean>(`!!(${expression})`).catch(() => false)) return;
      await sleep(50);
    }
    throw new Error(`timed out waiting for ${expression}`);
  }

  async screenshot(file: string): Promise<void> {
    const r = (await this.send("Page.captureScreenshot", { format: "png" })) as { data: string };
    writeFileSync(file, Buffer.from(r.data, "base64"));
  }

  /** CSS pixels per logical game pixel. */
  private async cssPerLogical(): Promise<number> {
    return this.eval<number>(`(window.__game?.display.current.scale ?? 1) / (window.devicePixelRatio || 1)`);
  }

  private async touch(type: string, x: number, y: number): Promise<void> {
    await this.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
  }

  /** Taps at logical game coordinates. */
  async tap(x: number, y: number): Promise<void> {
    const s = await this.cssPerLogical();
    await this.touch("touchStart", x * s, y * s);
    await this.touch("touchEnd", x * s, y * s);
  }

  /** Drags between logical game coordinates in a few steps. */
  async drag(x0: number, y0: number, x1: number, y1: number, steps = 8): Promise<void> {
    const s = await this.cssPerLogical();
    await this.touch("touchStart", x0 * s, y0 * s);
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      await this.touch("touchMove", (x0 + (x1 - x0) * t) * s, (y0 + (y1 - y0) * t) * s);
    }
    await this.touch("touchEnd", x1 * s, y1 * s);
  }
}

export class Browser {
  private readonly proc: ChildProcess;
  private readonly conn: Connection;
  private readonly profile: string;

  private constructor(proc: ChildProcess, conn: Connection, profile: string) {
    this.proc = proc;
    this.conn = conn;
    this.profile = profile;
  }

  static async launch(): Promise<Browser> {
    const profile = mkdtempSync(join(tmpdir(), "coalesce-chromium-"));
    const args = [
      "--headless=new",
      "--no-sandbox",
      "--no-proxy-server",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--autoplay-policy=no-user-gesture-required",
      "--remote-debugging-port=0",
      `--user-data-dir=${profile}`,
      "about:blank",
    ];
    const bins = process.env["CHROMIUM"] ? [process.env["CHROMIUM"]] : CANDIDATES;
    for (const bin of bins) {
      const proc = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] });
      const url = await new Promise<string | null>((resolve) => {
        let err = "";
        proc.once("error", () => resolve(null));
        proc.stderr!.on("data", (d: Buffer) => {
          err += d.toString();
          const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
          if (m) resolve(m[1]!);
        });
        proc.once("exit", () => resolve(null));
      });
      if (!url) continue;
      const conn = await Connection.open(url);
      return new Browser(proc, conn, profile);
    }
    rmSync(profile, { recursive: true, force: true });
    throw new Error(`no Chromium found (tried ${bins.join(", ")}); set CHROMIUM`);
  }

  async newPage(opts: PageOptions = {}): Promise<Page> {
    const { targetId } = (await this.conn.send("Target.createTarget", { url: "about:blank" })) as { targetId: string };
    const { sessionId } = (await this.conn.send("Target.attachToTarget", { targetId, flatten: true })) as { sessionId: string };
    const page = new Page(this.conn, sessionId);
    await page.send("Page.enable");
    await page.send("Runtime.enable");
    const mobile = opts.mobile ?? true;
    await page.send("Emulation.setDeviceMetricsOverride", {
      width: opts.width ?? 412,
      height: opts.height ?? 915,
      deviceScaleFactor: opts.dpr ?? 2.625,
      mobile,
    });
    if (mobile) await page.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
    return page;
  }

  async close(): Promise<void> {
    try {
      await this.conn.send("Browser.close");
    } catch {
      // Already gone.
    }
    this.conn.close();
    await new Promise<void>((r) => {
      if (this.proc.exitCode !== null) r();
      else {
        this.proc.once("exit", () => r());
        setTimeout(() => {
          this.proc.kill("SIGKILL");
          r();
        }, 3000);
      }
    });
    rmSync(this.profile, { recursive: true, force: true });
  }
}

/** Starts the Vite dev server and a browser, runs `fn`, and stops both. */
export async function withGame<T>(fn: (browser: Browser, url: string) => Promise<T>): Promise<T> {
  const { createServer } = await import("vite");
  const root = fileURLToPath(new URL("..", import.meta.url));
  const server = await createServer({ root, configFile: join(root, "vite.config.ts"), server: { port: 0, host: "127.0.0.1" }, logLevel: "warn" });
  await server.listen();
  const addr = server.httpServer?.address();
  if (!addr || typeof addr === "string") throw new Error("dev server has no address");
  const url = `http://127.0.0.1:${addr.port}/`;
  const browser = await Browser.launch();
  try {
    return await fn(browser, url);
  } finally {
    await browser.close();
    await server.close();
  }
}
