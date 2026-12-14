# Status panel layout

Status: done
Depends on: text
Estimated size: 200 lines

## Intent
Four rows of colour information below the playfield.

## Scope
- In: placing fields, their colours, redrawing only what changed.
- Out: what score, lives and modules mean (`game-flow/`, `ship/`).

## Target hardware
The panel is never cleared by boxes. A changed field is drawn into both buffers over two
updates.

## Acceptance criteria
- [x] Unchanged fields are not redrawn.
- [x] A change appears in both buffers without flicker.

## Tests
Changed and unchanged fields across buffer swaps.

## Documentation
Panel layout, in `docs/display.md`.

## Layout
Row 1: credits, level. Row 2: fuel bar, hull bar. Row 3: each ore shape with the amount
carried. Row 4: each ore type's delivered and required amounts, 3 digits each, so a level
can require at most 999 of a type.
