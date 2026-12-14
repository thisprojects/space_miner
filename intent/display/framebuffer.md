# Framebuffer and screen buffers

Status: done
Depends on: foundation (project setup, game loop)
Estimated size: 250 lines

## Intent
A 1 bit framebuffer shown on the canvas, double buffered like the Spectrum 128.

## Scope
- In: two buffers, showing one while drawing the other, plotting a point, panel colour
  cells, scaled display.
- Out: lines, text, erasing.

## Target hardware
Buffers are the two Spectrum screens (banks 5 and 7), switched through port `0x7FFD`.
Colour is one attribute byte per 8x8 cell. The browser stores pixels in simple row order;
the Spectrum's interleaved row order stays inside the Z80 platform code.

## Acceptance criteria
- [x] Only finished buffers are shown.
- [x] A point can be plotted anywhere in the playfield.
- [x] Colour appears only in the panel.

## Tests
Bit positions, buffer swapping, limits of the screen.

## Documentation
Buffer format, in `docs/display.md`.
