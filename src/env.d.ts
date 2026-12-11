// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Constants Vite substitutes at build time (see vite.config.ts).

declare const __APP_VERSION__: string;
declare const __APP_BUILD__: string;
/** Whether debug tools (?perf) are built in. */
declare const __DEBUG__: boolean;
