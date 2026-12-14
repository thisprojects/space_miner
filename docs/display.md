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
