# Display: section overview

Everything that puts pixels on the screen. These are platform modules: `game/` code does
not know how the screen is laid out.

## Design
- 256x192, 1 bit per pixel: playfield 256x160, status panel 256x32 below it.
- White on black playfield. Colour only in the panel.
- Two screen buffers, as on the Spectrum 128.
- Old graphics are erased by clearing bounding boxes.
- The canvas only shows our framebuffer.

## Build order
1. `framebuffer.md`
2. `lines.md`
3. `erasing.md`
4. `budget-counts.md`
5. `text.md`
6. `status-panel.md`

The targeting mark is designed in `weapons/`. It only needs points and lines from here.
