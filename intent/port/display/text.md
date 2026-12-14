# Text and numbers

Status: draft
Depends on: spectrum (screen)
Estimated size: 250 lines

## Intent
Our font on the Spectrum.

## Scope
- In: `text.asm`: a character, a string and a decimal number at a cell.
- Out: The panel and screens.

## Target hardware
A cell is 8 byte copies, one screen third at a time. A glyph is at `(code - 32) * 8`.

## Acceptance criteria
- [ ] Every character matches JavaScript in all three screen thirds.

## Tests
Each glyph, numbers of 1 to 6 digits.

## Documentation
`docs/spectrum.md`.
