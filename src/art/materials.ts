// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Materials for shading item masks (engine/shade.ts): five tones from dark
// to light, a rim light and, for shiny ones, a glint. Each chain keeps its
// materials across all its levels, which is what makes a chain read as one
// family.

import type { Material } from "../engine/shade.ts";

export const STONE: Material = { tones: "12345", rim: "O", glint: "6" };
export const WOOD: Material = { tones: "ijklm" };
export const FLINT: Material = { tones: "11223", rim: "N", glint: "V" };
export const FIBRE: Material = { tones: "DEFGH", rim: "I" };
export const BERRY: Material = { tones: "pqrst", rim: "8", glint: "*" };
export const BONE: Material = { tones: "cdefg", rim: "P", glint: "6" };
export const HIDE: Material = { tones: "abcde" };
export const SHELL: Material = { tones: "rstu6", glint: "*" };
export const OCHRE: Material = { tones: "ijrkl" };
export const FIRE: Material = { tones: "rszAB", glint: "*" };
export const OBSIDIAN: Material = { tones: "XY1Z8", rim: "9", glint: "*" };
export const STRAW: Material = { tones: "wxyzA" };
export const WATER: Material = { tones: "RSTUV", glint: "W" };
