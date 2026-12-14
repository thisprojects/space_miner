# Asteroid shapes

Status: draft
Depends on: foundation (tables, random numbers)
Estimated size: 300 lines

## Intent
Precalculated vertex tables for the quarter outlines, so asteroids can be built from
interchangeable parts.

## Scope
- In: four quarter outlines, rotated to all 32 angles; additions to the table
  generator (JavaScript and Z80 output).
- Out: drawing, movement.

## Target hardware
A quarter turn is 8 angle steps, so one quarter's table serves all four positions: look up
`angle + 8 * position`, wrapped to 0-31. With 5 outline points of 2 bytes each, the tables
are about 4 x 32 x 10 = 1,280 bytes. No run-time trigonometry.

## Acceptance criteria
- [ ] Every outline starts and ends 16 pixels from the centre, on the two axes.
- [ ] Any mix of four quarters closes with no gaps at all 32 angles.
- [ ] All coordinates are signed bytes.

## Tests
Check end points, 8-step symmetry and byte range for every entry.

## Documentation
Table format and how to regenerate it, in `docs/asteroids.md`.
