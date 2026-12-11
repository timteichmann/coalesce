// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Speed budgets for tests and tools. Timing depends on the machine, so a slow
// run must never fail a test: it prints a warning instead, and on GitHub
// Actions a ::warning annotation so it shows on the run's summary.

interface MaybeProcess {
  env?: Record<string, string | undefined>;
}

function onGitHubActions(): boolean {
  const proc = (globalThis as { process?: MaybeProcess }).process;
  return proc?.env?.["GITHUB_ACTIONS"] === "true";
}

/** Warns when `ms` exceeds `budgetMs`. Returns whether it was slow. */
export function warnIfSlow(what: string, ms: number, budgetMs: number): boolean {
  if (ms <= budgetMs) return false;
  const text = `${what} took ${ms.toFixed(1)} ms (budget ${budgetMs} ms)`;
  if (onGitHubActions()) console.log(`::warning::${text}`);
  else console.warn(`slow: ${text}`);
  return true;
}
