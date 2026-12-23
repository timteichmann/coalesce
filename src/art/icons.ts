// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Interface icons, hand-pixelled in palette keys: the buttons of the top
// bar and the build drawer, arrows for recipes and upgrades, and a small
// coin per era for prices. Light falls from the top left, and the item
// shader lights them too, as on the items.

import { shadeMask } from "../engine/shade.ts";
import { sprite as declare, type Sprite } from "../engine/sprites.ts";

/** An icon, lit by the same shader as the items, so its outline catches the light like theirs. */
const sprite = (name: string, rows: readonly string[]): Sprite => declare(name, shadeMask(rows, []));

/** The journal: a red leather book with a gold emblem and pale pages. */
export const BOOK = sprite("icon:book", [
  ".0000000000.",
  "0oqrrrrrrrs0",
  "0oqsssssssr0",
  "0oqsrAzArsr0",
  "0oqsrzBzrsr0",
  "0oqsrAzArsr0",
  "0oqsssssssr0",
  "0oqrrrrrrrq0",
  "0oqqqqqqqqq0",
  "0o666666665.",
  ".0000000000.",
]);

/** Info: the common round blue badge with a white "i" (a dot over a plain stem), lit from the top left. */
export const INFO = sprite("icon:info", [
  "...00000...",
  ".00UUUUT00.",
  ".0UUU*TTT0.",
  "0UUUUTTTTT0",
  "0UUTT*TTTT0",
  "0UTTT*TTTS0",
  "0TTTT*TTTS0",
  "0TTTT*TTSS0",
  ".0TTT*TSS0.",
  ".00TSSSS00.",
  "...00000...",
]);

/** A lock, shut (a structure locked in place): brass body, steel shackle. */
export const LOCK_SHUT = sprite("icon:lock-shut", [
  "..........",
  "..........",
  "..0000....",
  ".035530...",
  ".04..40...",
  ".04..40...",
  "0000000000",
  "0zAAAAAAz0",
  "0zAA00AAy0",
  "0zAA00Azy0",
  "0zAAA0Azy0",
  "0yzzzzzyx0",
  "0000000000",
  "..........",
]);

/** A lock, open: the shackle lifted, its left leg free. */
export const LOCK_OPEN = sprite("icon:lock-open", [
  "..0000....",
  ".035530...",
  ".04..40...",
  ".04..40...",
  ".00..40...",
  ".....40...",
  "0000000000",
  "0zAAAAAAz0",
  "0zAA00AAy0",
  "0zAA00Azy0",
  "0zAAA0Azy0",
  "0yzzzzzyx0",
  "0000000000",
  "..........",
]);

/** Zoom in: a raised plus, lit from the top left. */
export const PLUS = sprite("icon:plus", [
  ".....000.....",
  "....06660....",
  "....06540....",
  "....06540....",
  ".00006540000.",
  "0666655566660",
  "0655555555540",
  "0644455544440",
  ".00006540000.",
  "....06540....",
  "....06540....",
  "....06440....",
  ".....000.....",
]);

/** Zoom out: a raised minus, lit from the top left. */
export const MINUS = sprite("icon:minus", [
  ".............",
  ".............",
  ".............",
  ".............",
  ".00000000000.",
  "0666666666660",
  "0655555555540",
  "0644444444440",
  ".00000000000.",
  ".............",
  ".............",
  ".............",
  ".............",
]);

/** A tiny padlock, shut, marking a structure locked in place on the map. */
export const PADLOCK = sprite("icon:padlock", [
  "..000..",
  ".03530.",
  ".04.40.",
  "0000000",
  "0zAAAz0",
  "0zA0Ay0",
  "0yzzzy0",
  "0000000",
]);

/** Pixel digits 1 to 6, three wide and five high, "#" for ink (see LEVEL_BADGES). */
const DIGITS: readonly (readonly string[])[] = [
  [".#.", "##.", ".#.", ".#.", "###"],
  ["##.", "..#", ".#.", "#..", "###"],
  ["##.", "..#", ".#.", "..#", "##."],
  ["#.#", "#.#", "###", "..#", "..#"],
  ["###", "#..", "##.", "..#", "##."],
  [".##", "#..", "###", "#.#", "###"],
];

/**
 * A structure's level on the map, 1 to 6 (index 0 is level 1): a small
 * gold shield with its number in dark ink, lit from the top left; the top
 * level's shield is pale gold.
 */
export const LEVEL_BADGES: readonly Sprite[] = DIGITS.map((d, i) => {
  const top = i === DIGITS.length - 1;
  const [hi, mid, lo, ink] = top ? ["*", "B", "A", "x"] : ["B", "z", "y", "w"];
  const rows = d.map((r) => `0${top ? "B" : "A"}${r.replace(/#/g, ink).replace(/\./g, mid)}${lo}0`);
  return sprite(`icon:level${i + 1}`, [".00000.", `0${hi}${hi}${top ? "B" : "A"}${top ? "B" : "A"}${mid}0`, ...rows, `.0${lo}${lo}${lo}0.`, "..000.."]);
});

/** The menu: three pale bars. */
export const MENU = sprite("icon:menu", [
  ".0000000000.",
  "066666666650",
  "044444444430",
  ".0000000000.",
  ".0000000000.",
  "066666666650",
  "044444444430",
  ".0000000000.",
  ".0000000000.",
  "066666666650",
  "044444444430",
  ".0000000000.",
]);

/** Building: a stone hammer on a wooden haft. */
export const HAMMER = sprite("icon:hammer", [
  ".00000000000.",
  "0fffeeeeeddc0",
  "0eeeddddccbb0",
  "0ddcccbbbbaa0",
  ".00000ml0000.",
  ".....0ml0....",
  ".....0lk0....",
  ".....0lk0....",
  ".....0lk0....",
  ".....0kj0....",
  ".....0kj0....",
  ".....0ji0....",
  "......00.....",
]);

/** Copying a section: a paved tile with a machine on it, and its dashed copy behind. */
export const COPY = sprite("icon:copy", [
  "....V.VV.VV.V",
  ".............",
  "....V.......V",
  "00000000....V",
  "0ηηηηηη0.....",
  "0ηAAAAζ0....V",
  "0ηAzzyζ0....V",
  "0ηAzzyζ0.....",
  "0ζzyyxε0....V",
  "0ζεεεεε0.V.VV",
  "0εεεεεδ0.....",
  "00000000.....",
]);

/** Declutter: a broom, straw bound with red cord to a wooden handle, sweeping to the bottom left. */
export const BROOM = sprite("icon:broom", [
  "..........00.",
  ".........0ml0",
  "........0ml0.",
  ".......0lk0..",
  "......0lk0...",
  "....000k0....",
  "...0sr00.....",
  "..0zArq0.....",
  ".0AzAzq0.....",
  "0AzAzAy0.....",
  "0zAzAzy0.....",
  "0yzyzyx0.....",
  ".000000......",
]);

/** Closing a drawer or overlay. */
export const CLOSE = sprite("icon:close", [
  ".00.....00.",
  "0660...0660",
  "04660.06640",
  ".046606640.",
  "..0466640..",
  "...06660...",
  "..0664660..",
  ".066404660.",
  "06640.04660",
  "0440...0440",
  ".00.....00.",
]);

const UP_ROWS = [
  "...0...",
  "..060..",
  ".06660.",
  "0666660",
  "0006000",
  "..060..",
  "..050..",
  "..000..",
];

/** What goes in and what comes out: an arrow pointing right (drawn pointing up, turned). */
export const ARROW = sprite(
  "icon:arrow",
  UP_ROWS[0]!.split("").map((_, x) => UP_ROWS.map((row) => row[x]!).reverse().join("")),
);

/** Stone Age shells: a pink scallop. */
const SHELL = sprite("icon:coin-shell", [
  "...000...",
  "..0utu0..",
  ".0tutut0.",
  "0stututs0",
  "0stututs0",
  ".0sssss0.",
  "..0rsr0..",
  "...000...",
]);

/** Fire & Clay tokens: a fired clay disc with a stamped mark. */
const TOKEN = sprite("icon:coin-token", [
  "..0000..",
  ".0mllk0.",
  "0mlkkkj0",
  "0lkiikj0",
  "0lkiikj0",
  "0kkkkji0",
  ".0jjji0.",
  "..0000..",
]);

/** A bronze ring, the Bronze Age's money. */
const RING = sprite("icon:coin-ring", [
  "..0000..",
  ".0zAAz0.",
  "0zx00yz0",
  "0A0..0y0",
  "0z0..0x0",
  "0yx00xw0",
  ".0yxxw0.",
  "..0000..",
]);

/** An iron currency bar, the Iron Age's money: a flat bar with a pinched, folded end. */
const BAR = sprite("icon:coin-bar", [
  "........",
  "......00",
  ".....04V",
  "00000430",
  "0V443320",
  "03322210",
  ".0000000",
  "........",
]);

/** A struck silver coin, the Classical Age's money: round, a stamped head on its face. */
const COIN = sprite("icon:coin-coin", [
  "..0000..",
  ".045540.",
  "045..540",
  "05.43.30",
  "04.43.20",
  "0433.320",
  ".032220.",
  "..0000..",
]);

/** A silver penny, the Medieval Age's money: thin and round, a long cross struck across it. */
const PENNY = sprite("icon:coin-penny", [
  "..0000..",
  ".054450.",
  "05442430",
  "04442320",
  "02222220",
  "04432320",
  ".033230.",
  "..0000..",
]);

/** A milled silver shilling, the Steam Age's money: a crowned head on a bright field. */
const SHILLING = sprite("icon:coin-shilling", [
  ".0α00α0.",
  "0ζηηηηζ0",
  "αηηzAηηα",
  "0ηηδδηζ0",
  "0ηδδδδζ0",
  "αζηδδηζα",
  "0εζζζζε0",
  ".0α00α0.",
]);

/** A nickel, the Electric Age's money: a dull milled rim, a lightning bolt in its middle. */
const NICKEL = sprite("icon:coin-nickel", [
  "..0000..",
  ".0οππο0.",
  "0οξξAξν0",
  "0πξAAξν0",
  "0πξzAAν0",
  "0οξξzξμ0",
  ".0νzμμ0.",
  "..0000..",
]);

/** A dime, the Industrial Age's money: small and bright, a cogwheel in its middle. */
const DIME = sprite("icon:coin-dime", [
  "..0000..",
  ".06ηη60.",
  "0ηγηγηζ0",
  "0ηηγγγζ0",
  "0ηγγηηζ0",
  "0ζηγηγε0",
  ".0ζζεε0.",
  "..0000..",
]);

/** A credit, the Digital Age's money: a blue card with a gold chip. */
const CREDIT = sprite("icon:coin-credit", [
  "........",
  "00000000",
  "0VVVVVU0",
  "0ABUUUU0",
  "0zAUUUT0",
  "0UUTTTT0",
  "0T66T6T0",
  "00000000",
]);

const COINS: Readonly<Record<string, Sprite>> = { stone: SHELL, fire: TOKEN, bronze: RING, iron: BAR, classical: COIN, medieval: PENNY, steam: SHILLING, electric: NICKEL, industrial: DIME, digital: CREDIT };

/** The small coin of an era's currency, for prices and the counter. */
export function coinIcon(eraId: string): Sprite {
  return COINS[eraId] ?? SHELL;
}

/** A red "!" over a structure on the map that needs energy and has none. */
export const NO_ENERGY = sprite("icon:no-energy", [
  ".00.",
  "0ts0",
  "0sr0",
  "0sr0",
  "0rq0",
  ".00.",
  "0sq0",
  ".00.",
]);

/** A gold lightning bolt over a structure on the map running on energy. */
export const ENERGY = sprite("icon:energy", [
  "...000.",
  "...0BA0",
  "..0BA0.",
  ".0BA00.",
  "0BAAAz0",
  ".00Az0.",
  ".0Az0..",
  "0Az0...",
  ".00....",
]);
