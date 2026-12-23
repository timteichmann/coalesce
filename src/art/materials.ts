// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Materials for shading item masks (engine/shade.ts): five tones from dark
// to light, a rim light and, for shiny ones, a glint. Each chain keeps its
// materials across all its levels, which is what makes a chain read as one
// family.

import type { Material } from "../engine/shade.ts";

export const STONE: Material = { tones: "12345", glint: "6" };
export const WOOD: Material = { tones: "ijklm" };
export const FLINT: Material = { tones: "11223", glint: "V" };
export const FIBRE: Material = { tones: "DFGHI" };
/** Dried and twisted fibre: cord, rope and nets. */
export const HEMP: Material = { tones: "cdeAB" };
export const BERRY: Material = { tones: "pqrst", glint: "*" };
export const HIDE: Material = { tones: "abcde" };
export const FIRE: Material = { tones: "rszAB", glint: "*", emit: true };
export const OBSIDIAN: Material = { tones: "XY1Z8", rim: "9", glint: "*" };
export const STRAW: Material = { tones: "wxyzA" };
export const WATER: Material = { tones: "RSTUV", glint: "W" };
/** Dug earth: the plot every spawner stands on. */
export const SOIL: Material = { tones: "abbcd", finish: "matte" };

// Fire & Clay.
export const CLAY: Material = { tones: "acdkl" };
export const POTTERY: Material = { tones: "hjkst" };
export const ASH: Material = { tones: "μνξοπ", finish: "matte" };
export const CHARCOAL: Material = { tones: "01234", glint: "5" };
export const GRAIN: Material = { tones: "xyzAB", glint: "*" };
export const WOOL: Material = { tones: "2345g" };
export const DOUGH: Material = { tones: "kylmn" };
export const MALACHITE: Material = { tones: "KLMNO", glint: "P" };
export const COPPER: Material = { tones: "ijkst", glint: "*", finish: "metal" };

// Bronze.
export const TIN: Material = { tones: "γδεζη", rim: "U", glint: "*", finish: "metal" };
export const TIN_ORE: Material = { tones: "01b23", rim: "c", glint: "4" };
export const OAK: Material = { tones: "hijkl" };
export const LEAF: Material = { tones: "DEFGH" };
export const LINEN: Material = { tones: "def5g", rim: "4" };
export const BRONZE: Material = { tones: "ijyzA", glint: "B", finish: "metal" };
// Cast bronze, smoothly shaded: small toothed parts read better without the metal bands.
export const CAST: Material = { tones: "ijyzA", glint: "B" };
export const TABLET: Material = { tones: "bcdef" };
export const RUST: Material = { tones: "hipqk", rim: "r" };
export const IRON: Material = { tones: "01234", rim: "r", glint: "5", finish: "metal" };
// Wrought iron after the fire: near black, warm, a rusty rim.
export const WROUGHT: Material = { tones: "0κ1λ2", rim: "r", glint: "4", finish: "metal" };

// Iron.
export const STEEL: Material = { tones: "αβγδε", rim: "ε", glint: "η", finish: "metal" };
export const PINE: Material = { tones: "ijkzA" };
export const BARK: Material = { tones: "hhijk" };
export const LIMESTONE: Material = { tones: "cdefg", rim: "6" };
export const CHEESE: Material = { tones: "yzzAB", rim: "B", glint: "*" };
export const RIND: Material = { tones: "wxxyz" };
export const MILK: Material = { tones: "456**", rim: "*" };
export const SLATE: Material = { tones: "01234", rim: "5" };

// Classical.
export const MARBLE: Material = { tones: "3456g", rim: "6", glint: "*" };
export const GRAPE: Material = { tones: "XYZ78", rim: "9", glint: "#" };
export const WINE: Material = { tones: "opqrs", glint: "*" };
export const LEAD: Material = { tones: "κλμνξ", finish: "matte" };
export const GALENA: Material = { tones: "01234", glint: "5" };
export const GLASS: Material = { tones: "LMNOP", rim: "W", glint: "*" };
export const WICKER: Material = { tones: "wxyzA" };

// Medieval.
export const FLEECE: Material = { tones: "defg*", rim: "5" };
export const DYED: Material = { tones: "QRSTU", rim: "V" };
export const CLOTH: Material = { tones: "opqrs", rim: "t" };
export const PEAT: Material = { tones: "abbcd", rim: "e" };
export const LIME: Material = { tones: "ξοπ6*", rim: "6", finish: "matte" };
export const SACK: Material = { tones: "cdeff" };
export const WIN_GLASS: Material = { tones: "RSTUV", rim: "W", glint: "*" };
export const PLATE: Material = { tones: "αβγδε", rim: "ζ", glint: "5", finish: "metal" };

// Steam.
export const COAL: Material = { tones: "00123", rim: "3", glint: "6" };
export const COTTON: Material = { tones: "456**", rim: "5" };
export const CALICO: Material = { tones: "JKLMN", rim: "O" };
export const CEMENT: Material = { tones: "λμνξο", rim: "ξ", finish: "matte" };
export const BRASS: Material = { tones: "wxyzA", rim: "z", glint: "*", finish: "metal" };
export const ENAMEL: Material = { tones: "CDEFG", rim: "H", glint: "I" };

// Electric.
export const RUBBER: Material = { tones: "κλμνξ", rim: "ν", glint: "π" };
export const OILSKIN: Material = { tones: "xyzAB", rim: "A", glint: "*" };
export const PAPER: Material = { tones: "defg*", rim: "f", finish: "matte" };
export const CARDBOARD: Material = { tones: "ijklm", rim: "l", finish: "matte" };
export const PORCELAIN: Material = { tones: "εζη**", rim: "ζ", glint: "*" };
export const BAKELITE: Material = { tones: "hhijk", rim: "j", glint: "l" };
export const MOTOR: Material = { tones: "QRSTU", rim: "T", glint: "V" };

// Industrial.
export const OIL: Material = { tones: "01123", rim: "3", glint: "6" };
export const LACQUER: Material = { tones: "opqrs", rim: "s", glint: "*" };
export const ALUMINIUM: Material = { tones: "3456*", rim: "6", glint: "*", finish: "metal" };
export const BAUXITE: Material = { tones: "ipqkl", rim: "m", finish: "matte" };
export const CONCRETE: Material = { tones: "μνξοπ", rim: "π", finish: "matte" };
export const PLASTIC: Material = { tones: "Z789#", rim: "9", glint: "*" };
export const SUNNY: Material = { tones: "yzAAB", rim: "B", glint: "*" };
export const COACHWORK: Material = { tones: "KLMNO", rim: "O", glint: "P" };
export const CONSOLE: Material = { tones: "cdefg", rim: "f", finish: "matte" };

// Digital.
export const QUARTZ: Material = { tones: "TUVW*", rim: "V", glint: "*" };
export const SOLAR: Material = { tones: "QQRST", rim: "S", glint: "W" };
export const AMBER: Material = { tones: "ijkrs", rim: "s", glint: "u" };
export const PITCH: Material = { tones: "01123", rim: "F", glint: "H" };
export const HAZARD: Material = { tones: "xyzAA", rim: "z", glint: "B" };
export const URANIUM: Material = { tones: "EFGHI", rim: "H", glint: "I" };
export const BOARD: Material = { tones: "CDDEE", rim: "E", glint: "H" };
export const CASING: Material = { tones: "ζηη**", rim: "ε", glint: "*" };
