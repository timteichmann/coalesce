// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Plans: blueprints a recipe makes, dropped onto a structure to make a
// better one. Every era draws them on the same sheet, tinted in its own
// paper, ink and seal colours, so plans read as one family; on it is a
// hand-drawn pictogram of what the plan builds.

import { darker, lighter } from "../engine/palette.ts";
import type { Material } from "../engine/shade.ts";
import type { ItemArt } from "./mask.ts";

/**
 * The one plan sheet every era uses: a sheet with rolled top and bottom
 * edges, its pictogram in the middle and a seal hanging off its foot.
 * Eras only tint it (paper, ink, seal), so plans read as one family in
 * every era.
 */
const SHEET: readonly string[] = [
  "................",
  "................",
  ".&&&&&&&&&&&&&&.",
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
  ".&&&&&&&&&&&&&&.",
  "................",
  "................",
];

/** An era's tint for the sheet: paper tones, ink key and seal colour key. */
interface Tint {
  readonly paper: string;
  readonly ink: string;
  readonly seal: string;
}

/** A plan: the pictogram ("a" for ink) on the sheet in an era's tint. */
function sheet(tint: Tint, picto: readonly string[]): ItemArt {
  const paper: Material = { tones: tint.paper, finish: "matte" };
  // The rolled edges: the same paper a little darker.
  const roll: Material = { tones: tint.paper[0]! + tint.paper.slice(0, 4), finish: "matte" };
  const art = draw(SHEET, [paper, roll], picto.map((r) => r.replaceAll("a", tint.ink)), 1);
  // The seal hangs off the lower right corner.
  const seal = [darker(tint.seal), tint.seal, lighter(tint.seal)];
  const rows = art.rows.map((r) => [...r]);
  const put = (x: number, y: number, k: string) => (rows[y]![x] = k);
  put(12, 12, seal[1]!), put(13, 12, seal[1]!);
  put(11, 13, seal[0]!), put(12, 13, seal[2]!), put(13, 13, seal[1]!), put(14, 13, seal[0]!);
  put(12, 14, seal[0]!), put(13, 14, seal[0]!);
  return { mats: art.mats, rows: rows.map((r) => r.join("")) };
}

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

/** A Stone Age plan: charcoal (and ochre, r) on pale hide, an ochre seal. */
const hide = (picto: readonly string[]) => sheet({ paper: "cdeff", ink: "1", seal: "r" }, picto);
/** A Fire & Clay plan: terracotta, marks pressed in darker clay. */
const tablet = (picto: readonly string[]) => sheet({ paper: "klmmn", ink: "i", seal: "j" }, picto);
/** A Bronze Age plan: golden, dark marks, a bronze seal. */
const board = (picto: readonly string[]) => sheet({ paper: "yzAAB", ink: "w", seal: "z" }, picto);
/** An Iron Age plan: grey, iron-dark marks, a cold blue seal. */
const slate = (picto: readonly string[]) => sheet({ paper: "34556", ink: "1", seal: "T" }, picto);
/** A Classical plan: papyrus, red-brown ink, a sea-green seal. */
const scroll = (picto: readonly string[]) => sheet({ paper: "zAABB", ink: "i", seal: "M" }, picto);
/** A Medieval plan: cream parchment, iron gall ink, a red wax seal. */
const parchment = (picto: readonly string[]) => sheet({ paper: "deffg", ink: "1", seal: "r" }, picto);
/** A Steam plan: a teal blueprint with white lines and a brass seal. */
const blueprint = (picto: readonly string[]) => sheet({ paper: "KLLLM", ink: "*", seal: "y" }, picto);

/** An Electric plan: a dark blue print with pale lines and a copper seal. */
const circuit = (picto: readonly string[]) => sheet({ paper: "QRRRS", ink: "W", seal: "k" }, picto);

/** An Industrial plan: pale tracing paper, grey-blue lines, a yellow seal. */
const tracing = (picto: readonly string[]) => sheet({ paper: "ζζηηη", ink: "γ", seal: "A" }, picto);

/** A Digital plan: a violet film, white lines, a teal seal. */
const film = (picto: readonly string[]) => sheet({ paper: "YYYYZ", ink: "#", seal: "N" }, picto);

export const PLAN_ART: Readonly<Record<string, ItemArt>> = {
  // A crystal over the melt it is drawn from.
  "plan:siliconfoundry": film([
    "....aa....",
    "....aa....",
    "...aaaa...",
    "...aaaa...",
    "...aaaa...",
    "a..aaaa..a",
    "a.a.aa.a.a",
    "aaaaaaaaaa",
  ]),
  // Two tanks and the pipes between them.
  "plan:separationplant": film([
    ".aaa..aaa.",
    "a...aa...a",
    "a...a.a..a",
    "a...a.a..a",
    "a...aa...a",
    "a...a.a..a",
    ".aaa..aaa.",
    "aaaaaaaaaa",
  ]),
  // A row of columns under a frame.
  "plan:enrichmentplant": film([
    "aaaaaaaaaa",
    ".a..aa..a.",
    "aaa.aa.aaa",
    "a.a.aa.a.a",
    "a.a.aa.a.a",
    "a.a.aa.a.a",
    "aaa.aa.aaa",
    "aaaaaaaaaa",
  ]),
  // A derrick.
  "plan:oilfield": tracing([
    "....aa....",
    "....aa....",
    "...a..a...",
    "...aaaa...",
    "..a.aa.a..",
    "..aaaaaa..",
    ".a.a..a.a.",
    "aaaaaaaaaa",
  ]),
  // Three stacked ingots.
  "plan:smeltery": tracing([
    "...aaaa...",
    "..a....a..",
    "..aaaaaa..",
    "..........",
    ".aaa..aaa.",
    "a...aa...a",
    "aaaaaaaaaa",
    "..........",
  ]),
  // Two silos over a drum.
  "plan:mixingplant": tracing([
    ".aaa..aaa.",
    ".a.a..a.a.",
    ".a.a..a.a.",
    ".aaa..aaa.",
    "..aaaaaa..",
    ".a.a.a.aa.",
    "..aaaaaa..",
    "aaaaaaaaaa",
  ]),
  // Two tapped trees.
  "plan:rubberplantation": circuit([
    ".aaa..aaa.",
    "aaaaaaaaaa",
    "aaaaaaaaaa",
    ".aaa..aaa.",
    "..a....a..",
    "..aa...aa.",
    "..aa...aa.",
    "aaaaaaaaaa",
  ]),
  // A reel of paper and its web.
  "plan:papermill": circuit([
    "..aaaa....",
    ".a....a...",
    "a..aa..aaa",
    "a.a..a.a..",
    "a..aa..a..",
    ".a....a...",
    "..aaaa....",
    "aaaaaaaaaa",
  ]),
  // A vase in a kiln.
  "plan:porcelainworks": circuit([
    "....aa....",
    "...a..a...",
    "..a....a..",
    ".a..aa..a.",
    ".a...a..a.",
    "a...aaa..a",
    "a...aaa..a",
    "aaaaaaaaaa",
  ]),
  // A winding wheel on its headframe.
  "plan:coalmine": blueprint([
    "...aaaa...",
    "..a.aa.a..",
    "..aaaaaa..",
    "...aaaa...",
    "...a..a...",
    "..aaaaaa..",
    "..a....a..",
    "aaaaaaaaaa",
  ]),
  // Cotton bolls on their stems.
  "plan:cottonfield": blueprint([
    ".aa....aa.",
    "aaaa..aaaa",
    "aaaa..aaaa",
    ".aa.aa.aa.",
    "..aaaaaa..",
    "...a..a...",
    "...a..a...",
    "aaaaaaaaaa",
  ]),
  // A bottle kiln beside its shed.
  "plan:cementworks": blueprint([
    "..aa......",
    "..aa......",
    ".aaaa.....",
    ".a..a.aaaa",
    "aa..aaa..a",
    "a....aa..a",
    "a.aa.aa..a",
    "aaaaaaaaaa",
  ]),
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
