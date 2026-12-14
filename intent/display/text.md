# Text and font

Status: draft
Depends on: framebuffer, foundation (tables)
Estimated size: 250 lines

## Intent
Our own 8x8 font for words and numbers, identical on every platform.

## Scope
- In: letters, digits, a few symbols, drawing at a character cell, numbers.
- Out: vector lettering, proportional spacing.

## Target hardware
8 bytes per character, about 320 bytes for 40 characters. Character cells make drawing a
straight byte copy. Numbers are kept as decimal digits (BCD), so showing them needs no
divide.

## Acceptance criteria
- [ ] Every supported character draws correctly at any cell.
- [ ] Text does not count towards line pixels.

## Tests
Glyph bytes at known cells; numbers with leading zeros.

## Documentation
Character set and how to add one, in `docs/display.md`.
