// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Registers the service worker in production builds and tells a waiting
// worker which script this page runs, so a new version can take over at
// once when this page already is that version (see tools/pwa.ts).

export function registerServiceWorker(): void {
  if (import.meta.env.DEV || !("serviceWorker" in navigator) || location.protocol === "file:") return;
  const script = new URL(import.meta.url).pathname.split("/").slice(-2).join("/");
  const tell = (w: ServiceWorker | null) => w?.postMessage({ type: "script", name: script });
  navigator.serviceWorker
    .register("./sw.js")
    .then((reg) => {
      tell(reg.waiting);
      reg.addEventListener("updatefound", () => {
        const w = reg.installing;
        w?.addEventListener("statechange", () => {
          if (w.state === "installed") tell(w);
        });
      });
    })
    .catch((e: unknown) => console.warn("service worker registration failed", e));
}
