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
