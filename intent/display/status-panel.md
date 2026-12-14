# Status panel layout

Status: draft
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
- [ ] Unchanged fields are not redrawn.
- [ ] A change appears in both buffers without flicker.

## Tests
Changed and unchanged fields across buffer swaps.

## Documentation
Panel layout, in `docs/display.md`.

## Open questions
Where each value goes. It needs credits, fuel, hull and, for each of the 4 ore types, its shape with the
amount carried, delivered and required.
