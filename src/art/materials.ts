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
export const OCHRE: Material = { tones: "ijrkl" };
export const FIRE: Material = { tones: "rszAB", glint: "*" };
export const OBSIDIAN: Material = { tones: "XY1Z8", rim: "9", glint: "*" };
export const STRAW: Material = { tones: "wxyzA" };
export const WATER: Material = { tones: "RSTUV", glint: "W" };

// Fire & Clay.
export const CLAY: Material = { tones: "acdkl" };
export const POTTERY: Material = { tones: "hjkst" };
export const BRICK: Material = { tones: "hiqrs" };
export const ASH: Material = { tones: "23456" };
export const CHARCOAL: Material = { tones: "01234", glint: "5" };
export const REED: Material = { tones: "wxyGH" };
export const GRAIN: Material = { tones: "xyzAB", glint: "*" };
export const WOOL: Material = { tones: "2345g" };
export const SALT: Material = { tones: "345W6", glint: "*" };
export const DOUGH: Material = { tones: "kylmn" };
export const MALACHITE: Material = { tones: "KLMNO", rim: "H", glint: "P" };
export const COPPER: Material = { tones: "ijkst", rim: "z", glint: "*" };

// Bronze.
export const TIN: Material = { tones: "2345V", rim: "U", glint: "W" };
export const TIN_ORE: Material = { tones: "01b23", rim: "c", glint: "4" };
export const OAK: Material = { tones: "hijkl" };
export const LEAF: Material = { tones: "CDEFG" };
export const FLAX: Material = { tones: "EFyzA" };
export const LINEN: Material = { tones: "def5g", rim: "4" };
export const OLIVE: Material = { tones: "XYZ78", rim: "F", glint: "#" };
export const OLIVE_LEAF: Material = { tones: "DEFGH", rim: "4" };
export const HONEY: Material = { tones: "wxyzA", rim: "s", glint: "B" };
export const WAX: Material = { tones: "yzAAB", glint: "*" };
export const GOLD: Material = { tones: "xyzAB", rim: "s", glint: "*" };
export const BRONZE: Material = { tones: "ijyzA", rim: "M", glint: "B" };
export const TABLET: Material = { tones: "bcdef" };
export const RUST: Material = { tones: "hipqk", rim: "r" };
export const IRON: Material = { tones: "01234", rim: "r", glint: "5" };

// Iron.
export const STEEL: Material = { tones: "01235", rim: "V", glint: "*" };
export const PINE: Material = { tones: "ijkzA" };
export const BARK: Material = { tones: "hhijk" };
export const LEATHER: Material = { tones: "aijkl", rim: "m" };
export const LIMESTONE: Material = { tones: "cdefg", rim: "6" };
export const CHEESE: Material = { tones: "yzzAB", rim: "B", glint: "*" };
export const RIND: Material = { tones: "wxxyz" };
export const MILK: Material = { tones: "456**", rim: "*" };
export const AMBER: Material = { tones: "jkyzA", rim: "B", glint: "*" };
export const SLATE: Material = { tones: "01234", rim: "5" };
