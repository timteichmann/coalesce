// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Translation. Texts are written in English in the source and passed
// through t("…"), which is also the key into other languages' tables;
// anything missing falls back to English. Placeholders are filled after
// translating: t("{n} left", { n }). Call t() while drawing, never at
// module load, so a language switch shows at once. msg() marks a text for
// translation without translating it yet (for tables of names).
// Only English ships for now; tables for more languages register here.

export type Language = "en";

export const LANGUAGES: readonly Language[] = ["en"];

const TABLES: Partial<Record<Language, Readonly<Record<string, string>>>> = {};
const KEY = "coalesce.language";

let current: Language = "en";
const listeners = new Set<(lang: Language) => void>();

/** A text marked for translation; translate it with t() when shown. */
export type Msg = string & { readonly __msg: unique symbol };

export function msg(text: string): Msg {
  return text as Msg;
}

/** Translates `text` into the current language and fills its placeholders. */
export function t(text: string, params?: Readonly<Record<string, string | number>>): string {
  const table = TABLES[current];
  const out = table?.[text] ?? text;
  if (!params) return out;
  return out.replace(/\{(\w+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

/**
 * Translates a text marked with msg() (content names, era names...). The
 * Msg type proves it was marked, so it is found for translation even
 * though it reaches here as a value rather than a literal.
 */
export function tr(m: Msg, params?: Readonly<Record<string, string | number>>): string {
  return t(m, params);
}

export function language(): Language {
  return current;
}

export function setLanguage(lang: Language): void {
  if (!LANGUAGES.includes(lang) || lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // Private mode: just don't remember.
  }
  for (const l of listeners) l(lang);
}

export function onLanguage(listener: (lang: Language) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The stored choice, else the first of the browser's languages we have, else English. */
export function initialLanguage(stored: string | null, preferred: readonly string[]): Language {
  const known = (l: string): Language | null => {
    const base = l.toLowerCase().split("-")[0]!;
    return (LANGUAGES as readonly string[]).includes(base) ? (base as Language) : null;
  };
  if (stored) {
    const k = known(stored);
    if (k) return k;
  }
  for (const p of preferred) {
    const k = known(p);
    if (k) return k;
  }
  return "en";
}

/** Picks the start-up language from storage and the browser. */
export function initLanguage(): void {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(KEY);
  } catch {
    // Ignore.
  }
  current = initialLanguage(stored, typeof navigator === "undefined" ? [] : navigator.languages ?? [navigator.language]);
}

/** Registers a language's table (keyed by the English text). */
export function registerTable(lang: Language, table: Readonly<Record<string, string>>): void {
  TABLES[lang] = table;
}
