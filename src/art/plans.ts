// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Plans: the item a spawner recipe makes, bought into a spawner from the
// build menu. Each era draws its plans on its own writing surface, so
// plans read as one family: the Stone Age paints on a pegged-out hide in
// charcoal and ochre, Fire & Clay presses marks into a clay tablet. On it
// is a hand-drawn pictogram of what the plan builds.

import type { Material } from "../engine/shade.ts";
import type { ItemArt } from "./stone-age.ts";

/** A pale scraped hide, light enough for charcoal to show. */
const SCRAPED_HIDE: Material = { tones: "cdeff" };

/** Soft, pale terracotta clay for a tablet, light enough for pressed marks to show. */
const TABLET_CLAY: Material = { tones: "klmmn" };

/** The hide, pegged out at its corners (wood). */
const HIDE: readonly string[] = [
  "................",
  ".j............j.",
  "..%%.%%%%%%.%%..",
  "..%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%..",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%%.",
  "..%%.%%%%%%.%%..",
  ".j............j.",
  "................",
];

/** A clay tablet with rounded corners. */
const TABLET: readonly string[] = [
  "................",
  "................",
  "...%%%%%%%%%%...",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "..%%%%%%%%%%%%..",
  "...%%%%%%%%%%...",
  "................",
];

/** A pictogram (10 × 8, "." blank) put on a surface with its top-left at (3, 4). */
function draw(surface: readonly string[], mats: readonly Material[], picto: readonly string[]): ItemArt {
  if (picto.length !== 8 || picto.some((r) => r.length !== 10)) throw new Error("a plan's pictogram is 10 × 8");
  const rows = surface.map((r, y) => {
    const p = picto[y - 4];
    if (!p) return r;
    return [...r].map((ch, x) => (x >= 3 && x < 13 && p[x - 3] !== "." ? p[x - 3]! : ch)).join("");
  });
  return { mats, rows };
}

/** A Stone Age plan: charcoal (1) and ochre (r) on a hide. */
const hide = (picto: readonly string[]) => draw(HIDE, [SCRAPED_HIDE], picto);
/** A Fire & Clay plan: marks (i) pressed into a clay tablet. */
const tablet = (picto: readonly string[]) => draw(TABLET, [TABLET_CLAY], picto.map((r) => r.replaceAll("a", "i")));

export const PLAN_ART: Readonly<Record<string, ItemArt>> = {
  // A hill of stone with a vein of flint.
  "plan:quarry": hide([
    "....11....",
    "...1..1...",
    "..1....1..",
    "..1.rr.1..",
    ".1..rr..1.",
    ".1......1.",
    "1........1",
    "1111111111",
  ]),
  // Two trees.
  "plan:grove": hide([
    ".111...11.",
    "11111.1111",
    "11111.1111",
    ".111...11.",
    "..r....r..",
    "..r....r..",
    "..r....r..",
    "1111111111",
  ]),
  // Flowers over grass.
  "plan:meadow": hide([
    "..r....r..",
    ".rrr..rrr.",
    "..r....r..",
    "..1.r..1..",
    "1.1.1.11.1",
    ".11.1.1.1.",
    "1.111111.1",
    "1111111111",
  ]),
  // A deer, painted like on a cave wall.
  "plan:hunting": hide([
    "1.1.......",
    ".11.......",
    ".111......",
    "..1111111.",
    "..rrrrrr1.",
    "..1.1..1.1",
    "..1.1..1..",
    "..1.1..1..",
  ]),
  // A shell above waves.
  "plan:tidepool": hide([
    "...rrr....",
    "..r.r.r...",
    "..rrrrr...",
    "...r.r....",
    "..........",
    "1..1..1..1",
    ".11.11.11.",
    "..........",
  ]),
  // A stepped cliff with bands of ochre.
  "plan:redcliff": hide([
    "1111......",
    "1rr1......",
    "1..11.....",
    "1rrr1.....",
    "1...11....",
    "1rrrr11...",
    "1.....11..",
    "1111111111",
  ]),
  // A pit with a lump of clay above it.
  "plan:claypit": tablet([
    "...aaa....",
    "..aaaaa...",
    "...aaa....",
    "..........",
    "a........a",
    ".a......a.",
    "..aaaaaa..",
    "..........",
  ]),
  // A well with its bucket.
  "plan:well": tablet([
    "aaaaaaaaaa",
    ".a......a.",
    ".a..aa..a.",
    ".a..aa..a.",
    "aaaaaaaaaa",
    "a........a",
    "a.aaaaaa.a",
    "aaaaaaaaaa",
  ]),
  // Ears of grain over furrows.
  "plan:field": tablet([
    ".a...a...a",
    "a.a.a.a.a.",
    ".a...a...a",
    ".a...a...a",
    "aaaaaaaaaa",
    "..........",
    "aaaaaaaaaa",
    "..........",
  ]),
  // A fence.
  "plan:pasture": tablet([
    "a..a..a..a",
    "aaaaaaaaaa",
    "a..a..a..a",
    "a..a..a..a",
    "aaaaaaaaaa",
    "a..a..a..a",
    "a..a..a..a",
    "..........",
  ]),
  // Crystals on flat ground.
  "plan:saltflat": tablet([
    "...a......",
    "..a.a..a..",
    "..a.a.a.a.",
    ".a...a..a.",
    ".a...a..a.",
    "aaaaaaaaaa",
    "..........",
    "a.a.a.a.a.",
  ]),
  // A hill with green ore in it.
  "plan:greenhill": tablet([
    "....aa....",
    "...a..a...",
    "..a....a..",
    ".a..FF..a.",
    ".a.FFFF.a.",
    "a........a",
    "aaaaaaaaaa",
    "..........",
  ]),
};
