# Drawing the ship and asteroids

Status: draft
Depends on: record-tests, spectrum (lines, erasing)
Estimated size: 250 lines

## Intent
The ship and asteroids appear from their records.

## Scope
- In: `render.asm`: ship, asteroid quarters and cut edges, one erase box each.
- Out: Movement.

## Target hardware
Indexes the existing tables with shifts and adds and calls `line_shape`.

## Acceptance criteria
- [ ] The screen matches the JavaScript framebuffer for every angle and quarter mask tried.

## Tests
Whole and part asteroids, both across the edges.

## Documentation
`docs/spectrum.md`.
