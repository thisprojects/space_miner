# Spectrum screen

Status: in progress
Depends on: build, test-harness
Estimated size: 250 lines

## Intent
Two screens, switched at the frame interrupt, with a panel in colour.

## Scope
- In: screen switching, a row address table, plotting a point, attributes, waiting for the
  next update.
- Out: lines, text.

## Target hardware
Banks 5 and 7 through port `0x7FFD`; both are contended. A table of 160 row addresses (320
bytes) hides the interleaved layout. An update is two frames.

## Acceptance criteria
- [ ] No tearing or flicker when switching.
- [x] Points match the JavaScript framebuffer.
- [x] A late update is shown a frame later, not half drawn.

## Tests
Row addresses and point bits in the harness; switching checked by eye.

## Documentation
Screen layout, in `docs/spectrum.md`.
