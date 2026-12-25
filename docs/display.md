# Display

## Buffers

`Screen` (`js/platform/screen.js`) holds two buffers, like the two screens of the Spectrum
128. Drawing goes into `drawing`; `swap()` shows it. The canvas only ever shows `shown`.

After a swap, `drawing` holds what was on screen one update earlier, not an empty buffer.

| Part | Size | Format |
|---|---|---|
| `bitmap` | 6,144 bytes | 192 rows of 32 bytes, leftmost pixel in bit 7 |
| `attributes` | 768 bytes | One byte per 8x8 cell, as on the Spectrum |

Rows are stored in simple order. The Spectrum's interleaved order stays inside the Z80 code.

## Drawing

- `plot(x, y)` sets a point. `x` wraps as a byte. Rows outside 0-159 are ignored.
- `setPanelColour(column, row, value)` colours a panel cell (`row` 0-3). The playfield is
  always white on black.
- `attribute(ink, paper)` builds a colour byte; add `BRIGHT` for the bright version.

`js/platform/pixels.js` converts a buffer into canvas pixels.

## Lines

`drawLine(screen, x0, y0, x1, y1)` (`js/platform/line.js`) is the only line routine. It is
integer Bresenham with a separate loop for shallow and steep lines.

- Both end points are drawn, so a line lights `max(width, height) + 1` pixels.
- The error term starts at half the longer side, rounded down.
- `x` wraps at 256 and `y` at 160, so nothing reaches the panel.
- Ends may be up to one screen outside the playfield, but `x1 - x0` and `y1 - y0` must be
  within -127 to 127.
- A line drawn from the other end may light slightly different pixels.

`drawShape(screen, centreX, centreY, vertices, first, count)` joins vertices from a table of
signed x, y pairs. To close a shape, repeat its first vertex at the end.

## Erasing

Each buffer keeps a list of up to 48 boxes. Every update:

1. `erase()` clears the boxes recorded the last time this buffer was drawn.
2. Draw every object, calling `addBox(centreX, centreY, radius)` once for each.
3. `swap()`.

Erase everything before drawing anything, so overlapping objects stay whole. Use one box per
object, not one per line or per asteroid quarter. Boxes are widened to whole bytes and wrap
at the playfield edges. Graphics that never move can be redrawn each time without a box.

If more than 48 boxes are added, the next erase clears the whole playfield. That is slow,
so it should never happen in play.

## Counts and budget

The line below the screen shows, for the last update:

| Count | Meaning |
|---|---|
| line pixels | Pixels drawn by `drawLine`, against `LINE_PIXEL_LIMIT` (500). Points and text are not counted |
| bytes cleared | Screen bytes cleared by `erase()` |
| objects | Objects in play: the ship, asteroids, rockets and ore |

More than 500 line pixels shows `OVER BUDGET` and slows the loop to one update in 60 ms.
The limit comes from timing the Z80 routines (`docs/spectrum.md`). Bytes cleared has no limit yet.

For testing, O adds up to five more asteroids to go over the limit, or removes them.

## Dots

`plotDot(x, y)` draws a point that the next `erase()` removes by clearing the byte it is in,
with no box. Each buffer holds up to 128. Use it for scattered dots such as the target and
explosion rings. The Z80 version is in `z80/platform/draw.asm` and `render.asm` (`docs/spectrum.md`, "Drawing objects").

## Text

`js/platform/text.js` draws into 8x8 character cells, 32 across and 24 down (rows 20-23 are
the panel).

| Routine | Draws |
|---|---|
| `drawChar(screen, column, row, code)` | One character, by ASCII code |
| `drawText(screen, column, row, text)` | A run of characters |
| `drawNumber(screen, column, row, digits, places)` | 1 to 6 decimal digits of a BCD number, with leading zeros |

`drawGlyph(screen, column, row, bytes, at)` draws any 8 bytes into a cell the same way; the zone
map's graphics use it. A cell is copied over what was there, and costs no line pixels. It goes
into the drawing buffer only, so panel text must be drawn into both.

Characters: `A-Z`, `0-9`, space and `! % ( ) + , - . / : < = > ?`. There is no lower case.
Other codes between space and `Z` are blank, and codes outside that range show `?`.

The font runs from space to `Z` (59 characters, 472 bytes), so a glyph is at
`(code - 32) * 8` with no lookup. To add a character in that range, add its 5x7 pattern to
`GLYPHS` in `tools/font.js` and run `node tools/font.js`, which writes
`js/platform/font.js` and `z80/platform/font.asm`. The Z80 drawing routines are `text_draw` and the other `text_` routines (`docs/spectrum.md`, "Text").

## Status panel

`js/platform/panel.js`. 4 rows below the playfield:

| Row | Shows |
|---|---|
| 1 | Credits (6 digits), "DOCK" and the seconds left while returning (or TOUGH, `docs/asteroids.md`), level (2 digits) |
| 2 | Fuel bar, hull bar (10 cells, `BAR_STEPS` = 80 steps) |
| 3 | For each ore type: its shape and how many are still to be collected (2 digits, white) |
| 4 | Empty |

- `reset` draws the colours and labels into both buffers, once.
- `update` compares each of the 9 fields with what the drawing buffer last showed, and
  redraws only those that differ. A change therefore reaches the two buffers over two
  updates, and nothing is written to the buffer on show.
- **Low warning.** `update` is also given which of fuel and hull to show red (`FLASH_*`): that
  bar and its label change colour. One check covers both, apart from the 9 fields, so it costs
  next to nothing when nothing changes. The sound events decide when (`docs/sound.md`).
- The values are in `Cargo` and `Stats` (`js/game/stats.js`).
- An ore count is what the level requires, less what is aboard and what has been delivered,
  and never below zero (`stillNeeded` in `js/game/level.js`). So it falls as ore is picked
  up, and does not change on delivery.

The Z80 version is `z80/platform/panel.asm` (`docs/spectrum.md`, "Status panel").

## Playfield colour

The playfield is white on black. `tintCell(x, y, ink)` colours the 8x8 cell holding a point,
and the next `erase()` makes it white again. Each buffer remembers up to 104 cells (the zone map colours 4 for each of up to 18 buildings, and the 30 letters of the six names). The
targeting mark, the ship after a collision, the built buildings and zone names on the zone map and building
screen, and the ore columns of the building screen use it. The Z80 version is in `docs/spectrum.md`, "Drawing objects".
