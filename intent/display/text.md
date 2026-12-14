# Text and font

Status: done
Depends on: framebuffer, foundation (tables)
Estimated size: 250 lines

## Intent
Our own 8x8 font for words and numbers, identical on every platform.

## Scope
- In: letters, digits, a few symbols, drawing at a character cell, numbers.
- Out: vector lettering, proportional spacing.

## Target hardware
8 bytes per character. The font covers ASCII space to `Z`, 472 bytes, so that no lookup is
needed. Character cells make drawing a
straight byte copy. Numbers are kept as decimal digits (BCD), so showing them needs no
divide.

## Acceptance criteria
- [x] Every supported character draws correctly at any cell.
- [x] Text does not count towards line pixels.

## Tests
Glyph bytes at known cells; numbers with leading zeros.

## Documentation
Character set and how to add one, in `docs/display.md`.
