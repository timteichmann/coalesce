// SPDX-FileCopyrightText: 2026 Tim Teichmann
// SPDX-License-Identifier: AGPL-3.0-only

// Our own variable-width pixel fonts, written as glyph maps ("#" ink,
// "." empty). The regular font has 7 px capitals, 5 px lowercase and 2 px
// descenders: each glyph lists rows from the cap line down, the first seven
// ending on the baseline and up to two more below it. Shorter rows are
// padded. German letters are included for when translations arrive. The
// small font is a 3 × 5 set of digits and number suffixes for tight labels.
// Strings are baked once per text and colour and drawn as one image.

import { bake, type Baked, type Paint2D } from "./bake.ts";
import { colour } from "./palette.ts";

const REGULAR_SRC = `
A
.##.
#..#
#..#
####
#..#
#..#
#..#

B
###.
#..#
#..#
###.
#..#
#..#
###.

C
.##.
#..#
#...
#...
#...
#..#
.##.

D
###.
#..#
#..#
#..#
#..#
#..#
###.

E
####
#...
#...
###.
#...
#...
####

F
####
#...
#...
###.
#...
#...
#...

G
.##.
#..#
#...
#.##
#..#
#..#
.###

H
#..#
#..#
#..#
####
#..#
#..#
#..#

I
###
.#.
.#.
.#.
.#.
.#.
###

J
..##
...#
...#
...#
#..#
#..#
.##.

K
#..#
#..#
#.#.
##..
#.#.
#..#
#..#

L
#...
#...
#...
#...
#...
#...
####

M
#...#
##.##
#.#.#
#.#.#
#...#
#...#
#...#

N
#..#
##.#
##.#
#.##
#.##
#..#
#..#

O
.##.
#..#
#..#
#..#
#..#
#..#
.##.

P
###.
#..#
#..#
###.
#...
#...
#...

Q
.##.
#..#
#..#
#..#
#..#
#.#.
.#.#

R
###.
#..#
#..#
###.
#.#.
#..#
#..#

S
.##.
#..#
#...
.##.
...#
#..#
.##.

T
#####
..#..
..#..
..#..
..#..
..#..
..#..

U
#..#
#..#
#..#
#..#
#..#
#..#
.##.

V
#...#
#...#
#...#
#...#
.#.#.
.#.#.
..#..

W
#...#
#...#
#...#
#.#.#
#.#.#
##.##
#...#

X
#...#
#...#
.#.#.
..#..
.#.#.
#...#
#...#

Y
#...#
#...#
.#.#.
..#..
..#..
..#..
..#..

Z
####
...#
..#.
..#.
.#..
#...
####

Ä
#..#
.##.
#..#
#..#
####
#..#
#..#

Ö
#..#
.##.
#..#
#..#
#..#
#..#
.##.

Ü
#..#
....
#..#
#..#
#..#
#..#
.##.

a
....
....
.##.
...#
.###
#..#
.###

b
#...
#...
###.
#..#
#..#
#..#
###.

c
...
...
.##
#..
#..
#..
.##

d
...#
...#
.###
#..#
#..#
#..#
.###

e
....
....
.##.
#..#
####
#...
.###

f
.##
#..
###
#..
#..
#..
#..

g
....
....
.###
#..#
#..#
#..#
.###
...#
.##.

h
#...
#...
###.
#..#
#..#
#..#
#..#

i
#
.
#
#
#
#
#

j
.#
..
.#
.#
.#
.#
.#
.#
#.

k
#...
#...
#..#
#.#.
##..
#.#.
#..#

l
#.
#.
#.
#.
#.
#.
.#

m
.....
.....
####.
#.#.#
#.#.#
#.#.#
#.#.#

n
....
....
###.
#..#
#..#
#..#
#..#

o
....
....
.##.
#..#
#..#
#..#
.##.

p
....
....
###.
#..#
#..#
#..#
###.
#...
#...

q
....
....
.###
#..#
#..#
#..#
.###
...#
...#

r
....
....
#.##
##..
#...
#...
#...

s
....
....
.###
#...
.##.
...#
###.

t
.#.
.#.
###
.#.
.#.
.#.
..#

u
....
....
#..#
#..#
#..#
#..#
.###

v
.....
.....
#...#
#...#
.#.#.
.#.#.
..#..

w
.....
.....
#...#
#...#
#.#.#
#.#.#
.#.#.

x
....
....
#..#
#..#
.##.
#..#
#..#

y
....
....
#..#
#..#
#..#
#..#
.###
...#
.##.

z
....
....
####
..#.
.#..
#...
####

ä
#..#
....
.##.
...#
.###
#..#
.###

ö
#..#
....
.##.
#..#
#..#
#..#
.##.

ü
#..#
....
#..#
#..#
#..#
#..#
.###

ß
.##.
#..#
#..#
#.#.
#..#
#..#
#.#.

0
.##.
#..#
#.##
##.#
#..#
#..#
.##.

1
.#.
##.
.#.
.#.
.#.
.#.
###

2
.##.
#..#
...#
..#.
.#..
#...
####

3
.##.
#..#
...#
.##.
...#
#..#
.##.

4
..#.
.##.
#.#.
#.#.
####
..#.
..#.

5
####
#...
###.
...#
...#
#..#
.##.

6
.##.
#...
#...
###.
#..#
#..#
.##.

7
####
...#
..#.
..#.
.#..
.#..
.#..

8
.##.
#..#
#..#
.##.
#..#
#..#
.##.

9
.##.
#..#
#..#
.###
...#
...#
.##.

space
...
...
...
...
...
...
...

.
.
.
.
.
.
.
#

,
..
..
..
..
..
..
.#
#.

:
.
.
.
#
.
.
#

;
..
..
..
.#
..
..
.#
#.

!
#
#
#
#
#
.
#

?
.##.
#..#
...#
..#.
.#..
....
.#..

'
#
#

"
#.#
#.#

-
...
...
...
...
###

+
...
...
...
.#.
###
.#.

=
...
...
...
###
...
###

/
..#
..#
.#.
.#.
.#.
#..
#..

&
.##..
#..#.
#.#..
.#...
#.#.#
#..#.
.##.#

©
.#####.
#.....#
#..##.#
#.#...#
#..##.#
#.....#
.#####.

(
.#
#.
#.
#.
#.
#.
.#

)
#.
.#
.#
.#
.#
.#
#.

%
##...
##..#
...#.
..#..
.#...
#..##
...##

<
...
...
..#
.#.
#..
.#.
..#

>
...
...
#..
.#.
..#
.#.
#..

_
....
....
....
....
....
....
....
####

×
...
...
...
#.#
.#.
#.#

→
.....
.....
..#..
...#.
#####
...#.
..#..
`;

const SMALL_SRC = `
0
###
#.#
#.#
#.#
###

1
.#.
##.
.#.
.#.
###

2
##.
..#
.#.
#..
###

3
##.
..#
.#.
..#
##.

4
#.#
#.#
###
..#
..#

5
###
#..
##.
..#
##.

6
.##
#..
###
#.#
###

7
###
..#
.#.
.#.
.#.

8
###
#.#
###
#.#
###

9
###
#.#
###
..#
##.

space
..
..
..
..
..

.
.
.
.
.
#

k
#..
#.#
##.
#.#
#.#

M
#.#
###
###
#.#
#.#

B
##.
#.#
##.
#.#
##.

T
###
.#.
.#.
.#.
.#.

+
...
.#.
###
.#.
...

-
...
...
###
...
...

x
...
#.#
.#.
#.#
...

/
..#
..#
.#.
#..
#..
`;

export interface Glyph {
  readonly width: number;
  /** Rows from the top of the cell; "#" is ink. */
  readonly rows: readonly string[];
}

/** Parses a glyph sheet: blocks separated by blank lines, a name line, then rows. */
export function parseGlyphs(src: string, cellHeight: number): Map<string, Glyph> {
  const out = new Map<string, Glyph>();
  for (const block of src.trim().split(/\n\s*\n/)) {
    const lines = block.split("\n");
    const name = lines[0]!;
    const ch = name === "space" ? " " : name;
    if ([...ch].length !== 1) throw new Error(`glyph name "${name}" is not one character`);
    const rows = lines.slice(1);
    if (rows.length === 0 || rows.length > cellHeight) {
      throw new Error(`glyph "${name}" has ${rows.length} rows, expected 1-${cellHeight}`);
    }
    for (const r of rows) {
      if (!/^[#.]+$/.test(r)) throw new Error(`glyph "${name}" has a bad row "${r}"`);
    }
    if (out.has(ch)) throw new Error(`glyph "${name}" defined twice`);
    const width = Math.max(...rows.map((r) => r.length));
    out.set(ch, { width, rows: rows.map((r) => r.padEnd(width, ".")) });
  }
  return out;
}

const CACHE_CAP = 512;

export class Font {
  /** Height of a line of text, including the gap below it. */
  readonly lineHeight: number;
  /** Rows from the top of a line down to (and including) the baseline. */
  readonly ascent: number;
  readonly cellHeight: number;
  private readonly glyphs: Map<string, Glyph>;
  private readonly fallback: Glyph;
  private readonly cache = new Map<string, Baked>();

  constructor(src: string, ascent: number, cellHeight: number, lineHeight: number) {
    this.glyphs = parseGlyphs(src, cellHeight);
    this.ascent = ascent;
    this.cellHeight = cellHeight;
    this.lineHeight = lineHeight;
    this.fallback = this.glyphs.get("?") ?? { width: 3, rows: Array(ascent).fill("###") };
  }

  has(ch: string): boolean {
    return this.glyphs.has(ch);
  }

  glyph(ch: string): Glyph {
    return this.glyphs.get(ch) ?? this.fallback;
  }

  /** Width of one line of text in pixels (1 px between glyphs). */
  measure(text: string): number {
    let w = 0;
    let n = 0;
    for (const ch of text) {
      w += this.glyph(ch).width;
      n++;
    }
    return n === 0 ? 0 : w + n - 1;
  }

  /** Paints one line with its cell's top-left at (x, y) in one fill style. */
  paint(ctx: Paint2D, text: string, x: number, y: number, fill: string): void {
    ctx.fillStyle = fill;
    let cx = x;
    for (const ch of text) {
      const g = this.glyph(ch);
      g.rows.forEach((row, ry) => {
        let i = 0;
        while (i < row.length) {
          if (row[i] !== "#") {
            i++;
            continue;
          }
          let end = i + 1;
          while (end < row.length && row[end] === "#") end++;
          ctx.fillRect(cx + i, y + ry, end - i, 1);
          i = end;
        }
      });
      cx += g.width + 1;
    }
  }

  /**
   * One line baked into an image, in a palette colour, optionally with a
   * one-pixel drop shadow below it in another. Cached per text and colours.
   */
  image(text: string, key: string, shadowKey?: string): Baked {
    const id = `${key}|${shadowKey ?? ""}|${text}`;
    let img = this.cache.get(id);
    if (img) return img;
    if (this.cache.size >= CACHE_CAP) this.cache.clear();
    const w = Math.max(1, this.measure(text));
    const h = this.cellHeight + (shadowKey ? 1 : 0);
    img = bake(w, h, (ctx) => {
      if (shadowKey) this.paint(ctx, text, 0, 1, colour(shadowKey));
      this.paint(ctx, text, 0, 0, colour(key));
    });
    this.cache.set(id, img);
    return img;
  }
}

/** The main font: 7 px capitals, 2 px descenders, 10 px lines. */
export const REGULAR = new Font(REGULAR_SRC, 7, 9, 10);
/** Tiny digits and number suffixes for tight labels: 5 px tall, 7 px lines. */
export const SMALL = new Font(SMALL_SRC, 5, 5, 7);
