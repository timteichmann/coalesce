// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Plans: blueprints a recipe makes, dropped onto a structure to make a
// better one. Each era draws its plans on its own writing surface, so
// plans read as one family: the Stone Age paints on a pegged-out hide in
// charcoal and ochre, Fire & Clay presses marks into a clay tablet. On it
// is a hand-drawn pictogram of what the plan builds.

import type { Material } from "../engine/shade.ts";
import type { ItemArt } from "./mask.ts";

/** A pale scraped hide, light enough for charcoal to show. */
const SCRAPED_HIDE: Material = { tones: "cdeff" };

/** Soft, pale terracotta clay for a tablet, light enough for pressed marks to show. */
const TABLET_CLAY: Material = { tones: "klmmn" };

/** Dark wax for a writing board, so scratched marks show light. */
const BOARD_WAX: Material = { tones: "vwwxx" };
/** The oak frame around it. */
const BOARD_OAK: Material = { tones: "hijkl" };

/** Dark slate, so marks scratched with an iron point show light. */
const SLATE_DARK: Material = { tones: "01122", rim: "3" };

/** Pale papyrus, so ink shows dark. */
const PAPYRUS: Material = { tones: "yzAAB" };
/** The wooden rods it is rolled on. */
const ROD: Material = { tones: "hijkl" };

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

/** A writing board: wax in an oak frame, hinged at the top. */
const BOARD: readonly string[] = [
  "................",
  "......&..&......",
  ".&&&&&&&&&&&&&&.",
  ".&&&&&&&&&&&&&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&%%%%%%%%%%&&.",
  ".&&&&&&&&&&&&&&.",
  ".&&&&&&&&&&&&&&.",
  "................",
];

/** A slate: a flat, chipped-edged slab of dark stone. */
const SLATE: readonly string[] = [
  "................",
  "................",
  "..%%%%%%%%%%%%..",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%%",
  ".%%%%%%%%%%%%%%%",
  "%%%%%%%%%%%%%%%.",
  "%%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%%",
  ".%%%%%%%%%%%%%%.",
  "..%%%%%%%%%%%%%.",
  "...%%%%%%%%%%%..",
  "................",
];

/** A papyrus sheet unrolled between two wooden rods. */
const SCROLL: readonly string[] = [
  "................",
  "................",
  ".&&&&&&&&&&&&&&.",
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
  ".&&&&&&&&&&&&&&.",
  "................",
];

/**
 * A pictogram (10 × 8, "." blank) put on a surface with its top-left at
 * (3, 4). The surface lies on the ground, seen in 3/4 view: its face is a
 * top face (lit), and below it shows its front edge, `thick` pixels deep;
 * the whole is moved up by as much, into the surface's empty top rows.
 */
function draw(surface: readonly string[], mats: readonly Material[], picto: readonly string[], thick: number): ItemArt {
  if (picto.length !== 8 || picto.some((r) => r.length !== 10)) throw new Error("a plan's pictogram is 10 × 8");
  if (surface.slice(0, thick).some((r) => /[^.]/.test(r))) throw new Error("a plan's surface needs empty rows on top for its edge");
  const face = surface.map((r, y) => {
    const p = picto[y - 4];
    const top = r.replaceAll("%", "^").replaceAll("&", "!");
    if (!p) return top;
    return [...top].map((ch, x) => (x >= 3 && x < 13 && p[x - 3] !== "." ? p[x - 3]! : ch)).join("");
  });
  // The front edge: under each column's lowest pixel of the face, `thick` pixels of its front.
  const h = face.length;
  const rows = [...face.slice(thick), ...Array<string>(thick).fill(".".repeat(face[0]!.length))].map((r) => [...r]);
  for (let x = 0; x < rows[0]!.length; x++) {
    let low = -1;
    for (let y = 0; y < h - thick; y++) if (rows[y]![x] !== ".") low = y;
    if (low < 0) continue;
    const front = rows[low]![x] === "!" ? "&" : "%";
    if (rows[low]![x] !== "^" && rows[low]![x] !== "!") continue;
    for (let d = 1; d <= thick; d++) rows[low + d]![x] = front;
  }
  return { mats, rows: rows.map((r) => r.join("")) };
}

/** A Stone Age plan: charcoal (1) and ochre (r) on a hide. */
const hide = (picto: readonly string[]) => draw(HIDE, [SCRAPED_HIDE], picto, 1);
/** A Fire & Clay plan: marks (i) pressed into a clay tablet. */
const tablet = (picto: readonly string[]) => draw(TABLET, [TABLET_CLAY], picto.map((r) => r.replaceAll("a", "i")), 2);

/** A Bronze Age plan: marks (A) scratched into a wax writing board. */
const board = (picto: readonly string[]) => draw(BOARD, [BOARD_WAX, BOARD_OAK], picto.map((r) => r.replaceAll("a", "A")), 1);

/** An Iron Age plan: marks (5) scratched into a slate with an iron point. */
const slate = (picto: readonly string[]) => draw(SLATE, [SLATE_DARK], picto.map((r) => r.replaceAll("a", "5")), 2);

/** A Classical plan: ink (i) on papyrus rolled on two rods. */
const scroll = (picto: readonly string[]) => draw(SCROLL, [PAPYRUS, ROD], picto.map((r) => r.replaceAll("a", "i")), 1);

/** Cream parchment, so iron gall ink shows dark; a red wax seal in its corner. */
const VELLUM: Material = { tones: "deffg" };

/** A parchment sheet with a red wax seal at its lower right. */
const PARCHMENT: readonly string[] = [
  "................",
  "................",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%%%%.",
  ".%%%%%%%%%%%qq%.",
  ".%%%%%%%%%%qrsq.",
  ".%%%%%%%%%%%qq..",
  "................",
];

/** A Medieval plan: iron gall ink (1) on sealed parchment. */
const parchment = (picto: readonly string[]) => draw(PARCHMENT, [VELLUM], picto.map((r) => r.replaceAll("a", "1")), 1);

export const PLAN_ART: Readonly<Record<string, ItemArt>> = {
  // A sheep, its head to the left.
  "plan:flock": parchment([
    "...aaaaa..",
    "aa.aaaaaaa",
    "aaaaaaaaaa",
    "aa.aaaaaaa",
    "...aaaaaa.",
    "...a.a.a.a",
    "...a.a.a.a",
    "aaaaaaaaaa",
  ]),
  // A peat spade in a cut bank, water below.
  "plan:deepbog": parchment([
    "......aa..",
    "......a...",
    "......a...",
    "aaaaa.a...",
    "a...a.a...",
    "a...aaaa..",
    "a.a.a.aa..",
    "aaaaaaaaaa",
  ]),
  // A pick over a stepped pit.
  "plan:limequarry": parchment([
    "aaa.......",
    "..aa......",
    "...a......",
    "aaaaaaa...",
    "......a...",
    "......aaaa",
    ".........a",
    "aaaaaaaaaa",
  ]),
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
  // Tin pebbles in a stream.
  "plan:tinriver": tablet([
    "..........",
    "aaaaaaaaaa",
    "..a....a..",
    ".aa..a.aa.",
    "....aa....",
    "aaaaaaaaaa",
    "..........",
    "..........",
  ]),
  // Three oaks in a row.
  "plan:oakgrove": board([
    ".aa..aa..a",
    "aaaaaaaaaa",
    ".aa..aa..a",
    "..a...a..a",
    "..a...a..a",
    "aaaaaaaaaa",
    "..........",
    "..........",
  ]),
  // Pines, tall and pointed.
  "plan:pineforest": slate([
    "..a....a..",
    ".aaa..aaa.",
    "..a....a..",
    ".aaa..aaa.",
    "aaaaaaaaaa",
    "..a....a..",
    "..a....a..",
    "aaaaaaaaaa",
  ]),
  // A cow, horned.
  "plan:herd": slate([
    "a.a.......",
    ".aa.......",
    ".aaaaaaaa.",
    "..aaaaaaaa",
    "..aaaaaaa.",
    "..a.a..a.a",
    "..a.a..a.a",
    "aaaaaaaaaa",
  ]),
  // A cliff face with blocks cut out of it.
  "plan:marblecliffs": scroll([
    "..aaaaaa..",
    ".a......a.",
    "a..aa.aa.a",
    "a..aa.aa.a",
    "a........a",
    "a.aa.aa..a",
    "a.aa.aa..a",
    "aaaaaaaaaa",
  ]),
  // Vines in steps up a hill.
  "plan:terraces": scroll([
    "......a.a.",
    "......aaaa",
    "...a.a....",
    "...aaaa...",
    "a.a.......",
    "aaaa......",
    "..........",
    "aaaaaaaaaa",
  ]),
  // A shaft with a ladder, a silver coin above it.
  "plan:silvermine": scroll([
    "....aa....",
    "...a..a...",
    "....aa....",
    "aaaaaaaaaa",
    "...a.a.a..",
    "...aaa.a..",
    "...a.a.a..",
    "...aaaaa..",
  ]),
  // A pick over a shaft with ore in it.
  "plan:ironmine": slate([
    "aaaa......",
    "...aa.....",
    "....a.....",
    "aaaaaaaaaa",
    "...a..a...",
    "...arra...",
    "...a..a...",
    "...aaaa...",
  ]),
};
